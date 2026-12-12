"""Trusted local configuration only. HTTP never supplies paths or flags."""
import re
from pathlib import Path

import numpy as np

import lidar3d
import pointpillars
from .geometry import dense_track, frame_info

ROOT = Path(__file__).resolve().parents[1]
MAX_POINTS = 200_000
MAX_FRAMES = 48
MAX_BYTES = 8 << 20


class InputError(Exception):
    pass


def select(folder, limit=4, start=None):
    """Pick one continuous group of nuScenes keyframes or an ordered PCD folder."""
    if not 1 <= limit <= MAX_FRAMES:
        raise InputError("INVALID_LIMIT")
    folder = Path(folder).resolve(strict=True)
    child = folder / "samples" / "LIDAR_TOP"
    if child.is_dir():
        folder = child.resolve(strict=True)
    if not folder.is_dir():
        raise InputError("INVALID_FOLDER")
    names = [p.name for p in folder.iterdir() if p.name.lower().endswith((".pcd.bin", ".pcd"))]
    names.sort(key=lambda x: [int(v) if v.isdigit() else v for v in re.split(r"(\d+)", x)])
    if start:
        if start not in names:
            raise InputError("UNKNOWN_START_FRAME")
        names = names[names.index(start):]
    files = []
    last = None
    for name in names:
        path = folder / name
        if path.is_symlink() or path.resolve().parent != folder or not path.is_file():
            raise InputError("INVALID_FILE")
        if name.lower().endswith(".pcd.bin"):
            m = re.fullmatch(r"(.+)__LIDAR_TOP__(\d+)\.pcd\.bin", name)
            if not m:
                raise InputError("INVALID_NUSCENES_NAME")
            current = (m[1], int(m[2]))
            if last and (last[0] != current[0] or not 0 < current[1]-last[1] <= 750000):
                break
            last = current
        elif last:
            break
        if files and name.lower().endswith(".bin") != files[0].lower().endswith(".bin"):
            break
        if not 0 < path.stat().st_size <= MAX_BYTES:
            raise InputError("INVALID_SIZE")
        files.append(name)
        if len(files) == limit:
            break
    if not files:
        raise InputError("NO_PCD")
    return dict(folder=str(folder), files=files)


def read_frame(folder, name):
    path = Path(folder) / name
    if path.is_symlink() or path.resolve().parent != Path(folder) or not path.is_file():
        raise InputError("INVALID_FILE")
    with path.open("rb") as stream:
        blob = stream.read(MAX_BYTES+1)
    if not 0 < len(blob) <= MAX_BYTES:
        raise InputError("INVALID_SIZE")
    try:
        if name.lower().endswith(".pcd.bin"):
            if len(blob) % 20 or len(blob)//20 > MAX_POINTS:
                raise InputError("INVALID_BIN")
            # Native nuScenes records are x, y, z, intensity, ring.
            rows = np.frombuffer(blob, dtype="<f4").reshape(-1, 5)[:, :4]
            rows = rows[np.isfinite(rows).all(axis=1)]
        else:
            h, offset = lidar3d.pcd_header(blob[:8192])
            n = int(h["POINTS"][0])
            fields = h["FIELDS"]
            if (not 0 < n <= MAX_POINTS or not 3 <= len(fields) <= 16 or
                    not {"x", "y", "z"}.issubset(fields) or
                    h.get("COUNT", ["1"]*len(fields)) != ["1"]*len(fields) or
                    len(h["SIZE"]) != len(fields) or len(h["TYPE"]) != len(fields) or
                    any(x not in ("1", "2", "4", "8") for x in h["SIZE"])):
                raise InputError("INVALID_HEADER")
            if h["DATA"][0].lower() == "binary":
                if len(blob)-offset != n*sum(map(int, h["SIZE"])):
                    raise InputError("INVALID_SIZE")
            elif h["DATA"][0].lower() == "ascii":
                lines = (line.split(b"#")[0].split() for line in blob[offset:].splitlines())
                widths = [len(line) for line in lines if line]
                if len(widths) != n or any(w != len(fields) for w in widths):
                    raise InputError("INVALID_SIZE")
            else:
                raise InputError("INVALID_HEADER")
            rows = lidar3d.read_pcd(blob)
    except (IndexError, KeyError, TypeError, ValueError, OverflowError) as exc:
        raise InputError("INVALID_PCD") from exc
    if not len(rows):
        raise InputError("EMPTY_CLOUD")
    data = rows.astype("<f4", copy=False).tobytes()
    header = ("FIELDS x y z intensity\nSIZE 4 4 4 4\nTYPE F F F F\n"
              f"POINTS {len(rows)}\nDATA binary\n").encode()
    return header + data, data


def weights(path, judge):
    path = Path(path).resolve()
    if not path.is_file() or path.stat().st_size > 64 << 20:
        raise InputError("MISSING_WEIGHTS")
    digest = lidar3d.sha256_of(path)
    if digest not in lidar3d.PINNED:
        raise InputError("UNTRUSTED_WEIGHTS")
    if judge:
        pp = ROOT / "models" / pointpillars.WEIGHTS
        if not pp.is_file() or pp.stat().st_size > 64 << 20:
            raise InputError("MISSING_JUDGE")
        if lidar3d.sha256_of(pp) != pointpillars.WEIGHTS_SHA256:
            raise InputError("UNTRUSTED_JUDGE")
    return digest


def infer(job, directory):
    config = job["config"]
    digest = weights(config["model"], config["judge"])
    if digest != config["digest"]:
        raise InputError("WEIGHTS_CHANGED")
    import annotate
    import cvatkit as ck
    import torch
    import track3d

    registry = annotate.load_registry()
    argv = ["--task", "lidar3d", "--images", config["folder"], "--dry-run",
            "--model", config["model"]]
    if not config["judge"]:
        argv.append("--no-lidar-judge")
    args = annotate.build_parser(registry).parse_args(argv)
    spec = registry["lidar3d"]
    annotate.resolve_options(args, spec)
    if (annotate.unbuilt_refusal(spec, args.task, args.model) or annotate.run_problems(args)
            or args.lidar_review or args.lidar_bevfusion or args.push or args.job):
        raise InputError("INVALID_OPTIONS")
    rid = job["runId"]
    frames, media = [], []
    for i, name in enumerate(config["files"]):
        blob, data = read_frame(config["folder"], name)
        (directory / f"{i}.bin").write_bytes(data)
        frames.append(dict(index=i, number=i, name=name, load=lambda b=blob: b))
        media.append(dict(frame_info(rid, i, data), name=name))
    args.total_frames = len(frames)
    labels = dict(enumerate(sorted(set(track3d.LABELS.values())), 1))
    raw, _ = annotate.ADAPTERS["lidar3d"](frames, {v: k for k, v in labels.items()}, args)
    ck.validate_tracks(raw, len(frames))
    tracks = [dense_track(f"{rid}-t{i}", labels[t["label_id"]], t["shapes"], len(frames))
              for i, t in enumerate(raw)]
    return dict(task="lidar3d", frames=media, tracks=tracks, totals=dict(tracks=len(tracks)),
                model=dict(name="CenterPoint", sha256=digest, judge=args.lidar_judge,
                           device="cuda" if torch.cuda.is_available() else "cpu"))
