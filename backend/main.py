from __future__ import annotations
import asyncio, os
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from typing import Literal
from dotenv import load_dotenv
import requests
from fastapi import Depends, FastAPI, Header, HTTPException, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, HttpUrl
from supabase import create_client
from bs4 import BeautifulSoup
from sources import SourceError, adapter_for_source, adapter_for_url, cover_from
from API_functions import get_english_title, get_manga_cover
from chapter_utils import compare_chapters

load_dotenv()
SUPABASE_URL, SERVICE_KEY = os.getenv("SUPABASE_URL"), os.getenv("SUPABASE_ROLE_KEY")
REFRESH_SECRET = os.getenv("REFRESH_SECRET")
REFRESH_HOURS, REFRESH_WORKERS = int(os.getenv("REFRESH_HOURS", "24")), int(os.getenv("REFRESH_WORKERS", "6"))
if not SUPABASE_URL or not SERVICE_KEY:
    raise RuntimeError("SUPABASE_URL and SUPABASE_ROLE_KEY are required")
supabase = create_client(SUPABASE_URL, SERVICE_KEY)
app = FastAPI(title="Manga Tracker API", version="2.0")
origins = sorted({
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "https://chapterly.site",
    "https://www.chapterly.site",
    *(v.strip().rstrip("/") for v in os.getenv("ALLOWED_ORIGINS", "").split(",") if v.strip()),
})
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_credentials=False, allow_methods=["*"], allow_headers=["*"])

class LibraryItemCreate(BaseModel):
    chapter_url: HttpUrl
    list_type: Literal["saved", "reread"] = "saved"

class BookmarkCreate(BaseModel):
    chapter_url: HttpUrl
    confirm_reread: bool = False

class LibraryItemRename(BaseModel):
    name: str

def current_user_id(request: Request):
    scheme, _, token = request.headers.get("authorization", "").partition(" ")
    if scheme.lower() != "bearer" or not token:
        raise HTTPException(401, "Bearer token required")
    try:
        return str(supabase.auth.get_user(token).user.id)
    except Exception as exc:
        raise HTTPException(401, "Invalid or expired token") from exc

def table_for(list_type): return "saved_manga" if list_type == "saved" else "reReads"

def item_payload(metadata, series_id, user_id):
    return {"user_id": user_id, "series_id": series_id, "name": metadata.title,
        "chapter_link": metadata.current_chapter_url, "current_chapter": metadata.current_chapter,
        "cover_link": metadata.cover_url}

def parse_item(chapter_url):
    try: metadata = adapter_for_url(str(chapter_url)).parse_chapter(str(chapter_url))
    except SourceError as exc: raise HTTPException(422, str(exc)) from exc
    except Exception as exc: raise HTTPException(502, f"Source could not be read: {exc}") from exc
    if metadata.source == "mangapill":
        metadata.title = get_english_title(metadata.title)
    if not metadata.cover_url:
        metadata.cover_url = get_manga_cover(metadata.title)
    return metadata, upsert_series(metadata)

def series_map(ids):
    if not ids: return {}
    rows = supabase.table("series_sources").select("*").in_("id", list(ids)).execute().data
    return {str(row["id"]): row for row in rows}

def serialize(row, series):
    series = series or {}
    return {"id": str(row["id"]), "series_id": str(row.get("series_id")) if row.get("series_id") else None,
        "source": series.get("source", "mangapill"), "name": row.get("custom_name") or series.get("title") or row.get("name"),
        "current_chapter": str(row.get("current_chapter", "")), "chapter_url": row.get("chapter_link"),
        "latest_chapter": series.get("latest_chapter"), "latest_chapter_url": series.get("latest_chapter_url"),
        "cover_link": series.get("cover_url") or row.get("cover_link"), "cache_updated_at": series.get("last_successful_check"),
        "refresh_status": "error" if series.get("last_error") else "ok", "refresh_error": series.get("last_error")}

def build_library(user_id):
    saved = supabase.table("saved_manga").select("*").eq("user_id", user_id).execute().data
    rereads = supabase.table("reReads").select("*").eq("user_id", user_id).execute().data
    lookup = series_map({r.get("series_id") for r in saved + rereads if r.get("series_id")})
    saved_items = [serialize(row, lookup.get(str(row.get("series_id")))) for row in saved]
    reread_items = [serialize(row, lookup.get(str(row.get("series_id")))) for row in rereads]
    new_items = [i for i in saved_items if i["latest_chapter"] and i["current_chapter"].lower() != str(i["latest_chapter"]).lower()]
    return {"saved_manga": saved_items, "re_reads": reread_items, "new_chapters": new_items}

