# LiDAR Studio web demo

A browser studio for reviewing 3D LiDAR pre-labels from the auto-annotate
`lidar3d` task. It shows one nuScenes scene: the point cloud in perspective,
top, side and front views, the six camera images with boxes projected onto
them, an inspector for each cuboid, and simple cuboid editing. It is a viewer
and reviewer, not a replacement for CVAT.

## The boxes are a replay

The deployed site is a static build of `frontend/` (see `vercel.json`). It has
no backend and runs no model. The boxes were produced offline by
`auto-annotate lidar3d --lidar-bevfusion` and are loaded from
`frontend/public/scene-0103/annotations.json`. No inference runs in the
browser, and the push button is disabled.

- Scene: nuScenes scene-0103, frames 1-32 of its 40 keyframes. Those frames
  hold 64 of the run's 69 tracks (1,025 boxes).
- Pipeline: BEVFusion (LiDAR-only fine-tune, weights `e1222505`) plus a
  PointPillars second opinion, tuned tracking and sparse keyframes. The boxes
  are the output of that whole pipeline, not of BEVFusion alone.
- Track filter: the tool keeps or drops **whole tracks** on their best score,
  with per-group floors: vehicle (Car, Truck, Bus, Trailer,
  Construction_vehicle) 0.55, Barrier 0.40, Pedestrian 0.45, Two_wheels 0.45.
  Ranges: vehicle 50 m, pedestrian and two-wheeler 40 m, barrier 30 m.
- Sparse keyframes: the tool sends keyframes and CVAT fills the frames between
  them, centre and size linearly and yaw the short way round (checked on a
  local CVAT on 2026-12-10). The replay lists the filled boxes too and tags
  each box "Keyframe" or "Interpolated (CVAT)".
- "Scene-0103 IoU vs nuScenes ground truth (this demo only)" in the studio is this scene's matched-pair mean against the
  nuScenes boxes (0.5929 over 945 pairs). It is not the benchmark below.

How the files are built is described in
[frontend/README.md](frontend/README.md#nuscenes-demo-deployed), and the data
format in [docs/API_CONTRACT.md](docs/API_CONTRACT.md#demo-replay--rev-02).

## Measured results of the tool

Scope: nuScenes val test half, scored by replaying the output against a model
of an annotator. These are not timings of real people.

| Measure | `--lidar-bevfusion` | Default tool | Change |
|---|---|---|---|
| Per-track correction actions | 28,928 | 32,286 | -10.4% |
| Frame-level cost | 33,830 | 36,353 | -6.9% |
| Matched 3D IoU | 0.668 | 0.625 | +0.043 |
| Overlapping track pairs | 17 | 131 | -114 |

BEVFusion test mAP: 0.5469 (the detector alone, before tracking).

## Known limits

- **Long trucks.** A known limit of the tool: it leaves long trucks for the
  annotator.
- **Point fit (experimental).** The optional refit from the sweep's points
  lowered IoU on this scene (0.5929 to 0.5902), so it is off by default.
- **One scene.** The demo replays 32 frames of one scene. Its numbers say
  nothing about other scenes.
- **Local API is local.** The Local API mode needs the Python server on the
  same machine. Its real mode runs CenterPoint, not BEVFusion; live BEVFusion
  in the server has not been built or tested.

## Tool version

The root tool files mirror the auto-annotate tool at commit `7792bea`, with one
change: a 4-line addition to `adapter_lidar3d` in `annotate.py` that records
per-frame detector scores in `args.lidar_scores` when the caller sets it. Only
the local server (`server/local.py`) uses it; the CLI is unaffected. Copying
`annotate.py` from the tool repo without these lines removes the scores from
the server's real mode.

## Run it locally

Needs Node.js and npm.

```sh
cd frontend
npm install
npm run dev        # http://127.0.0.1:5173, opens the scene-0103 replay
```

Optional local API, from the repository root in a Python 3.12 environment:

```sh
python -m pip install -r server/requirements.txt
python -m server   # synthetic four-frame run on 127.0.0.1:8712
```

Then select Local API in the studio. Vite proxies `/api` to the server. For
real CenterPoint inference on local nuScenes data, follow
[server/README.md](server/README.md) (`python -m server.real`, or
`server/Start_nuScenes.cmd` on Windows). No model weights are included in
this repository.

## Credit

Point clouds, camera images and reference boxes come from nuScenes:
H. Caesar et al., "nuScenes: A multimodal dataset for autonomous driving",
CVPR 2020. nuScenes data is for non-commercial use only; check the current
terms on nuscenes.org before reusing it.
