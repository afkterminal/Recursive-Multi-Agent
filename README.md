# Python Learning Channel with Improving Agents

A working local prototype with three agents: a creator assembles lesson packages from a curated syllabus, a reviewer checks artifacts without creator reasoning, and a manager proposes and evaluates bounded creator-policy improvements.

Requires Python 3.12 or later. No dependencies, API keys, network calls, or installation needed. Run these commands from this folder:

```powershell
python -m channel_agents demo
python -m unittest discover -s tests -v
```

The demo intentionally starts with an incomplete creator policy. The manager recursively fixes missing exercises, solutions, and next-lesson links, comparing each candidate with its baseline on training and held-out lessons. This demonstrates the improvement mechanism; it is not evidence of general intelligence or improved audience outcomes. The demo stages results without promoting its policy.

Use `--json` to print the full evaluation report. The prototype's initial production policy is also incomplete so that the first `run` exercises the evaluation and promotion path before producing complete lesson packages.

To generate lessons and promote a fully evaluated policy locally:

```powershell
python -m channel_agents run
python -m channel_agents status
python -m channel_agents rollback
```

Run limits can be reduced explicitly:

```powershell
python -m channel_agents demo --max-depth 2 --max-iterations 2 --max-seconds 10
```

Runs that hit a limit exit with a failure status and retain the active policy. Default limits are depth 3, four iterations, 20 seconds, and zero spending. All work is synchronous and local. No retries are performed; the reserved retry ceiling is one. Time is checked between operations, not enforced as an OS-level timeout.

## Files and records

- `knowledge/syllabus.json`: three provisional lessons; training and held-out splits are explicit.
- `knowledge/STYLE_GUIDE.md`: versioned starting guidance for people editing the syllabus; not an automatically interpreted agent prompt.
- `runtime/runs/<id>/`: reports, candidate policies, and lesson downloads (`lesson.py`, `solution.py`, `exercise.md`, `script.txt`, `lesson.json`).
- `runtime/experiments.jsonl`: baseline and candidate evaluations, decisions, costs, and rollback references.
- `runtime/mistakes.jsonl`, `alerts.jsonl`, and `past_lessons.jsonl`: failures, local alerts, and generation history. These files appear when corresponding events occur.
- `runtime/active_policy.json` and `previous_policy.json`: current and rollback policy. Demo runs never change an existing active policy.

## Boundaries and next work

This is an offline, deterministic baseline, not an LLM integration or a video renderer. Candidate changes are limited to three creator settings; agents cannot modify reviewer checks, limits, permissions, or code. Improvements to reviewer logic and the improvement algorithm itself still require human implementation and tests. Held-out examples are hidden from the proposal step, but belong to the same small curated dataset and do not establish generalization.

Reviews check required fields, Python syntax, transcript consistency, accessibility metadata, and license record presence. They do not establish semantic correctness, actual video contrast, audio caption timing, or legal validity of licenses. Generated code is never executed automatically. Tests include deliberately flawed samples to probe reviewer detection and check limits and rollback. Human review is required before publishing.

Alerts go to local logs and command output only. Runs are intended for one process at a time. No browsing content or comments are ingested. Do not paste secrets into the syllabus or generated artifacts. Public publishing, paid providers, video generation, channel research, revenue validation, and audience analytics remain unimplemented.

See [PROJECT_BRIEF.md](PROJECT_BRIEF.md) for the complete product requirements.
