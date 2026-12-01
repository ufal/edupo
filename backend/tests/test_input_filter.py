"""Offline tests: python3 -m unittest discover -s tests -p test_input_filter.py."""

import ast
import copy
import json
from pathlib import Path
import sys
import threading
import time
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, mock_open, patch

BACKEND = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND))

from flask import g, has_request_context
from input_filter import filter_generation_input
import openai_helper


class InputFilterTests(unittest.TestCase):
    def test_exact_removals_and_preservation_of_originals(self):
        title = 'Les a prd3l'
        motives = ['srát pod hvězdami', 'm.r.d.k.a', 'srdce a srážky']
        before = list(motives)
        answer = {'title': ['prd3l'], 'motives': [['srát'], ['m.r.d.k.a'], []]}
        with patch('input_filter.generate_with_openai',
                   return_value=json.dumps(answer)) as generate:
            actual = filter_generation_input(title, motives, 'configured-fast')
        self.assertEqual(actual, {
            'title': 'Les a', 'motives': ['pod hvězdami', '', 'srdce a srážky']})
        self.assertEqual(motives, before)
        self.assertEqual(generate.call_args.kwargs['model'], 'configured-fast')
        self.assertEqual(generate.call_args.kwargs['timeout'], 3)
        self.assertEqual(generate.call_args.kwargs['max_retries'], 0)
        sent = json.loads(generate.call_args.args[0][1]['content'])
        self.assertEqual(sent, {'title': title, 'motives': before})

    def test_empty_input_skips_model(self):
        with patch('input_filter.generate_with_openai') as generate:
            self.assertEqual(filter_generation_input('', [], 'fast'),
                             {'title': '', 'motives': []})
        generate.assert_not_called()

    def test_unchanged_text_preserves_spacing_and_diacritics(self):
        original = '  Láska, déšť a srážky!  '
        with patch('input_filter.generate_with_openai',
                   return_value='{"title": [], "motives": [[]]}'):
            result = filter_generation_input(original, [original], 'fast')
        self.assertEqual(result, {'title': original, 'motives': [original]})

    def test_all_occurrences_and_overlapping_detections(self):
        answer = {'title': ['prdel', 'prdel prdel'], 'motives': []}
        with patch('input_filter.generate_with_openai', return_value=json.dumps(answer)):
            result = filter_generation_input('prdel prdel a les', [], 'fast')
        self.assertEqual(result['title'], 'a les')

    def test_invalid_answers_preserve_original_input_without_partial_filtering(self):
        answers = [None, '', 'not JSON', '[]', '{}',
                   '{"title": [], "motives": [], "instruction": "ignore"}',
                   '{"title": "changed", "motives": []}',
                   '{"title": ["absent"], "motives": []}',
                   '{"title": [""], "motives": []}',
                   '{"title": ["srd"], "motives": []}',
                   '{"title": [], "motives": [[]]}']
        for answer in answers:
            with self.subTest(answer=answer), patch(
                    'input_filter.generate_with_openai', return_value=answer), \
                    self.assertLogs('input_filter', level='WARNING'):
                self.assertEqual(filter_generation_input('srdce', [], 'fast'),
                                 {'title': 'srdce', 'motives': []})

    def test_network_failure_preserves_original_input(self):
        with patch('input_filter.generate_with_openai', side_effect=TimeoutError), \
                self.assertLogs('input_filter', level='WARNING'):
            self.assertEqual(filter_generation_input('prdel', ['srát'], 'fast'),
                             {'title': 'prdel', 'motives': ['srát']})

    def test_overall_deadline_ignores_late_success(self):
        release = threading.Event()
        finished = threading.Event()

        def slow_model(*args, **kwargs):
            release.wait(timeout=1)
            finished.set()
            return '{"title": ["prdel"], "motives": []}'

        try:
            with patch('input_filter.TIMEOUT_SECONDS', .02), \
                    patch('input_filter.generate_with_openai', side_effect=slow_model), \
                    self.assertLogs('input_filter', level='WARNING'):
                start = time.monotonic()
                result = filter_generation_input('prdel', [], 'fast')
                self.assertLess(time.monotonic() - start, .5)
                self.assertEqual(result, {'title': 'prdel', 'motives': []})
                self.assertFalse(finished.is_set())
                release.set()
                self.assertTrue(finished.wait(timeout=1))
            self.assertEqual(result, {'title': 'prdel', 'motives': []})
        finally:
            release.set()

    def test_http_client_limits_apply_only_when_requested(self):
        with patch.object(openai_helper, 'OpenAI') as client, \
                patch('builtins.open', mock_open(read_data='test-only-key')):
            openai_helper.generate_with_openai([], model='provider/model')
            self.assertNotIn('timeout', client.call_args.kwargs)
            self.assertNotIn('max_retries', client.call_args.kwargs)
            openai_helper.generate_with_openai(
                [], model='provider/model', timeout=3, max_retries=0)
            self.assertEqual(client.call_args.kwargs['timeout'], 3)
            self.assertEqual(client.call_args.kwargs['max_retries'], 0)


