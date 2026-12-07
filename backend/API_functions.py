import re
import requests


REQUEST_TIMEOUT = 10


def normalize_title(title):
    title = re.sub(r"\s*\(.*?\)", "", title)
    return title.strip()

def get_english_title(manga_name):
    """Return MangaDex's English title, preserving the supplied title on failure."""
    try:
        response = requests.get(
            "https://api.mangadex.org/manga",
            params={"title": normalize_title(manga_name), "limit": 1},
            timeout=REQUEST_TIMEOUT,
        )
        response.raise_for_status()
        matches = response.json().get("data", [])
        if not matches:
            return manga_name
        attributes = matches[0].get("attributes", {})
        english_title = attributes.get("title", {}).get("en")
        if not english_title:
            english_title = next(
                (title["en"] for title in attributes.get("altTitles", []) if title.get("en")),
                None,
            )
        return english_title or manga_name
    except (requests.RequestException, KeyError, TypeError, ValueError):
        return manga_name

def get_manga_cover(manga_name):
    try:
        base_mangadex_url = "https://api.mangadex.org"
        id_response = requests.get(
            base_mangadex_url + "/manga",
            params={"title": normalize_title(manga_name), "limit": 1},
            timeout=REQUEST_TIMEOUT,
        )
        id_response.raise_for_status()
        id_data = id_response.json()
        if not id_data.get("data"):
            return None
        manga_id = id_data["data"][0]["id"]
        cover_response = requests.get(
            base_mangadex_url + "/cover",
            params={"manga[]": manga_id, "limit": 1},
            timeout=REQUEST_TIMEOUT,
        )
        cover_response.raise_for_status()
        cover_data = cover_response.json()
        if cover_data.get("data"):
            file_name = cover_data["data"][0]["attributes"]["fileName"]
            return f"https://uploads.mangadex.org/covers/{manga_id}/{file_name}.256.jpg"
    except (requests.RequestException, KeyError, TypeError, ValueError):
        return None
    return None
