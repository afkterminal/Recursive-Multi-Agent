import copy
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from channel_agents.core import (Budget, Creator, FEATURES, Limits, Reviewer,
                                 Workspace, accept, evaluate, validate_policy)


ROOT = Path(__file__).resolve().parents[1]
CASES = json.loads((ROOT / 'knowledge' / 'syllabus.json').read_text(encoding='utf-8'))
GOOD_POLICY = {'version': 'good', 'features': dict.fromkeys(FEATURES, True)}


class ReviewTests(unittest.TestCase):
    def test_curated_lesson_and_solution_outputs(self):
        expected = [('Hello, Python!\n', 'Hello, learner!\n'), ('5\n', '8\n'),
                    ('0\n1\n2\n', '1\n2\n3\n')]
        # Only execute the known, repository-owned fixtures in tests, never runtime inputs.
        for case, outputs in zip(CASES, expected):
            for key, output in zip(('code', 'solution'), outputs):
                with self.subTest(lesson=case['id'], key=key):
                    result = subprocess.run([sys.executable, '-I', '-S', '-c', case[key]],
                                            capture_output=True, text=True, timeout=3, check=True)
                    self.assertEqual(result.stdout, output)

    def test_deliberately_flawed_samples(self):
        good = Creator().create(CASES[0], GOOD_POLICY)
        self.assertEqual(Reviewer().review(good), [])
        mutations = [
            ('exercise', '', 'missing_exercise'),
            ('solution', 'for !!!', 'invalid_solution'),
            ('code', 'print(', 'invalid_code'),
            ('captions', 'Unrelated transcript', 'captions'),
            ('python_version', '2.7', 'python_version'),
            ('accessibility', {'high_contrast': False}, 'accessibility'),
            ('assets', [{'source': 'unknown'}], 'rights'),
            ('next_lesson', '', 'missing_next_lesson'),
        ]
        for key, value, expected in mutations:
            with self.subTest(expected=expected):
                artifact = copy.deepcopy(good)
                artifact[key] = value
                self.assertIn(expected, Reviewer().review(artifact))

    def test_reviewer_does_not_execute_lesson_code(self):
        good = Creator().create(CASES[0], GOOD_POLICY)
        good['code'] = "raise RuntimeError('must not execute')"
        self.assertEqual(Reviewer().review(good), [])  # Syntax-only limitation is intentional.

    def test_aggregate_gain_cannot_hide_case_regression(self):
        baseline = {'score': 0, 'issue_count': 3, 'findings': {'a': ['x', 'y'], 'b': ['z']}}
        candidate = {'score': 1, 'issue_count': 1, 'findings': {'a': [], 'b': ['new']}}
        self.assertFalse(accept(baseline, candidate))

    def test_policy_cannot_expand_authority(self):
        bad = copy.deepcopy(GOOD_POLICY)
        bad['permissions'] = ['publish']
        with self.assertRaises(ValueError):
            validate_policy(bad)


class WorkflowTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        (self.root / 'knowledge').mkdir()
        (self.root / 'knowledge' / 'syllabus.json').write_text(json.dumps(CASES), encoding='utf-8')
        self.workspace = Workspace(self.root)

    def test_recursive_improvement_and_rollback(self):
        report = self.workspace.run(Limits())
        self.assertEqual(report['status'], 'completed')
        self.assertEqual(len(report['experiments']), 3)
        self.assertEqual(report['evaluation']['issue_count'], 0)
        self.assertTrue(all(event['accepted'] for event in report['experiments']))
        self.assertEqual(self.workspace.rollback()['version'], 'baseline')

    def test_depth_limit_stops_without_promotion(self):
        report = self.workspace.run(Limits(max_depth=1))
        self.assertEqual(report['status'], 'stopped')
        active = json.loads((self.root / 'runtime' / 'active_policy.json').read_text())
        self.assertEqual(active['version'], 'baseline')
        self.assertTrue((self.root / 'runtime' / 'alerts.jsonl').exists())

    def test_iteration_and_time_limits(self):
        report = self.workspace.run(Limits(max_iterations=1))
        self.assertEqual(report['status'], 'stopped')
        with patch('channel_agents.core.time.monotonic', return_value=100):
            with self.assertRaisesRegex(RuntimeError, 'Time limit'):
                Budget(Limits(max_seconds=1), started=0).check()

    def test_demo_does_not_promote(self):
        report = self.workspace.run(Limits(), demo=True)
        self.assertEqual(report['status'], 'completed')
        active = json.loads((self.root / 'runtime' / 'active_policy.json').read_text())
        self.assertEqual(active['version'], 'baseline')

    def test_stalled_proposal_stops(self):
        cases = copy.deepcopy(CASES)
        cases[0]['code'] = 'print('
        (self.root / 'knowledge' / 'syllabus.json').write_text(json.dumps(cases))
        report = self.workspace.run(Limits(max_depth=4))
        self.assertEqual(report['status'], 'stopped')
        self.assertIn('human investigation', report['reason'])

    def test_lesson_id_cannot_escape_output_directory(self):
        cases = copy.deepcopy(CASES)
        cases[0]['id'] = '../../outside'
        (self.root / 'knowledge' / 'syllabus.json').write_text(json.dumps(cases))
        with self.assertRaises(ValueError):
            self.workspace.run(Limits())

    def test_failure_during_generation_keeps_active_policy(self):
        with patch.object(self.workspace, 'log', side_effect=OSError('disk unavailable')):
            with self.assertRaises(OSError):
                self.workspace.run(Limits())
        active = json.loads((self.root / 'runtime' / 'active_policy.json').read_text())
        self.assertEqual(active['version'], 'baseline')


if __name__ == '__main__':
    unittest.main()
