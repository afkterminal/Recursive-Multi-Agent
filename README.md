# Python Learning Channel with Improving Agents

A working local prototype with three agents: a creator assembles lesson packages from a curated syllabus, a reviewer checks artifacts without creator reasoning, and a manager proposes and evaluates bounded creator-policy improvements.

## Virtual cat office

The studio now has three selectable test checkpoints: **1 · Night setting**, **2 · Natural walking**, and **3 · All interactions** (default). See [ROOM_UPGRADE.md](ROOM_UPGRADE.md) for the complete 82-object inventory, action list, controls and tests, and [ASSET_SOURCES.md](ASSET_SOURCES.md) for sources and licenses.

### Windows executable

The latest night-studio build is at `dist\night-studio\RecursiveAgents.exe`, alongside the older executable. Launch that version to use the three test modes. It uses the same default saved-data folder.

Double-click `dist\RecursiveAgents.exe` to start the office and open it in your default browser. The executable includes Python, the syllabus, and the web interface; Python installation is not required to run it. Keep its console window open while using the app; press Ctrl+C or close the console to stop it.

Saved runs and a first-run copy of the knowledge files live in `%LOCALAPPDATA%\Recursive Agents`. Existing knowledge files are preserved on subsequent launches. To use this repository's existing knowledge and runtime instead, run `dist\RecursiveAgents.exe --root .` from the repository folder. Each launch chooses an available loopback port; use `--port 8765` to select a fixed port.

To rebuild on Windows with standard Python 3.12 or later (the build requires internet access):

```powershell
.\build_exe.ps1
# Or choose a specific Windows Python installation:
.\build_exe.ps1 -Python 'C:\Path\To\python.exe'
```

Build output is ignored by Git. The executable is unsigned.

### Run from source

Open the local office with:

```powershell
python -m channel_agents office
```

Visit **http://127.0.0.1:8765**. Explore a real 3D studio with Mochi (creator), Cleo (reviewer), and Jasper (manager). Each cat sits in an ergonomic chair with a lumbar cushion, headrest, armrests, a curved 26-inch monitor, and a matcha mug. The room includes two multi-level cat trees, a couch, plants, and a planning board on the wall.

- **Overview:** drag to orbit, scroll to zoom, and click a cat for role details.
- **Walk around:** WASD or arrows, Shift to walk faster. Click the room to capture the mouse; Esc releases it. Drag-to-look and touch controls also work. Acceleration and stopping are smooth, with sliding collisions against walls, furniture and agents. Head bob and footsteps have separate switches.
- **Sit on couch:** watch the cats from the visitor's seat; drag to look, press E to stand.
- **Planning board:** jump to a readable view of the wall board. In interaction mode, look at a highlighted object within reach and press E or click to use it. F opens its available actions. R rotates a carried item, I inspects, G puts it down, and T throws gently. **Room objects** lists every assembly with a Find button. The fullscreen button expands the room.
- **Live updates:** the wall board, desk screens, and sidebar refresh from actual workflow events every half second. Completed runs show accepted improvements, saved lessons, and downloadable reports. Runs can finish in less than a second; **Watch run replay** animates recorded events at a readable pace and is explicitly labeled REPLAY.

**Generate & save policy** runs the production workflow and saves lesson packages and an evaluated local policy. Demo runs stage changes only. Both modes use the same limits as the CLI. The office accepts one run at a time, binds only to loopback, requires same-origin requests and a per-session token for starting runs, and loads no external assets. Do not start another CLI run in the same folder while the office is running. Stop the server with Ctrl+C. Use `--port 8766` if the default port is occupied.

The interface is responsive, supports keyboard controls and reduced motion, and uses original procedural 3D characters and furnishings. The night view includes a layered city-window portal, lit skyline, moon, stars, drifting clouds, warm lamps, cool moonlight, monitor glow, accent strips and subtle bloom. Low graphics disables shadows/bloom, reduces local lights and caps pixel ratio at 1. WebGL and browser graphics acceleration are required for the room; workflow controls and the HTML planning board still work if 3D rendering is unavailable. Optional original audio is bundled locally: footsteps start off, and music starts only through the speaker. No external fonts, paid runtime calls or publishing integration are added. Three.js 0.160.1 is bundled locally under the MIT license; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

For the optional browser smoke test, install `playwright-core` with `npm install --prefix .build-tools playwright-core`, start `python launch_office.py --root runtime/browser-check --port 8768 --no-browser`, and run `node tests/browser_office.cjs http://127.0.0.1:8768` in a second terminal. It uses installed Chrome (override `CHROME_PATH` if needed) and saves screenshots under `build/browser-check/`.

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
