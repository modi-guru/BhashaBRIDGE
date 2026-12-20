from typing import Literal
from pydantic import BaseModel, field_validator
from .categories import CATEGORIES, LANGUAGES

class Bilingual(BaseModel):
    english: str
    hindi: str

    @field_validator('english', 'hindi')
    @classmethod
    def nonempty(cls, value: str) -> str:
        if not value.strip():
            raise ValueError('Empty text')
        return value.strip()

class Candidate(BaseModel):
    type: Literal['word', 'phrase']
    native_text: str
    pronunciation: Bilingual
    meaning: Bilingual

    @field_validator('native_text')
    @classmethod
    def nonempty(cls, value: str) -> str:
        if not value.strip():
            raise ValueError('Empty native text')
        return value.strip()

class Batch(BaseModel):
    entries: list[Candidate]

class Entry(Candidate):
    id: str
    language: Literal['mr', 'gu', 'kn', 'ta']
    category: str
    difficulty: Literal['beginner'] = 'beginner'

    @field_validator('category')
    @classmethod
    def known_category(cls, value: str) -> str:
        if value not in CATEGORIES:
            raise ValueError('Unknown category')
        return value
