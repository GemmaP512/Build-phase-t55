"""Refine upright detector boxes using only returns from the current LiDAR sweep."""
import math

import numpy as np


def axes(angle):
    c, s = math.cos(angle), math.sin(angle)
    return np.array([[c, -s], [s, c]])


def fit_box(points, box):
    centre = np.array(box["position"], dtype=float)
    size = np.array(box["size"], dtype=float)
    yaw = box["yaw"]
    half = size / 2
    delta = points[:, :3] - centre
    local = delta[:, :2] @ axes(yaw)
    inside = (np.abs(local) <= half[:2] + np.minimum(half[:2]*.25, .22)).all(axis=1)
    body = delta[inside & (delta[:, 2] > -half[2]+.25) & (delta[:, 2] < half[2]+.18)]
    if len(body) < 12:
        return None

    # Prefer a well-supported straight wall over a noisy minimum-area rectangle.
    if size[0] > 2 and len(body) >= 40:
        def loss(offset):
            xy = body[:, :2] @ axes(yaw + offset)
            distances = np.abs(np.abs(xy) - half[:2])
            return np.minimum(distances.min(axis=1), .25).mean() + .12*abs(offset)
        yaw += min(np.deg2rad(np.arange(-6, 7)), key=loss)

    rotation = axes(yaw)
    xy = body[:, :2] @ rotation
    # Partial views hide the far side. Expand only where several returns
    # extend beyond a predicted face, keeping the opposite face fixed.
    offset = np.zeros(3)
    for axis, values in enumerate((xy[:, 0], xy[:, 1], body[:, 2])):
        for sign in (-1, 1):
            excess = sign * values - half[axis]
            support = excess[excess > .02]
            if len(support) < max(3, len(body) * .03):
                continue
            extension = min(.12, float(np.median(support))) * .65
            offset[axis] += sign * extension / 2
            size[axis] += extension
    if yaw == box["yaw"] and np.array_equal(size, box["size"]):
        return None
    centre[:2] += rotation @ offset[:2]
    centre[2] += offset[2]
    return dict(position=centre.tolist(), size=size.tolist(), yaw=float(yaw))
