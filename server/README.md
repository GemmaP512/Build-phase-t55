# Local LiDAR API (mock and real local modes) and demo data

This folder holds three things:

- a local API with a **mock mode** (synthetic sweeps, no inference) and a
  **real local mode** that runs the tool on LiDAR files on this machine;
- the **demo data pipeline** that turns a precomputed tool export into the
  files the web demo replays;
- the evaluation script for that demo scene.

**What runs where.** The real local mode runs CenterPoint, with PointPillars
as the judge by default, and nothing else: it refuses `--lidar-bevfusion`. The
deployed site is a static build of `frontend/` with no backend, so it cannot
run the tool at all. It replays precomputed output of
`auto-annotate lidar3d --lidar-bevfusion` (BEVFusion plus PointPillars, the
tuned tracker and sparse keyframes) from `frontend/public/scene-0103/` and
`frontend/src/lib/scene0103.json`. See [Demo data pipeline](#demo-data-pipeline).

## Mock mode

Run from repository root in a separate Python 3.12 virtual environment.

```sh
python -m pip install -r server/requirements.txt
python -m unittest discover -s server/tests -v
python -m server
```

The tests that drive the real adapter with a stub detector, and the importer
tests, also need scipy and shapely, so install `server/requirements-real.txt`
for the full suite.

In a second terminal with the same environment run `python -m server.smoke`.
This starts a new synthetic job, expiring any previous result. Expect three
1856-point sweeps with a moving box and a 1025-point ground-only sweep.
Stop with Ctrl+C. Use a single process on 127.0.0.1:8712.

See [wire examples](../docs/API_CONTRACT.md) before configuring a local proxy.
There is no UI on /. Use GET /api/tasks to check connectivity.
The API stores only the latest job in memory. The child process reads generated
binary PCD with lidar3d and constructs known tracks with cvatkit. No inference,
user files, model downloads, remote access, CVAT writes or cancel endpoint.
Status logs contain supervisor events only. Worker output uses a private temporary
directory and a 1 MiB limit per file. The mock validation checks the specific
fixture. Real-mode results go through `validate_real` in `geometry.py` instead,
which checks frame metadata, track boundaries, outside markers, frame scores
(0 to 1, or null on filled frames) and point fits before publication.

## Real local mode (M2)

Use a separate Python 3.12 environment at repository root. Install a compatible
CUDA PyTorch build first if needed. The engine selects CUDA when available
and otherwise uses CPU. Install the remaining requirements and run:

```powershell
python -m pip install -r server/requirements-real.txt
python -m server.real "D:\nuScenes" --limit 4 --run --fetch-published
```

Omit the directory to open a native folder picker. Select the nuScenes root,
samples/LIDAR_TOP or a folder of ordered, metric LiDAR PCDs. The original data
stays local. The server uses temporary XYZI files and caches one run in RAM.
Only expose to a trusted local machine. No CVAT requests, writes or camera calls.

- The optional --fetch-published downloads missing public checkpoints from the
  engine's OpenMMLab URLs to models/. Both SHA-256 hashes must match. Without
  that flag, all weights must be present locally. The fine-tuned one-sweep
  weights are not publicly downloadable. Use --weights "D:\path\checkpoint.pth"
  for a pinned local CenterPoint file. The default search order is current
  fine-tune, previous fine-tune, published CenterPoint. PointPillars is enabled
  by default. Use --no-judge for an explicit CenterPoint-only run.
- Select --start with the exact filename and --limit 1 to 48 (default 4).
  Keyframes are naturally sorted. The native reader expects the nuScenes
  log__LIDAR_TOP__timestamp.pcd.bin convention and stops at a log change or
  a gap over 750 ms. This is a continuity heuristic, not an official scene ID.
  Use samples, not sweeps. Avoid mixing scenes in custom PCD folders.
  The API numbers frames from zero within the selected subset.
- Limits per frame are 8 MiB input, 200000 points, scalar fields, ASCII or
  binary PCD or native float32 XYZ/intensity/ring. Worker timeout is 30 min.
  Bad inputs fail closed. Never use arbitrary .pth files. The engine rejects
  hashes outside its pinned set. No model weights are included in this package.
- Open http://127.0.0.1:8712/api/runs/current and then the result URL printed
  by --run. A zero-track result is valid. Keep the terminal open and press
  Ctrl+C after completion. Logs from the engine are local to the terminal.
  No frontend is bundled. Real inference still needs validation on target hardware.

## Demo data pipeline

The web demo shows frames 1-32 of nuScenes scene-0103's 40 keyframes, which
hold 64 of the run's 69 tracks. Its boxes were computed offline by the tool
with `--lidar-bevfusion`; no inference runs in the browser. To rebuild them,
install `server/requirements-real.txt` (the importer needs numpy and scipy) and
run from repository root:

```powershell
python -m server.import_bevfusion path\to\scene-0103_bevfusion.json
```

Inputs:

- The tool's JSON export for scene-0103, made with the BEVFusion `e1222505`
  checkpoint. Frames are matched by nuScenes sample token, so the export may
  hold more frames than the demo. The importer refuses any other scene,
  checkpoint or a file with duplicate sample tokens.
- `frontend/src/lib/scene0103.json` (frame list and point counts),
  `frontend/public/scene-0103/reference.json` (sample tokens and the nuScenes
  ground-truth boxes) and the XYZI sweeps `frontend/public/scene-0103/*.bin`.

Outputs:

- `frontend/public/scene-0103/annotations.json`: one track per tool track,
  one box per frame with the frame score (`confidence`, null where the tool
  filled a frame the detector missed), the track's best score
  (`trackConfidence`), `sourceKeyframe` (whether the tool wrote that box as a
  CVAT keyframe or left it for CVAT to interpolate) and an optional point fit
  (`fit`). A track that ends before the last demo frame gets an outside copy
  of its last box on the next frame, as `cvatkit.close_track` writes for CVAT;
  without it CVAT would hold the last box to the end of the task. Pass an
  output path as a second argument to write elsewhere and skip the evaluation.
- `frontend/public/scene-0103/evaluation.json`, written by
  `python -m server.evaluate_demo`, which the importer runs afterwards. It
  pairs demo boxes one-to-one with ground-truth boxes of the same class by 3D
  IoU and stores, per pair, the frame score, the IoU, the IoU after the point
  fit and the horizontal distance from the sensor (the farther of the two
centres). Ground truth is used only for this
  score, never for fitting.

On scene-0103 the evaluation gives 945 matched pairs with a mean IoU of 0.593,
and 0.590 after the point fit. That is one scene, not the tool's benchmark.
The tool's measured results, on the nuScenes val test half and replayed with a
model of an annotator rather than timed people, are a matched 3D IoU of 0.668
against 0.625 for the default tool and 10.4% fewer per-track correction
actions (28,928 against 32,286). The 0.45 cut the script also prints is per
box. The tool itself keeps or drops whole tracks on their best score, with
floors of 0.55 for vehicles, 0.45 for pedestrians and two-wheelers and 0.40
for barriers.

Data: nuScenes (Caesar et al., CVPR 2020), for non-commercial use only.

### Khởi động trên Windows từ mã nguồn

Cài Python 3.12 x64 có Tcl/Tk. Mở `server/Start_nuScenes.cmd` trong nhánh
backend. Chương trình tạo môi trường riêng ở server/.venv, cài thư viện,
cho chọn thư mục nuScenes và checkpoint, tải weights công khai còn thiếu
từ OpenMMLab và chạy tối đa 4 keyframe. Chọn No ở hộp thoại checkpoint để
dùng thư mục models hoặc bản công khai. Đọc trạng thái tại
http://127.0.0.1:8712/api/runs/current và mở URL Result in trên màn hình.
Bản trong repo dùng trực tiếp mã nguồn hiện tại, không cần gói M1/M2.