def upsert_series(metadata):
    now = datetime.now(timezone.utc).isoformat()
    payload = {"source": metadata.source, "canonical_url": metadata.canonical_url, "title": metadata.title,
        "latest_chapter": metadata.latest_chapter, "latest_chapter_url": metadata.latest_chapter_url,
        "last_attempted_check": now, "last_successful_check": now, "last_error": None}
    if metadata.cover_url:
        payload["cover_url"] = metadata.cover_url
    return supabase.table("series_sources").upsert(payload, on_conflict="source,canonical_url").execute().data[0]

def stale(row):
    if not row.get("last_successful_check"): return True
    checked = datetime.fromisoformat(row["last_successful_check"].replace("Z", "+00:00"))
    return checked < datetime.now(timezone.utc) - timedelta(hours=REFRESH_HOURS)

def refresh_one(series):
    now = datetime.now(timezone.utc).isoformat()
    try:
        chapter, url = adapter_for_source(series["source"]).refresh(series["canonical_url"])
        english_title = get_english_title(series["title"]) if series["source"] == "mangapill" else series["title"]
        supabase.table("series_sources").update({"title": english_title, "latest_chapter": chapter, "latest_chapter_url": url,
            "last_attempted_check": now, "last_successful_check": now, "last_error": None}).eq("id", series["id"]).execute()
        return True
    except Exception as exc:
        supabase.table("series_sources").update({"last_attempted_check": now, "last_error": str(exc)[:500]}).eq("id", series["id"]).execute()
        return False

async def refresh_many(rows):
    loop = asyncio.get_running_loop()
    with ThreadPoolExecutor(max_workers=REFRESH_WORKERS) as pool:
        return await asyncio.gather(*(loop.run_in_executor(pool, refresh_one, row) for row in rows))

@app.get("/api/library")
def get_library(user_id: str = Depends(current_user_id)): return build_library(user_id)

def fetch_cover(url: str, referer: str | None = None):
    headers = {"User-Agent": "Mozilla/5.0", "Accept": "image/avif,image/webp,image/*,*/*;q=0.8"}
    if referer:
        headers["Referer"] = referer
    try:
        upstream = requests.get(url, headers=headers, timeout=10)
        upstream.raise_for_status()
    except requests.RequestException as exc:
        raise HTTPException(502, "Cover image could not be loaded") from exc
    content_type = upstream.headers.get("content-type", "").split(";", 1)[0].lower()
    if not content_type.startswith("image/"):
        raise HTTPException(502, "Cover host did not return an image")
    return Response(
        content=upstream.content,
        media_type=content_type,
        headers={"Cache-Control": "public, max-age=86400, stale-while-revalidate=604800"},
    )

@app.get("/api/covers/{series_id}")
def series_cover(series_id: str):
    rows = supabase.table("series_sources").select("source,canonical_url,cover_url").eq("id", series_id).limit(1).execute().data
    if not rows:
        raise HTTPException(404, "Series not found")
    series = rows[0]
    cover_url = series.get("cover_url")
    canonical_url = series.get("canonical_url")

    # MangaDex now redirects embedded cover requests to an HTML edge challenge.
    # Repair migrated Mangapill rows from the canonical series page instead.
    if series["source"] == "mangapill" and (not cover_url or "uploads.mangadex.org" in cover_url):
        try:
            page = requests.get(canonical_url, headers={"User-Agent": "Mozilla/5.0"}, timeout=10)
            page.raise_for_status()
            cover_url = cover_from(BeautifulSoup(page.text, "html.parser"), page.url)
        except requests.RequestException as exc:
            raise HTTPException(502, "Series page could not be loaded") from exc
        if not cover_url:
            raise HTTPException(404, "Series has no cover image")
        supabase.table("series_sources").update({"cover_url": cover_url}).eq("id", series_id).execute()

    if not cover_url:
        raise HTTPException(404, "Series has no cover image")
    return fetch_cover(cover_url, canonical_url)

@app.post("/api/library/items", status_code=201)
def add_item(data: LibraryItemCreate, user_id: str = Depends(current_user_id)):
    metadata, series = parse_item(data.chapter_url)
    table = table_for(data.list_type)
    if supabase.table(table).select("id").eq("user_id", user_id).eq("series_id", series["id"]).execute().data:
        raise HTTPException(409, "Series is already in this list")
    row = item_payload(metadata, series["id"], user_id)
    return serialize(supabase.table(table).insert(row).execute().data[0], series)

