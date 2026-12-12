# Local LiDAR API · MOCK DATA

Run from repository root in a separate Python 3.12 virtual environment.

```sh
python -m pip install -r server/requirements.txt
python -m unittest discover -s server/tests -v
python -m server
```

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
fixture and must be replaced with real-data validation before enabling inference.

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

### Khởi động trên Windows từ mã nguồn

Cài Python 3.12 x64 có Tcl/Tk. Mở `server/Start_nuScenes.cmd` trong nhánh
backend. Chương trình tạo môi trường riêng ở server/.venv, cài thư viện,
cho chọn thư mục nuScenes và checkpoint, tải weights công khai còn thiếu
từ OpenMMLab và chạy tối đa 4 keyframe. Chọn No ở hộp thoại checkpoint để
dùng thư mục models hoặc bản công khai. Đọc trạng thái tại
http://127.0.0.1:8712/api/runs/current và mở URL Result in trên màn hình.
Bản trong repo dùng trực tiếp mã nguồn hiện tại, không cần gói M1/M2.
