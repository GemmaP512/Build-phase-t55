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
