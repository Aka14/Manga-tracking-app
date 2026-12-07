import unittest

from backend.sources import (
    AsuraAdapter,
    MangaPillAdapter,
    SourceError,
    WebtoonAdapter,
    adapter_for_url,
)


class Response:
    def __init__(self, url, text): self.url, self.text = url, text
    def raise_for_status(self): return None


class Session:
    def __init__(self, pages): self.pages, self.headers = pages, {}
    def get(self, url, **_):
        if url not in self.pages: raise AssertionError(f"Unexpected URL {url}")
        return Response(url, self.pages[url])


class SourceAdapterTests(unittest.TestCase):
    def test_mangapill_decimal_chapter(self):
        chapter = "https://www.mangapill.com/chapters/42-100/foo-chapter-12.5"
        series = "https://www.mangapill.com/manga/42"
        adapter = MangaPillAdapter(Session({chapter: '<meta property="og:image" content="/covers/foo.jpg"><h1 id="top">Foo Chapter 12.5</h1>', series: '<div id="chapters"><a href="/chapters/42-200/foo-chapter-13">Chapter 13</a></div>'}))
        result = adapter.parse_chapter(chapter)
        self.assertEqual((result.title, result.current_chapter, result.latest_chapter), ("Foo", "12.5", "13"))
        self.assertEqual(result.latest_chapter_url, "https://www.mangapill.com/chapters/42-200/foo-chapter-13")
        self.assertEqual(result.cover_url, "https://www.mangapill.com/covers/foo.jpg")

    def test_asura_page(self):
        chapter, series = "https://asurascans.com/series/foo/chapter/7", "https://asurascans.com/series/foo"
        pages = {chapter: f'<meta property="og:title" content="Foo Chapter 7"><a href="{series}">Series</a>', series: '<a href="/series/foo/chapter/8">Chapter 8</a>'}
        result = AsuraAdapter(Session(pages)).parse_chapter(chapter)
        self.assertEqual((result.current_chapter, result.latest_chapter, result.canonical_url), ("7", "8", series))

    def test_webtoon_query_identifiers(self):
        chapter = "https://www.webtoons.com/en/fantasy/foo/ep-3/viewer?title_no=99&episode_no=3"
        series = "https://www.webtoons.com/en/fantasy/foo/list?title_no=99"
        pages = {chapter: f'<meta property="og:title" content="Foo"><a href="{series}">List</a>', series: '<a href="/en/fantasy/foo/viewer?title_no=99&amp;episode_no=4">4</a>'}
        result = WebtoonAdapter(Session(pages)).parse_chapter(chapter)
        self.assertEqual((result.current_chapter, result.latest_chapter), ("3", "4"))

    def test_rejects_unsupported_url(self):
        with self.assertRaises(SourceError): adapter_for_url("https://example.com/chapter/1")


if __name__ == "__main__": unittest.main()
