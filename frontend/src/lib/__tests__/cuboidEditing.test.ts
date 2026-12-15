import { expect, it } from 'vitest';
import { drawFootprint, resizeCuboid } from '../cuboidEditing';
import type { Cuboid3D } from '../../types/lidar';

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
