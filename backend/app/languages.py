from typing import Literal

LanguageCode = Literal["mr", "gu", "kn", "ta"]
LANGUAGES = {
    "mr": {"name": "Marathi", "region": "Maharashtra", "script": "Devanagari"},
    "gu": {"name": "Gujarati", "region": "Gujarat", "script": "Gujarati"},
    "kn": {"name": "Kannada", "region": "Karnataka", "script": "Kannada"},
    "ta": {"name": "Tamil", "region": "Tamil Nadu", "script": "Tamil"},
}
