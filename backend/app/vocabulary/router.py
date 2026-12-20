
import logging
from collections import Counter

from fastapi import APIRouter, HTTPException

from .categories import CATEGORIES, LANGUAGES
from .repository import load
from .schema import Entry

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/languages",
    tags=["Vocabulary"]
)


def get_entries(language: str) -> list[Entry]:
    if language not in LANGUAGES:
        raise HTTPException(
            status_code=404,
            detail="Language not supported"
        )

    try:
        return load(language)
    except (ValueError, OSError):
        logger.exception(
            "Failed to load vocabulary for %s",
            language
        )
        raise HTTPException(
            status_code=500,
            detail="Unable to load vocabulary"
        )


@router.get("/{language}/vocabulary/categories")
def get_categories(language: str):
    entries = get_entries(language)

    counts = Counter(
        entry.category for entry in entries
    )

    return {
        "language": language,
        "language_name": LANGUAGES[language],
        "total_entries": len(entries),
        "categories": [
            {
                "id": category_id,
                "title": config[0],
                "count": counts[category_id]
            }
            for category_id, config in CATEGORIES.items()
        ]
    }


@router.get(
    "/{language}/vocabulary",
    response_model=list[Entry]
)
def get_vocabulary(
    language: str,
    category: str | None = None
):
    entries = get_entries(language)

    if category is not None:
        if category not in CATEGORIES:
            raise HTTPException(
                status_code=400,
                detail="Invalid vocabulary category"
            )

        entries = [
            entry for entry in entries
            if entry.category == category
        ]

    return entries
