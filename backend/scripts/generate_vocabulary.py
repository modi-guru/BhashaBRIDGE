"""Offline content preparation. Run only one generator at a time."""
import argparse
import json
import os
import sys
import time
from pathlib import Path

BACKEND = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND))
from app.vocabulary.categories import CATEGORIES, LANGUAGES
from app.vocabulary.schema import Batch
from app.vocabulary.repository import load, save, add_unique


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--language', required=True, choices=LANGUAGES)
    parser.add_argument('--category', default='all', choices=['all', *CATEGORIES])
    parser.add_argument('--target', type=int, default=5, help='Total entries per selected category, not additional entries')
    parser.add_argument('--full', action='store_true', help='Use final category-specific targets instead')
    parser.add_argument('--batch-size', type=int, default=10)
    parser.add_argument('--status', action='store_true', help='Show counts without calling Gemini')
    args = parser.parse_args()
    if args.target < 1 or not 1 <= args.batch_size <= 25:
        parser.error('target must be positive; batch-size must be 1–25')
    entries = load(args.language)
    categories = list(CATEGORIES) if args.category == 'all' else [args.category]
    client = None
    incomplete = False
    for category in categories:
        label, full_target = CATEGORIES[category]
        target = full_target if args.full else args.target
        count = sum(e.category == category for e in entries)
        print(f'{args.language}/{category}: {count}/{target}', flush=True)
        if args.status or count >= target:
            continue
        if client is None:
            from dotenv import load_dotenv
            from google import genai
            load_dotenv(BACKEND / '.env')
            key = os.getenv('GEMINI_API_KEY')
            if not key:
                raise RuntimeError('GEMINI_API_KEY missing from environment or backend/.env')
            model = os.getenv('GEMINI_MODEL', 'gemini-3.5-flash-lite')
            client = genai.Client(api_key=key)
        failures = 0
        while count < target and failures < 3:
            n = min(args.batch_size, target - count)
            exclusions = json.dumps([e.native_text for e in entries], ensure_ascii=False)
            prompt = f'''Generate {n} distinct useful beginner {LANGUAGES[args.language]} words or short everyday phrases for {label}. Use natural contemporary spoken language, written in its native script. Provide faithful readable Latin and Devanagari pronunciation guides (not translations), plus English and Hindi meanings. Avoid offensive content, obscure terms and invented words. Avoid all existing native texts in this JSON list: {exclusions}. Return structured entries only.'''
            try:
                response = client.models.generate_content(model=model, contents=prompt, config={'response_mime_type':'application/json', 'response_schema':Batch})
                batch = Batch.model_validate(response.parsed) if response.parsed is not None else Batch.model_validate_json(response.text)
            except Exception as exc:
                failures += 1
                print(f'Generation failed ({type(exc).__name__}); attempt {failures}/3', file=sys.stderr)
                if failures < 3:
                    time.sleep(2 ** failures)
                continue
            added = add_unique(entries, batch.entries, args.language, category, n)
            if added:
                save(args.language, entries)
                count += added
                failures = 0
                print(f'Saved {added}; {count}/{target}', flush=True)
            else:
                failures += 1
                print(f'No unique entries; attempt {failures}/3', file=sys.stderr)
        if count < target:
            incomplete = True
            print('Category incomplete; rerun to resume.', file=sys.stderr)
            break
    print(f'Total stored: {len(entries)}')
    return 1 if incomplete else 0

if __name__ == '__main__':
    raise SystemExit(main())
