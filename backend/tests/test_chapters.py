import unittest

from backend.chapter_utils import compare_chapters


class ChapterComparisonTests(unittest.TestCase):
    def test_integer_chapters(self):
        self.assertEqual(compare_chapters("12", "11"), 1)
        self.assertEqual(compare_chapters("10", "11"), -1)
        self.assertEqual(compare_chapters("11", "11"), 0)

    def test_decimal_chapters(self):
        self.assertEqual(compare_chapters("12.5", "12"), 1)
        self.assertEqual(compare_chapters("12.1", "12.5"), -1)

    def test_specials_are_not_ordered(self):
        self.assertIsNone(compare_chapters("extra", "12"))
        self.assertIsNone(compare_chapters("12a", "12"))


if __name__ == "__main__":
    unittest.main()
