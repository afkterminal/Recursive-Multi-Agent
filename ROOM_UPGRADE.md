# Studio upgrade and test checkpoints

The existing stack stays in place: Python's local HTTP server, the bundled Three.js 0.160.1 renderer, procedural geometry, and the Windows launcher. The three agents and their real workflow, reports, production runs, planning board, replay, couch and touch controls are retained.

## Order and checkpoints

1. **Night setting:** layered city-window parallax, lit skyline, moon, stars, drifting clouds, warm lamps, cool moonlight, monitor spill, accent strips, subtle bloom, a coffee corner, and low graphics.
2. **Natural walking:** 1.65 m eye height, WASD/arrows, Shift, mouse capture with Escape release, exponential acceleration/stopping, short collision sweeps with sliding, optional head bob and footsteps, and touch controls.
3. **Manual interactions:** reach-gated highlighting, object names and actions, E/click, action panels, small-item carrying/rotation/placement/throwing, lamp brightness, openings, chairs, screens, real time, speaker music and live agent tasks.

Choose a checkpoint in **Test mode**. The same server also accepts `/?stage=1`, `/?stage=2`, and `/?stage=3`. Stage 1 preserves the original navigation. Stage 2 enables the new walking. Stage 3 adds manual object actions. Default: stage 3.

Changing test mode reloads the view and resets decorative object placement. Agent policies, generated lessons and reports stay saved.

## Original inventory, before changes

Objects are counted as usable assemblies: a mug includes its handle; a chair includes its casters; a cat tree includes fixed platforms and posts. Built-in cushions are part of the couch; loose pillows and the throw are separate.

- Mochi, Cleo and Jasper: three seated, animated cat agents.
- Three workstations, each containing a desk, ergonomic chair, curved 26-inch monitor, keyboard, mouse, matcha mug, coaster, notebook and nameplate.
- Couch with three seat cushions, three back cushions, two loose pillows and one throw.
- Coffee table and one book.
- Two cat trees, each with a base, scratching posts, three platforms, hideaway, top bed and one hanging toy.
- Three floor plants and one cabinet-top plant, including their pots.
- Storage cabinet with three doors, three knobs and two books on top.
- Floating bookshelf with seven books.
- Planning board and frame, wall-art sign, wall clock, woven rug and floor lamp.
- One window, frame, sill, two side curtains, and a flat daytime landscape.
- Non-interactive architecture: wooden floor, raised base, two full walls, low right wall, front edge and baseboard trim. There was no ceiling, room door, wall switch, coffee machine, speaker, separate computer tower or drawer.

## Final usable inventory: 82 objects

