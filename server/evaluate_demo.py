"""Evaluate the exported scene against nuScenes boxes without using labels for fitting."""
from pathlib import Path
import json
import math

import numpy as np
from scipy.optimize import linear_sum_assignment
from scipy.spatial import ConvexHull

ROOT = Path(__file__).resolve().parents[1] / "frontend/public/scene-0103"
EDGES = np.array([(0,1),(1,2),(2,3),(3,0),(4,5),(5,6),(6,7),(7,4),(0,4),(1,5),(2,6),(3,7)])


def corners(box):
    angle = box['yaw']
    c, s = math.cos(angle), math.sin(angle)
    signs = [[x, y, z] for z in (-1, 1) for x, y in [(1,1),(-1,1),(-1,-1),(1,-1)]]
    return np.array(signs) * (np.array(box['size'])/2) @ np.array([[c,s,0],[-s,c,0],[0,0,1]]) + box['position']


def clipped_vertices(vertices, planes):
    # Intersect all twelve edges of one box with the other box's face planes.
    distance = vertices @ planes[:, :3].T + planes[:, 3]
    a, b = EDGES.T
    edge, face = np.where(distance[a] * distance[b] < 0)
    d0, d1 = distance[a[edge], face], distance[b[edge], face]
    start, end = vertices[a[edge]], vertices[b[edge]]
    hits = start + (end-start) * (d0 / (d0-d1))[:, None]
    candidates = np.vstack((vertices, hits))
    return candidates[(candidates @ planes[:, :3].T + planes[:, 3] <= 1e-7).all(axis=1)]


def iou(a, b):
    if (a.max(0) <= b.min(0)).any() or (b.max(0) <= a.min(0)).any():
        return 0.
    hull_a, hull_b = ConvexHull(a), ConvexHull(b)
    points = np.vstack((clipped_vertices(a, hull_b.equations), clipped_vertices(b, hull_a.equations)))
    if len(points) < 4 or np.linalg.matrix_rank(points-points[0]) < 3:
        return 0.
    overlap = ConvexHull(points).volume
    return overlap / (hull_a.volume + hull_b.volume - overlap)


def category(name):
    if name.startswith('human.pedestrian.'):
        return 'Pedestrian'
    if name in ('vehicle.bicycle', 'vehicle.motorcycle'):
        return 'Two_wheels'
    # nuScenes category names mapped to the tool's labels (track3d.LABELS).
    return {'vehicle.car':'Car','vehicle.truck':'Truck','vehicle.construction':'Construction_vehicle',
            'vehicle.bus.bendy':'Bus','vehicle.bus.rigid':'Bus','vehicle.trailer':'Trailer',
            'movable_object.barrier':'Barrier'}.get(name)


def evaluate():
    data = json.loads((ROOT/'annotations.json').read_text())
    reference = json.loads((ROOT/'reference.json').read_text())
    rows = []
    assert len(data['frames']) == len(reference) == 32
    for i, frame in enumerate(reference):
        assert frame['id'] in data['frames'][i]['name']
        boxes = [key['geom'] for t in data['tracks'] for key in t['keyframes']
                 if key['frame'] == i and not key['outside']]
        truth = [(category(b['label']), np.array(b['corners'])) for b in frame['boxes']]
        raw = np.array([[iou(corners(b), gt) if label == b['label'] else 0. for label, gt in truth] for b in boxes])
        # Freeze one-to-one baseline assignments so both measurements use identical pairs.
        ids, refs = linear_sum_assignment(raw, maximize=True)
        for j, k in zip(ids, refs):
            if raw[j, k] <= 0:
                continue
            box = boxes[j]
            fitted = iou(corners(box['fit']), truth[k][1]) if 'fit' in box else raw[j, k]
            # Require both original centres inside the selected horizontal radius.
            distance = max(math.hypot(*box['position'][:2]), math.hypot(*truth[k][1].mean(0)[:2]))
            rows.append([box['confidence'], raw[j, k], fitted, distance])
    for threshold in (None, .45):
        pairs = np.array([[a,b] for score,a,b,_ in rows if threshold is None or (score is not None and score >= threshold)])
        print(threshold, len(pairs), pairs.mean(0), 'improved', int((pairs[:,1]>pairs[:,0]+1e-7).sum()),
              'worse', int((pairs[:,1]<pairs[:,0]-1e-7).sum()))
    (ROOT/'evaluation.json').write_text(json.dumps(rows, separators=(',',':'),allow_nan=False))


if __name__ == '__main__':
    evaluate()
