import re
from decimal import Decimal, InvalidOperation


NUMBERED_CHAPTER = re.compile(r"^[0-9]+(?:\.[0-9]+)?$")


def compare_chapters(new_chapter: str, saved_chapter: str) -> int | None:
    """Compare numbered chapters, returning None for specials/non-numeric labels."""
    new_value, saved_value = str(new_chapter).strip(), str(saved_chapter).strip()
    if not NUMBERED_CHAPTER.fullmatch(new_value) or not NUMBERED_CHAPTER.fullmatch(saved_value):
        return None
    try:
        return (Decimal(new_value) > Decimal(saved_value)) - (Decimal(new_value) < Decimal(saved_value))
    except InvalidOperation:
        return None
