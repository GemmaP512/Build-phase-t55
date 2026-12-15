import type { Cuboid3D, CuboidTrackKeyframe } from '../types/lidar';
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

/** A box CVAT interpolates: a model box between keyframes that the user has not edited. */
export function isInterpolated(key: CuboidTrackKeyframe): boolean {
  return !key.outside && !key.cuboid.outside && key.cuboid.source === 'auto' && key.cuboid.sourceKeyframe === false;
}

/** CVAT interpolation: centre and size linear, yaw the short way round. */
export function interpolateFootprint(a: Footprint, b: Footprint, t: number): Footprint {
  const lerp = (i: number, from: Vec3, to: Vec3) => from[i] + t * (to[i] - from[i]);
  const turn = Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw));
  const yaw = a.yaw + t * turn;
  return {
    position: [lerp(0, a.position, b.position), lerp(1, a.position, b.position), lerp(2, a.position, b.position)],
    size: [lerp(0, a.size, b.size), lerp(1, a.size, b.size), lerp(2, a.size, b.size)],
    yaw: Math.atan2(Math.sin(yaw), Math.cos(yaw)),
  };
}

/**
 * Re-interpolates the boxes between the keyframe at `frame` and its neighbouring keyframes,
 * as CVAT does after a keyframe moves. An edited box is a keyframe; so is any box that is not
 * `isInterpolated`. A run with no keyframe on its far side (the track ends, an outside marker,
 * or the next keyframe lies beyond the loaded frames) is left as it is.
 */
export function reinterpolateAround(keyframes: CuboidTrackKeyframe[], frame: number): CuboidTrackKeyframe[] {
  const out = [...keyframes].sort((a, b) => a.frame - b.frame);
  const i = out.findIndex(k => k.frame === frame);
  if (i < 0 || out[i].outside || out[i].cuboid.outside || isInterpolated(out[i])) return keyframes;
  let changed = false;
  for (const step of [-1, 1]) {
    let j = i + step;
    while (j >= 0 && j < out.length && isInterpolated(out[j])) j += step;
    if (j < 0 || j >= out.length || out[j].outside || out[j].cuboid.outside || Math.abs(j - i) < 2) continue;
    const [lo, hi] = step < 0 ? [out[j], out[i]] : [out[i], out[j]];
    for (let m = Math.min(i, j) + 1; m < Math.max(i, j); m++) {
      const t = (out[m].frame - lo.frame) / (hi.frame - lo.frame);
      const cuboid: Cuboid3D = { ...out[m].cuboid, ...interpolateFootprint(lo.cuboid, hi.cuboid, t) };
      delete cuboid.fit; // a point fit belongs to the old geometry
      out[m] = { ...out[m], cuboid };
      changed = true;
    }
  }
  return changed ? out : keyframes;
}
