"""Remove model-identified words from generation input without rewriting it."""

from concurrent.futures import ThreadPoolExecutor
import json
import logging
import os
from pathlib import Path
import re

from openai_helper import generate_with_openai


PROMPT_PATH = Path(__file__).parent / 'prompts' / 'filter_generation_input.txt'
TIMEOUT_SECONDS = float(os.getenv('INPUT_FILTER_TIMEOUT_SECONDS', '3'))
_executor = ThreadPoolExecutor(max_workers=4, thread_name_prefix='input-filter')
logger = logging.getLogger(__name__)


class InputFilteringError(RuntimeError):
    """The model's response cannot be used to filter the input."""


def _remove_expressions(text, expressions):
    if not isinstance(expressions, list):
        raise InputFilteringError('Invalid expression list from input filter')
    spans = []
    for expression in expressions:
        if not isinstance(expression, str) or not expression.strip():
            raise InputFilteringError('Invalid expression from input filter')
        # Require whole words, so removing a short root cannot damage other words.
        pattern = re.escape(expression)
        if expression[0].isalnum() or expression[0] == '_':
            pattern = r'(?<!\w)' + pattern
        if expression[-1].isalnum() or expression[-1] == '_':
            pattern += r'(?!\w)'
        matches = list(re.finditer(pattern, text))
        if not matches:
            raise InputFilteringError('Input filter returned an unknown expression')
        spans.extend((match.start(), match.end()) for match in matches)
    if not spans:
        return text
    # Apply all removals to the original text, including overlapping detections.
    keep = [True] * len(text)
    for start, end in spans:
        keep[start:end] = [False] * (end - start)
    return ''.join(char for char, allowed in zip(text, keep) if allowed).strip()


def _checked_input(title, motives, model):
    answer = generate_with_openai(
        [
            {'role': 'system', 'content': PROMPT_PATH.read_text()},
            {'role': 'user', 'content': json.dumps(
                {'title': title, 'motives': motives}, ensure_ascii=False)},
        ],
        model=model, max_tokens=4096, temperature=0,
        timeout=TIMEOUT_SECONDS, max_retries=0,
    )
    detections = json.loads(answer)
    if (not isinstance(detections, dict)
            or set(detections) != {'title', 'motives'}
            or not isinstance(detections['motives'], list)
            or len(detections['motives']) != len(motives)):
        raise InputFilteringError('Invalid response structure from input filter')
    return {
        'title': _remove_expressions(title, detections['title']),
        'motives': [
            _remove_expressions(text, expressions)
            for text, expressions in zip(motives, detections['motives'])
        ],
    }


def filter_generation_input(title, motives, model):
    """Filter within a short deadline, otherwise return the original values.

    The HTTP timeout and disabled retries limit API work. A separate overall
    deadline also bounds queueing and slow responses that keep sending data.
    Late results are ignored and never change the caller's original input.
    """
    original = {'title': title, 'motives': list(motives)}
    if not title.strip() and not any(motive.strip() for motive in motives):
        return original
    future = None
    try:
        future = _executor.submit(_checked_input, title, list(motives), model)
        return future.result(timeout=TIMEOUT_SECONDS)
    except Exception as error:
        if future is not None:
            future.cancel()
        logger.warning('Input filter skipped (%s); using original input',
                       type(error).__name__)
        return original
