# 5MOTION — local motion graphics engine

Prototype V0.1 independent of paid video generation APIs. This public repository contains a self-contained adaptation of the 5DESIGN V4 renderer: procedural visual assets only, no private product screenshots or credentials.

## Install
Python 3.10+ and FFmpeg (with libx264) on PATH.
```sh
python -m pip install -r requirements.txt
python render.py --output demo.mp4 --fps 60
```
Quick smoke test:
```sh
python render.py --output smoke.mp4 --fps 12 --seconds 2
```

Default: 720×1280, 28 seconds, 60 FPS, H.264/AAC. No narration. Supports an original synthesized stereo soundtrack, perspective-projected 3D icon tiles, eased movements, simulated clicks, kinetic typography, animated cards and wipes. The demo uses 5DESIGN branding and conceptual UI, not live screenshots.

## Roadmap
- Separate timeline, scene graph, asset registry, audio mixer and rendering pipeline.
- JSON scene format, keyframes, bezier curves, masks, nested compositions.
- Browser-based visual editor, preview and export queue.
- Optional Three.js/Remotion integration; verify licensing before commercial distribution.
- Real UI captures via user-provided assets, not private data scraping.
- Tests, resource limits, quality checks and export presets.

This is a code-driven proof of concept, not an After Effects replacement or a text-to-video AI service.