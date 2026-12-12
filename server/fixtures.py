"""Deterministic, offline mock media and CVAT-shaped fixtures."""
import math
import struct
COUNT = 4
YAW = math.pi / 4


def center(i):
    return [i, 5, 1]


def cloud(i):
    points = [(x/2, y/2, 0, 0.1) for x in range(-20, 21) for y in range(25)]
    c, s = math.cos(YAW), math.sin(YAW)
    if i < COUNT - 1:
        for a in range(-10, 11):
            for b in range(-5, 6):
                for z in range(11):
                    if abs(a) == 10 or abs(b) == 5 or z == 10:
                        points.append((i+(c*a-s*b)/5, 5+(s*a+c*b)/5, z/5, 1))
    return b"".join(struct.pack("<4f", *p) for p in points)
