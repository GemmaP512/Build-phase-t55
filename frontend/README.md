# auto-annotate | 3D LiDAR Studio (`frontend/`)

CVAT-inspired local-first 3D LiDAR annotation studio focused on `lidar3d` (Team Handoff V3).

## Commands

```bash
cd frontend
npm install
npm run dev         # http://127.0.0.1:5173 (proxies /api -> http://127.0.0.1:8712)
npm run test        # Vitest unit tests (geometry, binary XYZI decoder, store)
npm run typecheck   # tsc --noEmit
npm run build       # Production bundle check
```

## Coordinate & Geometry Conventions

- **Source LiDAR frame (`space: "lidar"`)**: nuScenes `LIDAR_TOP` right-handed metres (`+X` right, `+Y` forward, `+Z` up).
- **Three.js render mapping**: `(x_L, y_L, z_L) -> (x_L, z_L, -y_L)` with `scale = [L, H, W]` (full extents) and `rotation.y = +yaw` (radians CCW around `+Z_L` from `+X_L`). Verified against 8-corner direct projection in `src/lib/__tests__/lidarGeometry.test.ts`.
- **Orthographic views**: `Top`, `Side`, and `Front` slice a local 3D slab around the selected cuboid (or ego corridor when unselected).
- **Provenance & Safety**:
  - Mock mode uses procedural synthetic sweeps tagged `provenance: "mock"` with persistent banner/watermark and CVAT Push disabled.
  - Camera calibration depends on the data source. Mock runs and Local API runs carry `calibration: null` and no camera overlay. The nuScenes demo does have calibration: `public/scene-0103/reference.json` holds one 3x4 LiDAR-to-pixel projection matrix per camera per frame, consistent with the nuScenes calibration tables (no script in this repo writes it), and the 2D camera panel uses it to draw boxes on the six images (see below).

## nuScenes demo (deployed)

The site on Vercel is a static build of this folder (`vercel.json` builds
`frontend/` only). It has no backend, runs no model and cannot start the tool.
The boxes it shows are a **precomputed replay**: they were produced offline by
`auto-annotate lidar3d --lidar-bevfusion` and are loaded from JSON. No
inference runs in the browser.

### Data and credit

- Point clouds, camera images and reference boxes come from scene-0103 of
  nuScenes: H. Caesar et al., "nuScenes: A multimodal dataset for autonomous
  driving", CVPR 2020. nuScenes is licensed for non-commercial use only; check
  the current terms on nuscenes.org before reusing these files.
- The demo uses frames 1-32 of the scene's 40 keyframes. Those frames hold 64
  of the run's 69 tracks.

| File | What it is | How it is made |
|---|---|---|
| `src/lib/scene0103.json` | Frame list: index, sweep name, point count | Committed with the sweeps |
| `public/scene-0103/NNN-<timestamp>.bin` | One LiDAR sweep per frame, little-endian float32 XYZI (16 bytes per point) | Converted from the nuScenes `LIDAR_TOP` samples |
| `public/scene-0103/cameras/<timestamp>-CAM_*.jpg` | The six camera images per frame | Copied from nuScenes |
| `public/scene-0103/reference.json` | Per frame: sample token, camera names and image sizes, a 3x4 projection matrix per camera, and the nuScenes ground-truth boxes as eight corners in the LiDAR frame | Built offline from the nuScenes tables. No script in this repo writes it; `server/import_bevfusion.py` and `server/evaluate_demo.py` read it |
| `public/scene-0103/annotations.json` | The replayed boxes: 64 tracks, 1,025 boxes | `python -m server.import_bevfusion <scene-0103 export>` |
| `public/scene-0103/evaluation.json` | 945 matched box pairs for the "Scene-0103 IoU vs nuScenes ground truth (this demo only)" readout | `python -m server.evaluate_demo` (also run at the end of an import that writes the default file) |

`server/import_bevfusion.py` reads the owner's `--lidar-bevfusion` export for
scene-0103 (BEVFusion weights `e1222505`), keeps the frames whose nuScenes
sample token matches `reference.json`, and writes one box per track per frame.
Each box keeps the export's frame score (`confidence`), the track's best score
(`trackConfidence`) and whether the frame is a sparse keyframe
(`sourceKeyframe`). It also stores an optional point fit (`fit`) computed by
`server/smart_fit.py` from the sweep's own points. A track that ends before
the last frame gets a CVAT `outside` marker on the next frame. The marker has
no frame score (`confidence`) and no fit, but keeps the track's
`trackConfidence`, which is a track-level score (see
`server/tests/test_import.py`). The local server's result check
(`server/geometry.py`) rejects an outside marker that carries `confidence` or
`fit`, and any `confidence` outside 0-1. The markers were added in the
2026-12-15 fix round (26 in `public/scene-0103/annotations.json`). An optional
second argument writes to another file and skips the evaluation. The import
stops if the scene, the weights name or the frame alignment is wrong, or if a
score falls outside 0-1.