@app.post("/api/library/bookmark")
def bookmark_chapter(data: BookmarkCreate, user_id: str = Depends(current_user_id)):
    metadata, series = parse_item(data.chapter_url)
    saved_rows = supabase.table("saved_manga").select("*").eq("user_id", user_id).eq("series_id", series["id"]).limit(1).execute().data
    row = item_payload(metadata, series["id"], user_id)

    if not saved_rows:
        saved = supabase.table("saved_manga").insert(row).execute().data[0]
        return {"action": "saved_created", "message": f"{metadata.title} added to Saved Manga at Chapter {metadata.current_chapter}.",
            "requires_confirmation": False, "item": serialize(saved, series)}

    saved = saved_rows[0]
    saved_chapter = str(saved.get("current_chapter", "")).strip()
    current_chapter = str(metadata.current_chapter).strip()
    comparison = compare_chapters(current_chapter, saved_chapter)
    if comparison == 0 or current_chapter == saved_chapter:
        return {"action": "unchanged", "message": f"Chapter {current_chapter} is already bookmarked.",
            "requires_confirmation": False, "item": serialize(saved, series)}

    if comparison == -1:
        if not data.confirm_reread:
            return {"action": "reread_confirmation_required",
                "message": f"Start a reread of {metadata.title} from Chapter {current_chapter}? Your saved progress is Chapter {saved_chapter}.",
                "requires_confirmation": True, "item": serialize(saved, series)}
        reread_rows = supabase.table("reReads").select("*").eq("user_id", user_id).eq("series_id", series["id"]).limit(1).execute().data
        if reread_rows:
            reread = supabase.table("reReads").update(row).eq("id", reread_rows[0]["id"]).eq("user_id", user_id).execute().data[0]
            action = "reread_updated"
        else:
            reread = supabase.table("reReads").insert(row).execute().data[0]
            action = "reread_created"
        return {"action": action, "message": f"Reread bookmarked at Chapter {current_chapter}.",
            "requires_confirmation": False, "item": serialize(reread, series)}

    updated = supabase.table("saved_manga").update(row).eq("id", saved["id"]).eq("user_id", user_id).execute().data[0]
    return {"action": "saved_updated", "message": f"Saved Manga updated to Chapter {current_chapter}.",
        "requires_confirmation": False, "item": serialize(updated, series)}

@app.delete("/api/library/items/{list_type}/{item_id}")
def remove_item(list_type: Literal["saved", "reread"], item_id: str, user_id: str = Depends(current_user_id)):
    table = table_for(list_type)
    if not supabase.table(table).select("id").eq("id", item_id).eq("user_id", user_id).execute().data:
        raise HTTPException(404, "Library item not found")
    supabase.table(table).delete().eq("id", item_id).eq("user_id", user_id).execute()
    return {"status": "deleted"}

@app.patch("/api/library/items/{list_type}/{item_id}")
def rename_item(list_type: Literal["saved", "reread"], item_id: str, data: LibraryItemRename,
                user_id: str = Depends(current_user_id)):
    custom_name = data.name.strip()
    if not custom_name or len(custom_name) > 120:
        raise HTTPException(422, "Name must be between 1 and 120 characters")
    table = table_for(list_type)
    rows = supabase.table(table).select("series_id").eq("id", item_id).eq("user_id", user_id).limit(1).execute().data
    if not rows:
        raise HTTPException(404, "Library item not found")
    updated = supabase.table(table).update({"custom_name": custom_name}).eq("id", item_id).eq("user_id", user_id).execute().data[0]
    series = series_map({updated.get("series_id")}).get(str(updated.get("series_id")))
    return serialize(updated, series)

@app.post("/api/library/refresh")
async def refresh_library(user_id: str = Depends(current_user_id)):
    refs = supabase.table("saved_manga").select("series_id").eq("user_id", user_id).execute().data
    rows = [row for row in series_map({r.get("series_id") for r in refs if r.get("series_id")}).values() if stale(row)]
    results = await refresh_many(rows)
    response = build_library(user_id)
    response["refresh"] = {"processed": len(rows), "succeeded": sum(results), "failed": len(results) - sum(results)}
    return response

@app.post("/api/admin/refresh-stale")
async def refresh_all(x_refresh_secret: str | None = Header(None)):
    if not REFRESH_SECRET or x_refresh_secret != REFRESH_SECRET: raise HTTPException(401, "Invalid refresh secret")
    rows = [row for row in supabase.table("series_sources").select("*").execute().data if stale(row)]
    results = await refresh_many(rows)
    return {"processed": len(rows), "succeeded": sum(results), "failed": len(results) - sum(results)}

@app.get("/api/get-saved-manga")
def legacy_saved(user_id: str = Depends(current_user_id)): return {"saved_manga": build_library(user_id)["saved_manga"]}
@app.get("/api/get-re-reads")
def legacy_rereads(user_id: str = Depends(current_user_id)): return {"re_reads": build_library(user_id)["re_reads"]}
@app.get("/api/get-new-chapters")
def legacy_new(user_id: str = Depends(current_user_id)): return {"new_chapters": build_library(user_id)["new_chapters"]}
@app.get("/")
def health(): return {"status": "ok"}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=int(os.getenv("PORT", "8000")))
