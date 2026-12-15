"""Run python -m server.import_bevfusion path/to/scene-0103_bevfusion.json [output.json]."""
import json
import sys
from pathlib import Path

import numpy as np

from .evaluate_demo import ROOT, evaluate
from .smart_fit import fit_box

RUN = "scene-0103-bevfusion-e1222505"


def close_track(track, count):
    """Append CVAT's outside marker to a track that ends before the last frame.

    Same rule as cvatkit.close_track: CVAT keeps showing a track's last box for
    the rest of the task unless an outside copy follows it on the next frame.
    The copy keeps the last box's geometry and the track score, but no frame
    score or point fit, because nothing was detected on that frame.
    """
    keys = track["keyframes"]
    last = keys[-1]
    if last["outside"] or last["frame"] >= count - 1:
        return track
    i = last["frame"] + 1
    geom = {k: v for k, v in last["geom"].items() if k not in ("confidence", "fit")}
    geom.update(id=f'{track["id"]}-f{i}', frame=i, outside=True, sourceKeyframe=True)
    keys.append(dict(frame=i, outside=True, geom=geom))
    return track


def convert(source, target=None):
    data = json.loads(source.read_text(encoding="utf-8-sig"))
    frames = json.loads((ROOT.parents[1]/"src/lib/scene0103.json").read_text())
    refs = json.loads((ROOT/"reference.json").read_text())
    lookup = {f["nuscenes_sample_token"]: f for f in data["frames"]}
    if (data["scene"] != ROOT.name or len(lookup) != len(data["frames"]) or
            len(frames) != len(refs) or "e1222505.pth" not in data["tool"]):
        raise ValueError("Expected scene-0103 BEVFusion e1222505 export with unique sample tokens")
    tracks = {}
    for i, (meta, ref) in enumerate(zip(frames, refs)):
        # Only use the sample token and timestamp to align the input sweeps.
        frame = lookup[ref["sampleToken"]]
        if ref["id"] not in meta["name"] or meta["index"] != i:
            raise ValueError(f"Frame mismatch at {i}")
        cloud = np.fromfile(ROOT/meta["name"].replace(".pcd.bin", ".bin"), dtype="<f4").reshape(meta["pointCount"], 4)
        for obj in frame["objects"]:
            tid = f'{RUN}-t{obj["track_id"]}'
            label = obj["class"]
            track = tracks.setdefault(tid, dict(id=tid, label=label, kind="cuboid3d", dense=True, keyframes=[]))
            keys = track["keyframes"]
            if label != track["label"] or (keys and keys[-1]["frame"] == i):
                raise ValueError(f"Inconsistent or duplicate track {tid} at {i}")
            if keys and keys[-1]["frame"] != i-1:
                track["dense"] = False
            score = obj["frame_score"]
            geom = dict(id=f"{tid}-f{i}", frame=i, label=label, space="lidar", kind="cuboid3d",
                        position=[obj["position"][axis] for axis in "xyz"],
                        size=[obj["dimensions"][axis] for axis in ("length", "width", "height")],
                        yaw=obj["yaw"], outside=False, confidence=score,
                        trackConfidence=obj["score"], sourceKeyframe=obj["keyframe"])
            if (min(geom["size"]) <= 0 or (score is not None and not 0 <= score <= 1)
                    or not 0 <= obj["score"] <= 1):
                raise ValueError(f"Invalid detection for {tid} at {i}")
            fit = fit_box(cloud, geom)
            if fit:
                geom["fit"] = fit
            keys.append(dict(frame=i, outside=False, geom=geom))
    for track in tracks.values():
        close_track(track, len(frames))
    output = dict(task="lidar3d", frames=frames, tracks=list(tracks.values()), totals=dict(tracks=len(tracks)),
                  model=dict(name="BEVFusion", tool=data["tool"]), runId=RUN, version="0.1", provenance="real")
    Path(target or ROOT/"annotations.json").write_text(json.dumps(output, separators=(",", ":"), allow_nan=False))
    keys = [k for t in tracks.values() for k in t["keyframes"]]
    print(len(tracks), "tracks", sum(not k["outside"] for k in keys), "cuboids",
          sum(k["outside"] for k in keys), "outside markers")


if __name__ == "__main__":
    convert(Path(sys.argv[1]), sys.argv[2] if len(sys.argv) > 2 else None)
    if len(sys.argv) == 2:
        evaluate()
