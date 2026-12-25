# Night-studio verification

## Passed

- All 20 Python workflow, launcher and HTTP tests. Static checks include the new JavaScript modules and both bundled WAVs.
- Pure movement tests: matching results at 30 and 144 FPS, acceleration/stopping, faster Shift movement, sliding and long-frame collision sweeps.
- Three ordered browser checkpoints, run against both source and the packaged Windows app:
  - Night setting, city parallax, cloud movement, graphics settings and an actual demo run.
  - Keyboard walking, Shift speed, desk collision, mouse release without teleporting, head-bob switch, footstep switch, mobile arrows and responsive layout.
  - Within-reach highlighting, E/F actions, seating/standing, role/status/task panel, pickup/rotation/gentle throw bounds, lamp brightness, opening/closing, workstation power, object inventory and an actual production run.
- A primary action dispatched for every one of the 82 registered assemblies. Normal reach-gated interactions are tested separately; the exhaustive dispatcher is available only with `?test=1`.
- Original office regression suite: rendering, original navigation checkpoint, couch, board, demo, production, replay, report download, role cards, mobile layout and WebGL fallback.
- Original overview cat-profile shortcut retained and explicitly checked.
- Packaged JavaScript and audio matched source by SHA-256. The asset-license file is included in the executable archive.
- WAV decoding, duration and levels validated. Footstep: 0.6 seconds. Instrumental: 30 seconds. Original WAVs and matching continuation files remain in ignored local storage.

The test suites use an isolated runtime folder and do not change the user's saved policy. Browser screenshots and the machine-readable inventory are under `build/studio-check/` and `build/browser-check/`.

## Limits and manual checks

- 60 FPS on an ordinary laptop remains a hardware test. Automated browser checks used software rendering. Low graphics removes bloom and shadows, caps pixel ratio at 1 and limits local lights to the nearest three.
- The city is a layered parallax window view, not a navigable exterior. Opening the room door/window does not remove the room boundary.
- Occupied agent chairs can be pushed/pulled; the visitor chair and couch provide empty seats. Fixed cushions, tree platforms, trim and furniture hardware belong to their usable assembly.
- Carrying and throwing use swept bounding boxes and gentle gravity/bounce, rather than a full rigid-body physics engine. Small items are not breakable and do not collide with one another.
- Decorative object placement resets on reload or checkpoint changes. Agent policies, lessons and reports remain saved.
- Audio files were technically validated; a listening check is still recommended because audio audition input was unavailable in this session. Footsteps begin off; the speaker never auto-starts music.

## How to run

Launch `dist\night-studio\RecursiveAgents.exe`. The older executable was left untouched while running. Close the older app before using production runs in the new version, since both use the same default saved-data folder.

Use Test mode 1, then 2, then 3. See [ROOM_UPGRADE.md](ROOM_UPGRADE.md) for the complete inventory and controls, and [ASSET_SOURCES.md](ASSET_SOURCES.md) for provenance and licensing.
