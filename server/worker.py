"""One mock job. Keep stdout/stderr separate from the result file."""
import json
import sys
from pathlib import Path

from . import fixtures as f
from .geometry import dense_track, frame_info


def simulate(job, directory):
    import cvatkit as ck
    import lidar3d

    rid = job["runId"]
    frames, keys = [], []
    for i in range(f.COUNT):
        raw = f.cloud(i)
        header = ("FIELDS x y z intensity\nSIZE 4 4 4 4\nTYPE F F F F\n"
                  f"POINTS {len(raw)//16}\nDATA binary\n").encode()
        data = lidar3d.read_pcd(header + raw).astype("<f4", copy=False).tobytes()
        (directory / f"{i}.bin").write_bytes(data)
        frames.append(frame_info(rid, i, data))
        if i < f.COUNT - 1:
            p = ck.cuboid_3d_points(f.center(i), [0, 0, f.YAW], [4, 2, 2])
            keys.append(ck.tracked_shape(i, "cuboid", p))
    track = ck.track(1, ck.close_track(keys, f.COUNT))
    ck.validate_tracks([track], f.COUNT)
    item = dense_track(rid+"-t0", "mock-car", track["shapes"], f.COUNT)
    return dict(task="lidar3d", frames=frames, tracks=[item], totals={"tracks": 1})


def dispatch(job, directory):
    if "config" not in job:
        return simulate(job, directory)
    from .local import infer, InputError
    try:
        return infer(job, directory)
    except (InputError, OSError):
        raise InvalidInput() from None


class InvalidInput(Exception):
    pass


def execute(job, directory, handler=dispatch):
    try:
        return dict(runId=job["runId"], result=handler(job, directory))
    except InvalidInput:
        code = "INVALID_INPUT"
    except SystemExit:
        code = "ENGINE_EXIT"
    except ValueError:
        code = "INVALID_GEOMETRY"
    except ImportError:
        code = "MISSING_DEPENDENCY"
    except Exception:
        code = "WORKER_FAILED"
    return dict(runId=job["runId"], error=code)


if __name__ == "__main__":
    dest = Path(sys.argv[1])
    payload = execute(json.load(sys.stdin), dest.parent)
    dest.write_text(json.dumps(payload, allow_nan=False), encoding="utf8")
