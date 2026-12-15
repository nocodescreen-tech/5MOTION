# 5MOTION Smart Studio V0.2
## Run
Install Node.js 20+; install FFmpeg with libx264 if you want MP4. No npm dependencies.
```sh
npm test
npm start
```
Open http://127.0.0.1:4173 in a recent Chromium-based desktop browser. The studio is local only. Do not expose the local conversion endpoint publicly.
## Functions
- Rule-based director: editable titles, duration, format and scene generation.
- Canvas preview, playback and scrubber.
- Scene and layer lists, text/shape/icon layers, property editing, ordering and time ranges.
- Six procedural motion effects and four easing curves. Depth is simulated; not a full 3D engine.
- Local autosave and JSON import/export.
- Browser real-time WebM export, optional synthesized instrumental and clicks, no voiceover.
- Local FFmpeg MP4 conversion. Requires FFmpeg installed; WebM fallback on conversion failure.
## Limits
No LLM connection, arbitrary keyframe editor, real Three.js, image/video upload, cloud rendering, multi-user authentication, or true 3D camera yet. The browser export is real-time and can drop frames; 60 fps is requested, not guaranteed. Keep the tab visible. The legacy Python demo remains separate and unchanged. GitHub Actions tests verify engine and server basics; browser visual QA and real MP4 export need manual verification.
