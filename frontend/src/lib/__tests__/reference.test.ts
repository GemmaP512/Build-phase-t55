import { expect, it } from 'vitest';
import { cameraPath } from '../reference';
import { cuboidCornersLidar } from '../lidarGeometry';

const projection = [[100, 0, 50, 0], [0, 100, 50, 0], [0, 0, 1, 0]];
const project = (z: number) => cameraPath(cuboidCornersLidar({
  position: [0, 0, z], size: [2, 2, 2], yaw: 0,
}), projection);

it('projects the twelve edges and discards boxes behind the camera', () => {
  expect(project(3).match(/M/g)).toHaveLength(12);
  expect(project(3)).toContain('100.0,100.0');
  expect(project(-3)).toBe('');
  expect(project(1)).not.toMatch(/NaN|Infinity/);
});
