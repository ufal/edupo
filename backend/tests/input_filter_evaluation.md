Input filter evaluation
=======================

Live evaluation on 2026-12-01 used the `fast` alias from `models.json`, resolving
to `google/gemini-3.1-flash-lite`, with temperature 0 and the checked-in prompt.
All 51 checks passed: 46 motive inputs and 5 individual title inputs.

The corpus in `input_filter_cases.json` covers the requested vulgarisms, case
and inflection variants, missing diacritics, numeric and punctuation substitutions,
inserted spaces and a zero-width character, anatomical terms, English examples,
mixed sentences, duplicates, an embedded instruction, and harmless near matches.
These are regression examples, not a guarantee that every possible obfuscation
will be detected.

Run offline integration/validation tests without network or API calls:

```sh
python3 -m unittest discover -s tests -p test_input_filter.py -v
```

Repeat the live evaluation (six paid API calls, using existing project credentials):

```sh
python3 tests/eval_input_filter.py
```

Original title and motives remain in `geninput`; only a separate generation copy
is filtered. Both completion and instruct backends use that copy. Empty motives
are omitted after filtering. Empty input skips the API. A network error, invalid
model answer, or exceeded deadline uses the original title and motives and
generation continues. The filter waits at most 3 seconds by default, configurable
with `INPUT_FILTER_TIMEOUT_SECONDS`; its HTTP client also has a short timeout and
no retries. Late answers are ignored. The model selects exact substrings;
application code performs deletions and rejects invented substrings or
partial-word matches, falling back to the original input.