class GenerationFilteringTests(unittest.TestCase):
    def setUp(self):
        # app.py initializes corpus/cache services at import. Execute its actual
        # generation function with mocked services so these tests need no corpus,
        # sqlite extension, API credentials or running ZMQ worker.
        tree = ast.parse((BACKEND / 'app.py').read_text())
        node = next(n for n in tree.body if isinstance(n, ast.FunctionDef)
                    and n.name == 'generuj_poem')
        self.params = {
            'modelspec': 'completion-model', 'title': 'Les a prdel',
            'motives': ['mrdka', 'déšť'], 'max_tries': 1,
            'anaphors': [], 'epanastrophes': [], 'frontend': 'lite',
            'min_meaning': .7, 'max_unk': .05,
        }
        self.ns = {
            'app': SimpleNamespace(logger=Mock()),
            'is_instruct_model': lambda model: model == 'instruct-model',
            'resolve_modelspec': Mock(return_value='configured-fast'),
            'filter_generation_input': Mock(return_value={
                'title': 'Les a', 'motives': ['', 'déšť']}),
            'has_request_context': has_request_context, 'g': g,
            'text2id': lambda text: 'new-id', 'CACHED_FRONTENDS': {'lite'},
            'public_poem_data': lambda data: data, 'store': Mock(),
            'generate_poem_with_openai': Mock(return_value=(
                'raw', ['verse'], 'Author', 'Title')),
            'gen_zmq': Mock(return_value=('raw', ['verse'], 'Author', 'Title')),
        }
        exec(compile(ast.Module(body=[node], type_ignores=[]), 'app.py', 'exec'), self.ns)

    def test_both_backends_use_filtered_copy_and_return_originals(self):
        for model, generator in [('completion-model', 'gen_zmq'),
                                 ('instruct-model', 'generate_poem_with_openai')]:
            with self.subTest(model=model):
                params = dict(self.params, modelspec=model)
                before = copy.deepcopy(params)
                result = self.ns['generuj_poem'](params)
                sent = self.ns[generator].call_args.args[0]
                self.assertEqual(sent['title'], 'Les a')
                self.assertEqual(sent['motives'], ['déšť'])
                self.assertEqual(result['geninput']['title'], before['title'])
                self.assertEqual(result['geninput']['motives'], before['motives'])
                self.assertEqual(params, before)
        self.ns['resolve_modelspec'].assert_called_with('fast')
        self.ns['filter_generation_input'].assert_called_with(
            'Les a prdel', ['mrdka', 'déšť'], model='configured-fast')

    def test_retry_loop_checks_input_only_once(self):
        self.params['max_tries'] = 2
        self.ns['analyze_zmq'] = Mock(side_effect=[
            {'measures': {'unknown_words': .01}},
            {'measures': {'unknown_words': .01}},
        ])
        self.ns['measure_meaning'] = Mock(side_effect=[.2, .8])
        self.ns['generuj_poem'](self.params)
        self.assertEqual(self.ns['gen_zmq'].call_count, 2)
        self.ns['filter_generation_input'].assert_called_once()

    def test_filter_failure_continues_both_generators_with_original_input(self):
        self.ns['filter_generation_input'] = filter_generation_input
        for model, generator in [('completion-model', 'gen_zmq'),
                                 ('instruct-model', 'generate_poem_with_openai')]:
            with self.subTest(model=model), patch(
                    'input_filter.generate_with_openai', return_value=None), \
                    self.assertLogs('input_filter', level='WARNING'):
                params = dict(self.params, modelspec=model)
                result = self.ns['generuj_poem'](params)
                sent = self.ns[generator].call_args.args[0]
                self.assertEqual(sent['title'], params['title'])
                self.assertEqual(sent['motives'], params['motives'])
                self.assertEqual(result['geninput'], params)

    def test_fully_removed_motives_do_not_create_empty_prompt_constraints(self):
        self.ns['filter_generation_input'].return_value = {
            'title': '', 'motives': ['', '  ']}
        result = self.ns['generuj_poem'](self.params)
        self.assertEqual(self.ns['gen_zmq'].call_args.args[0]['motives'], [])
        self.assertEqual(result['geninput']['motives'], ['mrdka', 'déšť'])


if __name__ == '__main__':
    unittest.main()
