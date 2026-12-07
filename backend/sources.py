"""Adapters for chapter URLs supported by Manga Tracker."""
from __future__ import annotations

import os
import re
from abc import ABC, abstractmethod
from dataclasses import dataclass
from urllib.parse import parse_qs, urljoin, urlparse

import requests
from bs4 import BeautifulSoup

TIMEOUT = float(os.getenv("SCRAPER_TIMEOUT_SECONDS", "12"))
ASURA_HOSTS = {h.strip().lower() for h in os.getenv("ASURA_HOSTS", "asurascans.com,www.asurascans.com").split(",") if h.strip()}


class SourceError(ValueError):
    pass


@dataclass
class SeriesMetadata:
    source: str
    title: str
    current_chapter: str
    current_chapter_url: str
    canonical_url: str
    latest_chapter: str | None = None
    latest_chapter_url: str | None = None
    cover_url: str | None = None


def chapter_from(value: str) -> str:
    match = re.search(r"(?:chapter|episode|ep\.?)[\s:#-]*([\w.-]+)", value, re.I)
    if not match:
        raise SourceError("Could not determine chapter number")
    return match.group(1).rstrip("./")


def clean_title(value: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"\s+(?:chapter|episode|ep\.?).*$", "", value, flags=re.I)).strip(" |-\n\t")


def cover_from(soup: BeautifulSoup, page_url: str) -> str | None:
    """Return an absolute cover URL from common metadata and cover elements."""
    for selector, attribute in (
        ('meta[property="og:image"]', "content"),
        ('meta[name="twitter:image"]', "content"),
        ('img[class*="cover"]', "src"),
        ('img[class*="poster"]', "src"),
    ):
        element = soup.select_one(selector)
        value = element.get(attribute) if element else None
        if value:
            return urljoin(page_url, value)
    return None


class Adapter(ABC):
    source: str

    def __init__(self, session=None):
        self.session = session or requests.Session()
        self.session.headers.update({"User-Agent": "MangaTracker/2.0"})

    def get(self, url):
        response = self.session.get(url, timeout=TIMEOUT, allow_redirects=True)
        response.raise_for_status()
        return response

    @abstractmethod
    def supports(self, url): ...

    @abstractmethod
    def parse_chapter(self, url): ...

    @abstractmethod
    def refresh(self, canonical_url): ...


class MangaPillAdapter(Adapter):
    source = "mangapill"

    def supports(self, url):
        parsed = urlparse(url)
        return parsed.hostname in {"mangapill.com", "www.mangapill.com"} and "/chapters/" in parsed.path

    def refresh(self, canonical_url):
        response = self.get(canonical_url)
        link = BeautifulSoup(response.text, "html.parser").select_one("#chapters a[href]")
        if not link:
            raise SourceError("Mangapill chapter list was not found")
        url = urljoin(response.url, link["href"])
        return chapter_from(link.get_text(" ", strip=True) or url), url

    def parse_chapter(self, url):
        response = self.get(url)
        soup = BeautifulSoup(response.text, "html.parser")
        heading = soup.select_one("#top") or soup.select_one("h1")
        text = heading.get_text(" ", strip=True) if heading else response.url
        match = re.search(r"/chapters/(\d+)-", urlparse(response.url).path)
        if not match:
            raise SourceError("Invalid Mangapill chapter URL")
        canonical = f"https://www.mangapill.com/manga/{match.group(1)}"
        latest, latest_url = self.refresh(canonical)
        cover = cover_from(soup, response.url)
        return SeriesMetadata(self.source, clean_title(text), chapter_from(text), response.url, canonical, latest, latest_url, cover)


class AsuraAdapter(Adapter):
    source = "asura"

    def supports(self, url):
        parsed = urlparse(url)
        return bool(parsed.hostname and parsed.hostname.lower() in ASURA_HOSTS and "chapter" in parsed.path.lower())

    def refresh(self, canonical_url):
        response = self.get(canonical_url)
        link = BeautifulSoup(response.text, "html.parser").select_one('a[href*="chapter"]')
        if not link:
            raise SourceError("Asura chapter list was not found")
        url = urljoin(response.url, link["href"])
        return chapter_from(link.get_text(" ", strip=True) or url), url

    def parse_chapter(self, url):
        response = self.get(url)
        soup = BeautifulSoup(response.text, "html.parser")
        meta, heading = soup.select_one('meta[property="og:title"]'), soup.select_one("h1")
        text = meta.get("content", "") if meta else heading.get_text(" ", strip=True) if heading else response.url
        canonical_el = soup.select_one('link[rel="canonical"]')
        series_link = soup.select_one('a[href*="series"], a[href*="comics"], a[href*="manga"]')
        canonical = canonical_el.get("href") if canonical_el else None
        if not canonical or "chapter" in urlparse(canonical).path.lower():
            canonical = urljoin(response.url, series_link["href"]) if series_link else re.sub(r"/chapter[^/?#]*.*$", "", response.url, flags=re.I)
        latest, latest_url = self.refresh(canonical)
        cover = cover_from(soup, response.url)
        return SeriesMetadata(self.source, clean_title(text), chapter_from(text + " " + response.url), response.url, canonical, latest, latest_url, cover)


class WebtoonAdapter(Adapter):
    source = "webtoon"

    def supports(self, url):
        parsed, query = urlparse(url), parse_qs(urlparse(url).query)
        return parsed.hostname in {"webtoons.com", "www.webtoons.com", "m.webtoons.com"} and "title_no" in query and "episode_no" in query

    def refresh(self, canonical_url):
        response = self.get(canonical_url)
        link = BeautifulSoup(response.text, "html.parser").select_one('a[href*="episode_no="]')
        if not link:
            raise SourceError("WEBTOON episode list was not found")
        url = urljoin(response.url, link["href"])
        return parse_qs(urlparse(url).query).get("episode_no", [None])[0], url

    def parse_chapter(self, url):
        response = self.get(url)
        soup, query = BeautifulSoup(response.text, "html.parser"), parse_qs(urlparse(response.url).query)
        title_no, episode_no = query["title_no"][0], query["episode_no"][0]
        title_el = soup.select_one(".subj_info .subj") or soup.select_one('meta[property="og:title"]')
        title = title_el.get_text(" ", strip=True) if title_el and title_el.name != "meta" else title_el.get("content", "") if title_el else f"WEBTOON {title_no}"
        list_link = soup.select_one('a[href*="list?title_no="]')
        default_path = re.sub(r"/viewer/?$", "/list", urlparse(response.url).path)
        canonical = urljoin(response.url, list_link["href"]) if list_link else f"https://www.webtoons.com{default_path}?title_no={title_no}"
        latest, latest_url = self.refresh(canonical)
        cover = cover_from(soup, response.url)
        return SeriesMetadata(self.source, clean_title(title), episode_no, response.url, canonical, latest, latest_url, cover)


ADAPTER_TYPES = [MangaPillAdapter, AsuraAdapter, WebtoonAdapter]


def adapter_for_url(url):
    if urlparse(url).scheme not in {"http", "https"}:
        raise SourceError("Chapter URL must use http or https")
    adapter_type = next((kind for kind in ADAPTER_TYPES if kind().supports(url)), None)
    if not adapter_type:
        raise SourceError("Unsupported chapter URL")
    return adapter_type()


def adapter_for_source(source):
    adapter_type = next((kind for kind in ADAPTER_TYPES if kind.source == source), None)
    if not adapter_type:
        raise SourceError(f"Unsupported source: {source}")
    return adapter_type()
