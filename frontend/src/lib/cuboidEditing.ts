import type { Cuboid3D } from '../types/lidar';
import type { OrthoViewKind, Vec3 } from './lidarGeometry';

export type Footprint = Pick<Cuboid3D, 'position' | 'size' | 'yaw'>;

export function drawFootprint(start: Vec3, end: Vec3, height: number): Footprint {
  const dx = Math.abs(end[0] - start[0]);
  const dy = Math.abs(end[1] - start[1]);
  return {
    position: [(start[0] + end[0]) / 2, (start[1] + end[1]) / 2, start[2] + height / 2],
    size: [Math.max(dx, dy), Math.min(dx, dy), height],
    yaw: dy > dx ? Math.PI / 2 : 0,
  };
}

// Handles use screen signs. The opposite face stays fixed in LiDAR space.
export function resizeCuboid(box: Cuboid3D, view: OrthoViewKind, u: number, v: number,
  deltaRight: number, deltaDown: number): Cuboid3D {
  const size: Vec3 = [...box.size];
  const shift: Vec3 = [0, 0, 0];
  function resize(axis: number, sign: number, delta: number, direction: number) {
    if (!sign) return;
    size[axis] = Math.max(0.05, box.size[axis] + sign * delta);
    shift[axis] = direction * sign * (size[axis] - box.size[axis]) / 2;
  }
  if (view === 'side') resize(0, u, deltaRight, 1);
  else resize(1, u, deltaRight, -1);
  resize(view === 'top' ? 0 : 2, v, deltaDown, -1);
  const [x, y, z] = box.position;
  const c = Math.cos(box.yaw), s = Math.sin(box.yaw);
  return { ...box, size, position: [
    x + c * shift[0] - s * shift[1], y + s * shift[0] + c * shift[1], z + shift[2],
  ] };
}