| Objects / stable IDs | Count | Action in stage 3 |
| --- | ---: | --- |
| `agent-creator`, `agent-reviewer`, `agent-manager` | 3 | Turn toward visitor; show role, live status and task |
| `desk-creator`, `desk-reviewer`, `desk-manager` | 3 | Inspect workstation and actual agent plan |
| `chair-creator`, `chair-reviewer`, `chair-manager` | 3 | Push/pull; occupied seats retain their agents |
| `visitor-chair` | 1 | Sit, push, pull |
| `monitor-creator`, `monitor-reviewer`, `monitor-manager` | 3 | Enlarge actual live screen; power on/off |
| `computer-creator`, `computer-reviewer`, `computer-manager` | 3 | Power corresponding workstation on/off |
| `keyboard-creator`, `keyboard-reviewer`, `keyboard-manager` | 3 | Wake corresponding workstation |
| `mouse-creator`, `mouse-reviewer`, `mouse-manager` | 3 | Pick up, inspect, rotate, place or gently throw |
| `mug-creator`, `mug-reviewer`, `mug-manager` | 3 | Pick up, inspect, rotate, place or gently throw |
| `coaster-creator`, `coaster-reviewer`, `coaster-manager` | 3 | Pick up, inspect, rotate, place or gently throw |
| `notebook-creator`, `notebook-reviewer`, `notebook-manager` | 3 | Pick up, inspect, rotate, place or gently throw |
| `nameplate-creator`, `nameplate-reviewer`, `nameplate-manager` | 3 | Read name, role and live task |
| `lamp-creator`, `lamp-reviewer`, `lamp-manager` | 3 | Switch on/off; adjust brightness |
| `floor-lamp` | 1 | Switch on/off; adjust brightness |
| `light-switch` | 1 | Switch actual room lights on/off |
| `accent-strips` | 1 | Toggle emissive accent strips |
| `window` | 1 | Open/close inner sash; layered night view |
| `curtain--1`, `curtain-1` | 2 | Open/close curtains |
| `blinds` | 1 | Raise/lower blinds |
| `door` | 1 | Open/close studio door; room boundary remains enforced |
| `couch` | 1 | Sit and watch the agents; E stands up |
| `pillow-1`, `pillow-2`, `throw` | 3 | Pick up, inspect, rotate, place or gently throw |
| `coffee-table` | 1 | Slide table |
| `coffee-book` | 1 | Pick up and inspect |
| `cat-tree--5.1`, `cat-tree-4.9` | 2 | Gently rock scratching tree |
| `toy--5.1`, `toy-4.9` | 2 | Tap/swing; pick up |
| `plant--5.1--4.15`, `plant-5.1--4.25`, `plant-5.1-3.85`, `cabinet-plant` | 4 | Rotate plant toward the window |
| `cabinet` | 1 | Inspect cabinet |
| `cabinet-door-0`, `cabinet-door-1`, `cabinet-door-2` | 3 | Open/close door |
| `drawer` | 1 | Slide drawer open/closed (open cabinet doors first) |
| `cabinet-book-1`, `cabinet-book-2` | 2 | Pick up and inspect |
| `bookshelf` | 1 | Browse shelf labels |
| `shelf-book-0` through `shelf-book-6` | 7 | Pick up and inspect individually |
| `planning-board` | 1 | Read actual workflow progress |
| `wall-art` | 1 | Straighten picture |
| `clock` | 1 | Actual local time, moving hands and time panel |
| `rug` | 1 | Straighten rug |
| `coffee-machine` | 1 | Prepare coffee in the corner cup |
| `matcha-tin`, `coffee-cup` | 2 | Pick up and inspect |
| `speaker` | 1 | Play/stop quiet original instrumental |

Walls, floor, ceiling and structural trim are deliberately non-interactive. The skyline is a layered visual portal, not an explorable city. Fixed parts of an assembly share that assembly's action.

## Controls

- Walk: WASD/arrows. Shift: faster. Click room: capture mouse. Escape: release mouse.
- Drag to look when capture is unavailable. Mobile: arrow pad and look buttons.
- Look at an object within 2.35 m: highlight, name and primary action. E or click: use. F: secondary actions.
- Carry: R rotate, I inspect, G place, T gentle throw; matching touch buttons are provided.
- Room objects: list every registered assembly; Find moves to a nearby viewing position, then use E/F normally.
- Head bob and footsteps have separate switches. Music starts only through the speaker. Low graphics disables shadows and postprocessing and caps pixel ratio at 1.

## Run and verify

The newly built version is `dist\night-studio\RecursiveAgents.exe`; the older running `dist\RecursiveAgents.exe` was left untouched. Run the new executable, or `python launch_office.py`. The launcher prints the local URL. Select test modes 1, 2 and 3 in order. Existing saved data is retained.

Rebuild this separate version with `.venv-build\Scripts\python.exe -m PyInstaller --noconfirm --distpath dist/night-studio RecursiveAgents.spec`.

Developer checks:

```powershell
python -m unittest discover -s tests -v
node tests/test_motion.cjs
# Start an isolated test server:
python launch_office.py --root runtime/studio-check --port 8768 --no-browser
# In another terminal:
node tests/browser_studio.cjs http://127.0.0.1:8768
node tests/browser_office.cjs http://127.0.0.1:8768
```

Browser tests require installed Chrome and local `playwright-core` as described in README.md. Screenshots and machine-readable inventory are written to `build/studio-check/`. The test-only action dispatcher exists only with `?test=1`; normal interaction always uses the reach test.

Target: 60 FPS on an ordinary laptop with graphics acceleration. The displayed FPS is measured at runtime; software-rendered headless tests do not establish laptop GPU performance. Use Low if needed.
