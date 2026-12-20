import hashlib
import json
import os
import tempfile
import unicodedata
from pathlib import Path
from .schema import Entry, Candidate
from .categories import LANGUAGES

ROOT = Path(__file__).resolve().parent

def normalize(text: str) -> str:
    text = unicodedata.normalize('NFC', text).casefold()
    return ' '.join(''.join(c for c in text if not unicodedata.category(c).startswith('P') and c not in '\u200b\u200c\u200d\ufeff').split())

def path_for(language: str) -> Path:
    if language not in LANGUAGES:
        raise ValueError('Unknown language')
    return ROOT / f'{language}.json'

def load(language: str) -> list[Entry]:
    path = path_for(language)
    if not path.exists():
        return []
    entries = [Entry.model_validate(x) for x in json.loads(path.read_text(encoding='utf-8'))]
    if any(e.language != language for e in entries) or len({e.id for e in entries}) != len(entries) or len({normalize(e.native_text) for e in entries}) != len(entries):
        raise ValueError(f'Invalid or duplicate entries in {path}')
    return entries

def add_unique(entries: list[Entry], candidates: list[Candidate], language: str, category: str, limit: int) -> int:
    seen = {normalize(e.native_text) for e in entries}
    added = 0
    for candidate in candidates:
        if added >= limit:
            break
        key = normalize(candidate.native_text)
        if not key or key in seen:
            continue
        digest = hashlib.sha256(key.encode('utf-8')).hexdigest()[:24]
        entries.append(Entry(**candidate.model_dump(), id=f'{language}_{digest}', language=language, category=category))
        seen.add(key)
        added += 1
    return added

def save(language: str, entries: list[Entry]) -> None:
    path = path_for(language)
    tmp = None
    try:
        with tempfile.NamedTemporaryFile(mode='w', encoding='utf-8', dir=path.parent, delete=False) as f:
            tmp = Path(f.name)
            json.dump([e.model_dump() for e in entries], f, ensure_ascii=False, indent=2)
            f.write('\n')
            f.flush()
            os.fsync(f.fileno())
        os.replace(tmp, path)
    finally:
        if tmp is not None:
            tmp.unlink(missing_ok=True)
