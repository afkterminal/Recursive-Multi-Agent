# Studio asset sources

No stock models, downloaded city photographs, commercial recordings, external fonts or CDN assets are loaded by the app.

| Asset | Source | License / availability |
| --- | --- | --- |
| Three.js 0.160.1 | [Three.js r160](https://github.com/mrdoob/three.js/tree/r160); bundled at `channel_agents/web/vendor/three.module.js` | MIT; full license bundled in `THREE-LICENSE.txt` |
| Existing cats, office furniture and textures | Existing project procedural geometry and canvas textures in `room.js` | Original project material, retained |
| New skyline layers, lit buildings, moon, stars, clouds, lamps and coffee-corner geometry | Original procedural code and canvas textures in `studio-scene.js` | New rendered visual assets dedicated under CC0-1.0; see `LICENSE-ASSETS.txt` |
| Soft footstep, `web/audio/step.wav` | Original Sound generation: one soft slipper step on an oak floor, quiet dry studio recording | New generated audio dedicated under CC0-1.0; trimmed to 0.6 s and given a short end fade |
| Quiet instrumental, `web/audio/night-studio.wav` | Original Sound generation: 30 s of calm felt/electric piano and a faint pad, no requested artist or existing composition | New generated audio dedicated under CC0-1.0; short start/end fades added to the existing generated recording |

CC0 reference: [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/). The third-party renderer retains its MIT license. This asset dedication does not change the license of existing project code or existing assets.

The original Sound WAVs and matching continuation files are retained locally under ignored `runtime/audio-originals/`. Continuation files and private transfer credentials are not shipped. Both runtime WAVs are bundled for offline playback; no generator or API is called by the app.
