"""Wire geometry shared by the worker and the protocol reader."""
import math
import struct


def frame_info(rid, index, data, number=None):
    if len(data) % 16:
        raise ValueError("Incomplete XYZI")
    lo, hi = [math.inf]*3, [-math.inf]*3
    for point in struct.iter_unpack("<4f", data):
        if not all(map(math.isfinite, point)):
            raise ValueError("Nonfinite point")
        for k in range(3):
            lo[k] = min(lo[k], point[k])
            hi[k] = max(hi[k], point[k])
    return dict(index=index, number=index if number is None else number,
                name=f"mock-{index}", unit="m", cameras=[], calibration=None,
                pointCloudUrl=f"/api/runs/{rid}/frames/{index}/pointcloud",
                format="f32-xyzi-le", fields=["x", "y", "z", "intensity"],
                pointCount=len(data)//16, byteLength=len(data),
                bounds=dict(min=lo, max=hi) if data else None)


def dense_track(tid, label, shapes, count):
    keys = []
    for shape in shapes:
        i, p = shape["frame"], shape["points"]
        if (type(i) is not int or not 0 <= i < count or
                (keys and i != keys[-1]["frame"] + 1) or
                shape["type"] != "cuboid" or len(p) != 16 or
                not all(math.isfinite(v) for v in p) or any(p[3:5]) or
                any(p[9:]) or min(p[6:9]) <= 0):
            raise ValueError("Expected consecutive yaw-only cuboids")
        geom = dict(id=f"{tid}-f{i}", frame=i, label=label, space="lidar",
                    kind="cuboid3d", position=p[:3], size=p[6:9], yaw=p[5],
                    occluded=shape["occluded"], outside=shape["outside"])
        keys.append(dict(frame=i, outside=geom["outside"], geom=geom))
    if not keys:
        raise ValueError("Empty track")
    return dict(id=tid, label=label, kind="cuboid3d", dense=True, keyframes=keys)


def validate_real(job, result, directory):
    """Check worker metadata, track boundaries and identifiers before publication."""
    from track3d import LABELS
    rid, config = job["runId"], job["config"]
    count = len(config["files"])
    tracks = result["tracks"]
    model = result["model"]
    if (result["task"] != "lidar3d" or len(result["frames"]) != count or
            result["totals"] != {"tracks": len(tracks)} or
            model["name"] != "CenterPoint" or model["sha256"] != config["digest"] or
            model["judge"] != config["judge"] or model["device"] not in ("cpu", "cuda")):
        raise ValueError("Result mismatch")
    blobs = []
    for i, name in enumerate(config["files"]):
        path = directory / f"{i}.bin"
        if path.is_symlink() or not 0 < path.stat().st_size <= 200000*16:
            raise ValueError("Bad media size")
        data = path.read_bytes()
        if result["frames"][i] != dict(frame_info(rid, i, data), name=name):
            raise ValueError("Bad metadata")
        blobs.append(data)
    for j, track in enumerate(tracks):
        tid = f"{rid}-t{j}"
        keys = track["keyframes"]
        if (track["id"] != tid or track["label"] not in LABELS.values() or
                track["kind"] != "cuboid3d" or track["dense"] is not True or not keys):
            raise ValueError("Bad track")
        for k, key in enumerate(keys):
            i, g = key["frame"], key["geom"]
            if (type(i) is not int or not 0 <= i < count or i != keys[0]["frame"]+k or
                    type(key["outside"]) is not bool or g["outside"] != key["outside"] or
                    (key["outside"] and (not k or k != len(keys)-1)) or
                    (k == len(keys)-1 and i < count-1 and not key["outside"]) or
                    g["id"] != f"{tid}-f{i}" or g["frame"] != i or g["space"] != "lidar" or
                    g["label"] != track["label"] or g["kind"] != "cuboid3d" or
                    type(g["occluded"]) is not bool or len(g["size"]) != 3 or
                    len(g["position"]) != 3 or min(g["size"]) <= 0 or
                    not all(math.isfinite(v) for v in g["size"]+g["position"]+[g["yaw"]])):
                raise ValueError("Bad keyframe")
            # Detector evidence: a score in [0, 1] on detected frames, None on
            # filled ones, and an optional point fit. Outside markers carry neither.
            if key["outside"]:
                if "confidence" in g or "fit" in g:
                    raise ValueError("Bad keyframe")
            elif not (valid_score(g.get("confidence", "missing")) and
                      ("fit" not in g or valid_fit(g["fit"]))):
                raise ValueError("Bad keyframe")
    return blobs


def number(value):
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def finite(values, n):
    return (isinstance(values, list) and len(values) == n and
            all(number(v) and math.isfinite(v) for v in values))


def valid_score(score):
    return score is None or (number(score) and 0 <= score <= 1)


def valid_fit(fit):
    return (type(fit) is dict and set(fit) == {"position", "size", "yaw"} and
            finite(fit["position"], 3) and finite(fit["size"], 3) and
            min(fit["size"]) > 0 and finite([fit["yaw"]], 1))
