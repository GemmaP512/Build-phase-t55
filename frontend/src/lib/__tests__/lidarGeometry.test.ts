import { describe, expect, it } from 'vitest';
import {
  cornersFromRenderTransform,
  countPointsInsideCuboid,
  cuboidCornersLidar,
  cuboidToRenderTransform,
  lidarPointToRender,
  projectOrthoSlab,
  renderPointToLidar,
  resolveFrameCuboids,
} from '../lidarGeometry';
import type { Cuboid3D, LidarTrack } from '../../types/lidar';

describe('lidarGeometry coordinate conventions', () => {
  it('maps nuScenes LIDAR_TOP (+X right, +Y forward, +Z up) to right-handed Three.js Y-up', () => {
    // +X_L (right) -> +X_R
    expect(lidarPointToRender([1, 0, 0])).toEqual([1, 0, 0]);
    // +Y_L (forward) -> -Z_R
    expect(lidarPointToRender([0, 1, 0])).toEqual([0, 0, -1]);
    // +Z_L (up) -> +Y_R
    expect(lidarPointToRender([0, 0, 1])).toEqual([0, 1, 0]);

    // Round-trip inverse check
    const sample: [number, number, number] = [12.4, 28.7, -0.85];
    expect(renderPointToLidar(lidarPointToRender(sample))).toEqual(sample);
  });

  it('matches all 8 corners of a +45 deg rotated cuboid between LiDAR formula and Three.js transform', () => {
    // Mirrors CVAT task 18/19 verification experiment in cvatkit.py L1026-1037:
    // scale = [4.5, 1.8, 1.5] full extent, position = box centre, yaw = +45 deg (+pi/4) CCW about +Z.
    const cuboid: Pick<Cuboid3D, 'position' | 'size' | 'yaw'> = {
      position: [6.0, 14.0, -0.75],
      size: [4.5, 1.8, 1.5],
      yaw: Math.PI / 4,
    };

    const directRenderCorners = cuboidCornersLidar(cuboid).map(lidarPointToRender);
    const meshTransform = cuboidToRenderTransform(cuboid);
    const meshCorners = cornersFromRenderTransform(meshTransform);

    expect(meshTransform.scale).toEqual([4.5, 1.5, 1.8]);
    expect(meshTransform.position).toEqual([6.0, -0.75, -14.0]);
    expect(meshTransform.rotationY).toBeCloseTo(Math.PI / 4, 10);

    expect(meshCorners).toHaveLength(8);
    for (let i = 0; i < 8; i += 1) {
      expect(meshCorners[i][0]).toBeCloseTo(directRenderCorners[i][0], 10);
      expect(meshCorners[i][1]).toBeCloseTo(directRenderCorners[i][1], 10);
      expect(meshCorners[i][2]).toBeCloseTo(directRenderCorners[i][2], 10);
    }

    // Verify full extents (not half extents): distance between FL and RL corners equals 4.5 m
    const fl = directRenderCorners[0];
    const rl = directRenderCorners[1];
    const rr = directRenderCorners[2];
    const topFl = directRenderCorners[4];

    const lengthMeasured = Math.hypot(fl[0] - rl[0], fl[1] - rl[1], fl[2] - rl[2]);
    const widthMeasured = Math.hypot(rl[0] - rr[0], rl[1] - rr[1], rl[2] - rr[2]);
    const heightMeasured = Math.hypot(topFl[0] - fl[0], topFl[1] - fl[1], topFl[2] - fl[2]);

    expect(lengthMeasured).toBeCloseTo(4.5, 10);
    expect(widthMeasured).toBeCloseTo(1.8, 10);
    expect(heightMeasured).toBeCloseTo(1.5, 10);
  });

  it('encloses a +45 deg oriented synthetic point cluster accurately and projects Top/Side/Front', () => {
    const yaw = Math.PI / 4;
    const cuboid: Pick<Cuboid3D, 'position' | 'size' | 'yaw'> = {
      position: [4.0, 12.0, 0.2],
      size: [4.5, 1.8, 1.5],
      yaw,
    };

    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    // 3 points inside the rotated box + 2 points outside (as if yaw had been wrongly negated to -45 deg)
    const localSamples: [number, number, number, boolean][] = [
      [0, 0, 0, true],
      [2.1, 0.8, 0.65, true], // near front-left-top corner inside full extent
      [-2.1, -0.8, -0.65, true], // near rear-right-bottom corner inside full extent
      [2.4, 0, 0, false], // beyond +L/2 (2.25)
      [0, 1.05, 0, false], // beyond +W/2 (0.90)
    ];

    const buf = new Float32Array(localSamples.length * 4);
    localSamples.forEach(([lx, ly, lz], idx) => {
      buf[idx * 4] = cuboid.position[0] + c * lx - s * ly;
      buf[idx * 4 + 1] = cuboid.position[1] + s * lx + c * ly;
      buf[idx * 4 + 2] = cuboid.position[2] + lz;
      buf[idx * 4 + 3] = 0.8;
    });

    expect(countPointsInsideCuboid(buf, cuboid)).toBe(3);

    const target = {
      centreLidar: cuboid.position,
      sizeLidar: cuboid.size,
      yawLidar: cuboid.yaw,
      isObject: true,
    };

    const top = projectOrthoSlab(buf, target, 'top');
    const side = projectOrthoSlab(buf, target, 'side');
    const front = projectOrthoSlab(buf, target, 'front');

    expect(top.boxSpanU).toBeCloseTo(1.8, 8);
    expect(top.boxSpanV).toBeCloseTo(4.5, 8);
    expect(top.points.filter((p) => p.insideBox)).toHaveLength(3);

    expect(side.boxSpanU).toBeCloseTo(4.5, 8);
    expect(side.boxSpanV).toBeCloseTo(1.5, 8);

    expect(front.boxSpanU).toBeCloseTo(1.8, 8);
    expect(front.boxSpanV).toBeCloseTo(1.5, 8);
  });

  it('hides outside=true track terminators and flags unexpanded sparse gaps without inventing interpolation', () => {
    const makeCuboid = (id: string, trackId: string, frame: number, outside = false): Cuboid3D => ({
      id,
      trackId,
      label: 'Car',
      frame,
      space: 'lidar',
      kind: 'cuboid3d',
      position: [0, 10 + frame, 0],
      size: [4.4, 1.8, 1.5],
      yaw: Math.PI / 2,
      outside,
      source: 'auto',
    });

    const denseTrack: LidarTrack = {
      id: 'trk-1',
      label: 'Car',
      kind: 'cuboid3d',
      source: 'auto',
      dense: true,
      keyframes: [
        { frame: 0, outside: false, cuboid: makeCuboid('c0', 'trk-1', 0) },
        { frame: 1, outside: false, cuboid: makeCuboid('c1', 'trk-1', 1) },
        { frame: 2, outside: true, cuboid: makeCuboid('c2', 'trk-1', 2, true) },
      ],
    };

    const sparseTrack: LidarTrack = {
      id: 'trk-sparse',
      label: 'Truck',
      kind: 'cuboid3d',
      source: 'auto',
      dense: false,
      keyframes: [
        { frame: 0, outside: false, cuboid: makeCuboid('s0', 'trk-sparse', 0) },
        { frame: 2, outside: false, cuboid: makeCuboid('s2', 'trk-sparse', 2) },
      ],
    };

    const f0 = resolveFrameCuboids([denseTrack, sparseTrack], 0);
    expect(f0.cuboids.map((c) => c.trackId)).toEqual(['trk-1', 'trk-sparse']);
    expect(f0.sparseGapTrackIds).toEqual([]);

    const f1 = resolveFrameCuboids([denseTrack, sparseTrack], 1);
    expect(f1.cuboids.map((c) => c.trackId)).toEqual(['trk-1']);
    expect(f1.sparseGapTrackIds).toEqual(['trk-sparse']);

    const f2 = resolveFrameCuboids([denseTrack, sparseTrack], 2);
    // trk-1 exited via outside=true on frame 2; only trk-sparse is visible
    expect(f2.cuboids.map((c) => c.trackId)).toEqual(['trk-sparse']);
  });
});
