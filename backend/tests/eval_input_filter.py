"""Manual, paid live prompt evaluation: python3 tests/eval_input_filter.py.

Uses the configured fast model and project API credentials. No poetry is generated.
"""

import json
from pathlib import Path
import sys

BACKEND = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND))

from input_filter import filter_generation_input


def main():
    models = json.loads((BACKEND / 'models.json').read_text())['models']
    model = next(m['precise_identifier'] for m in models
                 if m['generic_identifier'] == 'fast')
    cases = json.loads(Path(__file__).with_name('input_filter_cases.json').read_text())
    texts = [case['text'] for case in cases]
    # Test both fields with the same corpus, including duplicate inputs and blanks.
    checks = [('motives', filter_generation_input('', texts, model)['motives'])]
    for case in [cases[index] for index in (0, 4, 9, 13, 39)]:
        result = filter_generation_input(case['text'], [], model)
        checks.append(('title', [(case, result['title'])]))
    failures = 0
    for field, results in checks:
        pairs = zip(cases, results) if field == 'motives' else results
        for case, actual in pairs:
            passed = actual == case['expected']
            failures += not passed
            print(json.dumps({'field': field, 'input': case['text'],
                              'expected': case['expected'], 'actual': actual,
                              'passed': passed}, ensure_ascii=False), flush=True)
    print(f'Model: {model}; failures: {failures}', flush=True)
    return bool(failures)


if __name__ == '__main__':
    raise SystemExit(main())
