from __future__ import annotations

import ast
import copy
import json
import re
import time
import uuid
from collections import Counter
from dataclasses import asdict, dataclass, field
from pathlib import Path


def write_json(path: Path, value: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix('.tmp')
    temporary.write_text(json.dumps(value, indent=2) + '\n', encoding='utf-8')
    temporary.replace(path)


def read_json(path: Path) -> dict:
    return json.loads(path.read_text(encoding='utf-8'))


@dataclass(frozen=True)
class Limits:
    max_depth: int = 3
    max_iterations: int = 4
    max_retries: int = 1
    max_seconds: float = 20
    max_spend_usd: float = 0

    def __post_init__(self):
        if not 1 <= self.max_depth <= 10 or not 1 <= self.max_iterations <= 50:
            raise ValueError('Depth must be 1..10 and iterations 1..50')
        if not 0 <= self.max_retries <= 5 or not 0 < self.max_seconds <= 300:
            raise ValueError('Retries must be 0..5 and seconds must be >0 and <=300')
        if self.max_spend_usd != 0:
            raise ValueError('This offline runtime supports only a zero-dollar budget')


@dataclass
class Budget:
    limits: Limits
    started: float = field(default_factory=time.monotonic)
    iterations: int = 0

    def check(self):
        if time.monotonic() - self.started >= self.limits.max_seconds:
            raise RuntimeError('Time limit reached')

    def step(self):
        self.check()
        if self.iterations >= self.limits.max_iterations:
            raise RuntimeError('Iteration limit reached')
        self.iterations += 1


# Only these creator settings are mutable. Review criteria and limits live outside policy.
FEATURES = ('include_exercise', 'include_solution', 'include_next_lesson')


def validate_policy(policy: dict) -> None:
    if set(policy) != {'version', 'features'} or not isinstance(policy['version'], str):
        raise ValueError('Invalid policy schema')
    if not re.fullmatch(r'[a-zA-Z0-9_-]{1,80}', policy['version']):
        raise ValueError('Invalid policy version identifier')
    if set(policy['features']) != set(FEATURES):
        raise ValueError('Policy cannot change permissions, limits, or evaluation criteria')
    if any(type(value) is not bool for value in policy['features'].values()):
        raise ValueError('Policy features must be boolean')


class Creator:
    """Deterministic baseline; produces lesson packages from curated syllabus data."""

    def create(self, spec: dict, policy: dict) -> dict:
        validate_policy(policy)
        result = {
            'title': spec['title'], 'python_version': '3.12',
            'tool': 'IDLE (bundled with Python)', 'objective': spec['objective'],
            'script': spec['script'], 'code': spec['code'],
            'captions': spec['script'],
            'accessibility': {'high_contrast': True, 'color_only_meaning': False},
            'assets': [], 'rights_note': 'Text and code only; no third-party media included.',
        }
        for feature, key in [('include_exercise', 'exercise'), ('include_solution', 'solution'),
                             ('include_next_lesson', 'next_lesson')]:
            result[key] = spec[key] if policy['features'][feature] else ''
        return result


class Reviewer:
    """Receives only the artifact. Does not receive creator policy or reasoning."""

    def review(self, artifact: dict) -> list[str]:
        issues = []
        for key in ('title', 'objective', 'script', 'code', 'exercise', 'solution', 'next_lesson'):
            if not isinstance(artifact.get(key), str) or not artifact[key].strip():
                issues.append('missing_' + key)
        if artifact.get('python_version') != '3.12':
            issues.append('python_version')
        for key in ('code', 'solution'):
            if artifact.get(key):
                try:
                    ast.parse(artifact[key], feature_version=(3, 12))
                except (SyntaxError, TypeError, ValueError):
                    issues.append('invalid_' + key)
        if not artifact.get('captions') or artifact.get('captions') != artifact.get('script'):
            issues.append('captions')
        access = artifact.get('accessibility', {})
        if access.get('high_contrast') is not True or access.get('color_only_meaning') is not False:
            issues.append('accessibility')
        if not isinstance(artifact.get('assets'), list):
            issues.append('rights')
        elif any(not isinstance(a, dict) or not all(a.get(k) for k in ('source', 'license', 'proof'))
                 for a in artifact['assets']):
            issues.append('rights')
        return issues


class Manager:
    def propose(self, policy: dict, issues: list[str]) -> tuple[dict | None, str]:
        mapping = {'missing_exercise': 'include_exercise', 'missing_solution': 'include_solution',
                   'missing_next_lesson': 'include_next_lesson'}
        for issue, _ in Counter(issues).most_common():
            feature = mapping.get(issue)
            if feature and not policy['features'][feature]:
                candidate = copy.deepcopy(policy)
                candidate['version'] = uuid.uuid4().hex
                candidate['features'][feature] = True
                return candidate, f'Enable {feature} to resolve {issue}'
        return None, 'No supported improvement; human investigation required'


def evaluate(policy: dict, cases: list[dict], budget: Budget) -> dict:
    findings = {}
    for case in cases:
        budget.check()
        findings[case['id']] = Reviewer().review(Creator().create(case, policy))
    return {'score': sum(not issues for issues in findings.values()),
            'issue_count': sum(map(len, findings.values())), 'findings': findings}


def accept(baseline: dict, candidate: dict) -> bool:
    # No individual case may acquire an issue, even if aggregate score improves.
    return (candidate['issue_count'] < baseline['issue_count']
            and candidate['score'] >= baseline['score']
            and all(set(issues) <= set(baseline['findings'][key])
                    for key, issues in candidate['findings'].items()))


class Workspace:
    def __init__(self, root: Path, observer=None):
        self.root = root.resolve()
        self.runtime = self.root / 'runtime'
        self.runtime.mkdir(parents=True, exist_ok=True)
        self.observer = observer

    def notify(self, agent: str, message: str):
        if self.observer:
            self.observer({'agent': agent, 'message': message, 'time': time.time()})

    def log(self, name: str, entry: dict):
        with (self.runtime / f'{name}.jsonl').open('a', encoding='utf-8') as stream:
            stream.write(json.dumps(entry) + '\n')

    def alert(self, message: str):
        self.log('alerts', {'time': time.time(), 'message': message,
                            'next_action': 'Inspect run report and adjust source inputs or limits manually.'})

    def initialize(self):
        path = self.runtime / 'active_policy.json'
        if not path.exists():
            initial = {'version': 'baseline', 'features': dict.fromkeys(FEATURES, False)}
            write_json(self.runtime / 'policies' / 'baseline.json', initial)
            write_json(path, initial)

    def run(self, limits: Limits, demo: bool = False) -> dict:
        self.notify('manager', 'Opening the syllabus and checking resource limits.')
        self.initialize()
        budget = Budget(limits)
        run_id = uuid.uuid4().hex
        run_dir = self.runtime / 'runs' / run_id
        policy = read_json(self.runtime / 'active_policy.json')
        validate_policy(policy)
        cases = json.loads((self.root / 'knowledge' / 'syllabus.json').read_text(encoding='utf-8'))
        identifiers = set()
        for case in cases:
            identifier = case.get('id', '')
            if not isinstance(identifier, str) or not re.fullmatch(r'[a-zA-Z0-9_-]{1,80}', identifier):
                raise ValueError('Lesson IDs must be simple names without path separators')
            if identifier in identifiers:
                raise ValueError('Lesson IDs must be unique')
            identifiers.add(identifier)
            if case.get('split') not in ('training', 'held_out'):
                raise ValueError('Every lesson must declare a valid evaluation split')
        training = [case for case in cases if case['split'] == 'training']
        held_out = [case for case in cases if case['split'] == 'held_out']
        if not training or not held_out:
            raise ValueError('Separate training and held-out cases are required')
        if demo:
            policy = {'version': 'demo-baseline', 'features': dict.fromkeys(FEATURES, False)}
        events = []
        status = 'completed'

        def improve(current: dict, depth: int) -> dict:
            budget.check()
            self.notify('creator', f'Preparing training lessons with policy {current["version"][:12]}.')
            baseline_train = evaluate(current, training, budget)
            self.notify('reviewer', f'Independent review found {baseline_train["issue_count"]} training issues.')
            issues = [issue for group in baseline_train['findings'].values() for issue in group]
            if not issues:
                return current
            if depth >= limits.max_depth:
                raise RuntimeError('Improvement depth limit reached with unresolved issues')
            budget.step()
            candidate, hypothesis = Manager().propose(current, issues)
            self.notify('manager', hypothesis)
            if candidate is None:
                raise RuntimeError(hypothesis)
            baseline_test = evaluate(current, held_out, budget)
            candidate_train = evaluate(candidate, training, budget)
            candidate_test = evaluate(candidate, held_out, budget)
            approved = accept(baseline_train, candidate_train) and accept(baseline_test, candidate_test)
            self.notify('reviewer', f'Iteration {depth + 1}: candidate {"passed" if approved else "failed"} training and held-out checks.')
            event = {'run_id': run_id, 'depth': depth, 'baseline': current['version'],
                     'candidate': candidate['version'], 'hypothesis': hypothesis,
                     'baseline_training': baseline_train, 'candidate_training': candidate_train,
                     'baseline_held_out': baseline_test, 'candidate_held_out': candidate_test,
                     'accepted': approved, 'cost_usd': 0, 'rollback_version': current['version']}
            events.append(event)
            self.log('experiments', event)
            write_json(run_dir / 'candidates' / f'{candidate["version"]}.json', candidate)
            if not approved:
                raise RuntimeError('Candidate rejected; baseline retained')
            return improve(candidate, depth + 1)

        try:
            improved = improve(policy, 0)
            final = evaluate(improved, cases, budget)
            if final['issue_count']:
                raise RuntimeError('Final review failed')
            for case in cases:
                budget.check()
                lesson = Creator().create(case, improved)
                directory = run_dir / 'lessons' / case['id']
                write_json(directory / 'lesson.json', lesson)
                (directory / 'lesson.py').write_text(lesson['code'], encoding='utf-8')
                (directory / 'solution.py').write_text(lesson['solution'], encoding='utf-8')
                (directory / 'exercise.md').write_text(lesson['exercise'] + '\n', encoding='utf-8')
                (directory / 'script.txt').write_text(lesson['script'] + '\n', encoding='utf-8')
                self.log('past_lessons', {'run_id': run_id, 'lesson_id': case['id'],
                                         'policy': improved['version'], 'published': False})
                self.notify('creator', f'Saved lesson package: {case["title"]}.')
            budget.check()
            # Demo stages changes only. Production commits only after a complete clean run.
            if not demo and improved != policy:
                write_json(self.runtime / 'policies' / f'{improved["version"]}.json', improved)
                write_json(self.runtime / 'previous_policy.json', policy)
                write_json(self.runtime / 'active_policy.json', improved)
            report = {'run_id': run_id, 'status': status, 'demo': demo,
                      'policy': improved, 'evaluation': final, 'experiments': events}
        except Exception as exc:
            self.notify('manager', f'Run stopped: {exc}')
            self.alert(str(exc))
            self.log('mistakes', {'run_id': run_id, 'failure': str(exc)})
            report = {'run_id': run_id, 'status': 'stopped', 'reason': str(exc), 'experiments': events}
        report.update({'cost_usd': 0, 'elapsed_seconds': time.monotonic() - budget.started,
                       'limits': asdict(limits), 'publishing': 'disabled'})
        write_json(run_dir / 'report.json', report)
        self.notify('manager', f'Run {report["status"]}. Report saved; publishing remains disabled.')
        return report

    def rollback(self):
        previous = self.runtime / 'previous_policy.json'
        if not previous.exists():
            raise ValueError('No previous promoted policy exists')
        policy = read_json(previous)
        validate_policy(policy)
        write_json(self.runtime / 'active_policy.json', policy)
        self.log('rollbacks', {'time': time.time(), 'restored_version': policy['version']})
        return policy
