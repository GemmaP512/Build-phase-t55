"""Start local inference using only operator-selected data."""
import argparse
import os
from pathlib import Path
import tempfile
import urllib.request

import uvicorn

import lidar3d
import pointpillars
from . import main
from .local import InputError, ROOT, select, weights, read_frame


def fetch(module):
    """Optional one-time download from the URL pinned by the engine."""
    target = ROOT / "models" / module.WEIGHTS
    target.parent.mkdir(exist_ok=True)
    if target.exists():
        return target
    with tempfile.TemporaryDirectory(dir=target.parent) as temp:
        candidate = Path(temp) / "download"
        with urllib.request.urlopen(module.WEIGHTS_URL, timeout=90) as stream:
            data = stream.read((64 << 20)+1)
        if len(data) > 64 << 20:
            raise InputError("DOWNLOAD_TOO_LARGE")
        candidate.write_bytes(data)
        if lidar3d.sha256_of(candidate) != module.WEIGHTS_SHA256:
            raise InputError("CHECKSUM_MISMATCH")
        os.link(candidate, target)
    return target


def configure(a):
    config = select(a.folder, a.limit, a.start)
    for name in config["files"]:
        read_frame(config["folder"], name)
    if a.weights:
        model = Path(a.weights).resolve(strict=True)
    else:
        chosen, note = lidar3d.choose_weights(str(ROOT / "models" / lidar3d.WEIGHTS_FT))
        model = Path(chosen)
        if note:
            print(note)
        if not model.exists() and a.fetch_published:
            model = fetch(lidar3d)
    if a.judge and a.fetch_published:
        fetch(pointpillars)
    digest = weights(model, a.judge)
    return dict(config, model=str(model), digest=digest, judge=a.judge)


def run():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", nargs="?", help="nuScenes root, samples/LIDAR_TOP, or ordered PCD folder")
    parser.add_argument("--limit", type=int, default=4)
    parser.add_argument("--start", help="exact starting filename")
    parser.add_argument("--weights", help="pinned CenterPoint checkpoint")
    parser.add_argument("--judge", action=argparse.BooleanOptionalAction, default=True)
    parser.add_argument("--fetch-published", action="store_true",
                        help="fetch missing public weights from OpenMMLab after local data check")
    parser.add_argument("--run", action="store_true", help="start a job before serving HTTP")
    a = parser.parse_args()
    if not a.folder:
        from tkinter import Tk, filedialog, messagebox
        root = Tk()
        root.withdraw()
        a.folder = filedialog.askdirectory(title="Chọn thư mục nuScenes hoặc samples/LIDAR_TOP")
        if not a.folder:
            return
        if not a.weights and messagebox.askyesno("CenterPoint",
                "Bạn muốn chọn checkpoint CenterPoint .pth có sẵn?\n"
                "Chọn No để dùng weights trong models hoặc bản công khai nếu cho phép tải."):
            a.weights = filedialog.askopenfilename(title="CenterPoint", filetypes=[("Weights", "*.pth")])
            if not a.weights:
                return
        root.destroy()
    if a.run:
        import socket
        with socket.socket() as sock:
            try:
                sock.bind(("127.0.0.1", 8712))
            except OSError:
                parser.error("Port 8712 is busy. Stop the previous backend first.")
    try:
        config = configure(a)
    except (InputError, OSError) as exc:
        parser.error(str(exc))
    try:
        import cv2, torch, scipy.spatial, shapely.geometry
        print("PyTorch", torch.__version__, "CUDA available:", torch.cuda.is_available())
    except (ImportError, OSError) as exc:
        parser.error(f"Check server/requirements-real.txt: {exc}")
    main.CONFIG = config
    main.META["provenance"] = "real"
    print("CenterPoint:", lidar3d.PINNED[config["digest"]], "PointPillars:", a.judge)
    print("Selected", len(config["files"]), "frames:", config["files"][0], "...", config["files"][-1])
    if a.run:
        job = main.runs.start("lidar3d")
        print("Status: http://127.0.0.1:8712/api/runs/current")
        print("Result: http://127.0.0.1:8712/api/runs/" + job["runId"] + "/result")
    uvicorn.run(main.app, host="127.0.0.1", port=8712, workers=1,
                proxy_headers=False, access_log=False)


if __name__ == "__main__":
    run()
