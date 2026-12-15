import { expect, it } from 'vitest';
import { drawFootprint, interpolateFootprint, reinterpolateAround, resizeCuboid } from '../cuboidEditing';
import type { Cuboid3D, CuboidTrackKeyframe } from '../../types/lidar';

const box: Cuboid3D = {
  id: 'a', trackId: 'track', frame: 1, kind: 'cuboid3d', label: 'Car', source: 'auto', space: 'lidar',
  ...drawFootprint([2, 4, 0], [0, 0, 0], 2),
};

it('places the footprint on the ground and aligns length with the longer edge', () => {
  expect(box.position).toEqual([1, 2, 1]);
  expect(box.size).toEqual([4, 2, 2]);
  expect(box.yaw).toBeCloseTo(Math.PI / 2);
});

it('anchors the opposite corner when dragging a rotated top view', () => {
  const updated = resizeCuboid(box, 'top', 1, -1, 2, -1);
  expect(updated.size).toEqual([5, 4, 2]);
  expect(updated.position[0]).toBeCloseTo(2);
  expect(updated.position[1]).toBeCloseTo(2.5);
});

it('moves the bottom in front view and clamps a side face before it crosses its opposite', () => {
  const front = resizeCuboid(box, 'front', 0, 1, 0, 1);
  expect(front.size).toEqual([4, 2, 3]);
  expect(front.position[2]).toBeCloseTo(0.5);
  const side = resizeCuboid(box, 'side', -1, 0, 10, 0);
  expect(side.size[0]).toBeCloseTo(0.05);
  expect(side.position[1] + side.size[0] / 2).toBeCloseTo(4);
});

function key(frame: number, sourceKeyframe: boolean, x: number, yaw = 0): CuboidTrackKeyframe {
  return { frame, outside: false, cuboid: { ...box, id: 'k' + frame, frame, source: 'auto', sourceKeyframe,
    position: [x, 0, 1], size: [4, 2, 2], yaw, confidence: 0.7, trackConfidence: 0.8, fit: { position: [9, 9, 9], size: [1, 1, 1], yaw: 3 } } };
}

it('interpolates centre and size linearly and yaw the short way round, as CVAT does', () => {
  const a = { position: [0, 0, 0] as [number, number, number], size: [4, 2, 2] as [number, number, number], yaw: 3 };
  const b = { position: [10, -4, 2] as [number, number, number], size: [6, 2, 1] as [number, number, number], yaw: -3 };
  const mid = interpolateFootprint(a, b, 0.5);
  expect(mid.position).toEqual([5, -2, 1]);
  expect(mid.size).toEqual([5, 2, 1.5]);
  // 3 to -3 rad crosses pi (0.28 rad turn), not zero (6 rad turn).
  expect(Math.abs(mid.yaw)).toBeCloseTo(Math.PI);
  expect(interpolateFootprint(a, b, 0.25).yaw).toBeCloseTo(3 + (2 * Math.PI - 6) / 4);
});

it('re-interpolates the boxes between an edited keyframe and its neighbouring keyframes', () => {
  const track = [key(0, true, 0), key(1, false, 1), key(2, false, 2), key(3, true, 3), key(4, false, 4), key(5, true, 6)];
  const edited = track.map(k => k.frame === 3
    ? { ...k, cuboid: { ...k.cuboid, position: [6, 3, 1] as [number, number, number], source: 'manual' as const, sourceKeyframe: undefined } } : k);
  const out = reinterpolateAround(edited, 3);
  expect(out.map(k => Number(k.cuboid.position[0].toFixed(9)))).toEqual([0, 2, 4, 6, 6, 6]);
  expect(out[1].cuboid.position[1]).toBeCloseTo(1);
  expect(out[4].cuboid.position[1]).toBeCloseTo(1.5);
  // Interpolated boxes stay model boxes with their scores, and drop the stale point fit.
  expect(out[1].cuboid).toMatchObject({ source: 'auto', sourceKeyframe: false, confidence: 0.7, trackConfidence: 0.8 });
  expect(out[1].cuboid.fit).toBeUndefined();
  // Keyframes on either side do not move.
  expect(out[0]).toBe(edited[0]);
  expect(out[5]).toBe(edited[5]);
});

it('leaves a run without a keyframe on its far side, outside markers and interpolated targets alone', () => {
  const tail = [key(0, true, 0), key(1, false, 1), key(2, false, 2)];
  expect(reinterpolateAround(tail, 0)).toBe(tail);
  const ended = [key(0, true, 0), key(1, false, 1), { ...key(2, true, 2), outside: true }];
  expect(reinterpolateAround(ended, 0)).toBe(ended);
  const dense = [key(0, true, 0), key(1, false, 1), key(2, true, 5)];
  expect(reinterpolateAround(dense, 1)).toBe(dense);
  const manual = dense.map(k => ({ ...k, cuboid: { ...k.cuboid, source: 'manual' as const, sourceKeyframe: undefined } }));
  expect(reinterpolateAround(manual, 0)).toBe(manual);
});