`server/evaluate_demo.py` matches replayed boxes to the reference boxes frame
by frame (same class, one-to-one, highest 3D IoU first) and writes one row per
pair: frame score, IoU, IoU after the point fit, and the larger of the two
horizontal centre distances. Running either script needs `numpy` and `scipy`.

### What the boxes are

- The tool keeps sparse keyframes and lets CVAT fill the frames between them.
  CVAT interpolates centre and size linearly and yaw the short way round
  (checked on a local CVAT on 2026-12-10). The export already lists those
  filled boxes, so nothing is interpolated on load. 688 boxes are keyframes
  and 337 are filled; the inspector tags them "Keyframe" or
  "Interpolated (CVAT)" from `sourceKeyframe`.
- Editing a box makes it a keyframe. The browser then re-interpolates the
  track around it the way CVAT does (`reinterpolateAround` in
  `src/lib/cuboidEditing.ts`): on each side it skips the filled model boxes
  and, if the next box is a keyframe and not an outside marker, recomputes
  every filled box in between with centre and size linear and yaw the short
  way round, dropping their point fit. A side that reaches the track's end,
  an outside marker or the last loaded frame is left as it is.
- The frame score is shown separately. It is `null` when the detector found
  nothing for that track on that frame (91 boxes). A filled box can still
  have a frame score.
- The boxes come from the whole `--lidar-bevfusion` pipeline: BEVFusion plus
  PointPillars, tuned tracking and sparse keyframes, not from BEVFusion alone.

### Filters

- **Track floors.** On by default. Like the tool, it keeps or drops **whole
  tracks** on their score: `trackConfidence`, or the best frame score
  (`confidence`) when a track has no `trackConfidence`. Floors per class
  group: vehicle (Car, Truck, Bus, Trailer, Construction_vehicle) 0.55,
  pedestrian 0.45, two-wheeler 0.45, barrier 0.40. A track with no score at
  all is never dropped, and manual boxes and outside markers always stay.
  Filled boxes stay with their track. A slider (-0.30 to +0.30) moves all
  floors together by the same amount, clamped to 0-1; double-click returns
  to the tool's floors. The tool applied the same floors before export, so
  at the default setting all 64 tracks in this scene pass.
- **Range.** Two buttons, available in the demo only: "All" (the default)
  or "Tool ranges 50 / 40 / 30 m", the tool's range per class group
  (vehicle 50 m, pedestrian and two-wheeler 40 m, barrier 30 m; other
  classes, such as traffic cones in the ground truth, 50 m). It hides
  replayed and ground-truth boxes whose centre lies farther than that
  horizontal distance from the LiDAR. Manual boxes stay.
- **Hide interpolated (CVAT).** Off by default. Hides the boxes CVAT fills
  between keyframes, that is every box with `sourceKeyframe === false`.
  Keyframes, edited boxes and outside markers stay.
- **Point fit (experimental).** Off by default. It swaps each box for its
  `fit` where one exists (101 boxes). On this scene it lowered the mean IoU
  from 0.5929 to 0.5902 (82 pairs worse, 19 better), and it can change a
  track's size from frame to frame.

### Two different numbers

"Scene-0103 IoU vs nuScenes ground truth (this demo only)" is one scene's matched-pair mean (0.5929 over 945 pairs, frames
1-32). It is not the tool's benchmark. The tool's measured results are on the
nuScenes val test half, replayed with a model of an annotator rather than
timed people: matched 3D IoU 0.668 against 0.625 for the default tool, and
10.4% fewer per-track correction actions (28,928 against 32,286). See
[DEMO.md](../DEMO.md) for the full figures and their limits.

## Local API

The Local API toggle needs `python -m server` (or `server.real`) running on
the same machine. It cannot work on the deployed site.

Start `python -m server` at repository root for a four-frame synthetic HTTP run.
For real inference use `server/Start_nuScenes.cmd` on Windows or follow
[the backend instructions](../server/README.md). Run Vite as above and select
Local API. The studio restores the latest run if present. Otherwise select
Run dry-run. Model options are set at server startup. The data source badge
follows the backend provenance. Wire format follows [API v0.1](../docs/API_CONTRACT.md).

To verify the integration, run `python -m server` at repository root with Vite
stopped. In frontend/ run `node smoke-local.mjs` (Node 22+). The check starts
its own Vite proxy and replaces the latest synthetic job. It refuses real mode.
