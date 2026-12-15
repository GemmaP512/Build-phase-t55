import { expect, it } from 'vitest';
import { applyModelOptions } from '../modelOptions';
import type { LidarInferenceResult } from '../../types/lidar';

it('keeps the threshold boundary and manual edits and restores the original predictions', () => {
  const keyframes = [.44, .45, null, .1].map((confidence, frame) => ({
    frame, outside: false, cuboid: { frame, confidence, yaw: 0, source: frame === 3 ? 'manual' : 'auto', fit: { yaw: 1 } }
  }));
  const result = { tracks: [{ label: 'Car', dense: true, keyframes }] } as LidarInferenceResult;
  const options = { filtering: true, threshold: .45, smartFit: true };
  const filtered = applyModelOptions(result, options);
  expect(filtered.removed).toBe(2);
  expect(filtered.adjusted).toBe(1);
  expect(filtered.output.tracks[0].keyframes.map(k => [k.frame, k.cuboid.yaw])).toEqual([[1,1],[3,0]]);
  const restored = applyModelOptions(result, { ...options, filtering: false, smartFit: false });
  expect(restored.output.tracks[0].keyframes.map(k => k.cuboid.yaw)).toEqual([0,0,0,0]);
});

it('uses inclusive XY radii, preserves manual cuboids and restores all distances', () => {
  const keyframes = [30, 30.01, 40, 50, 51, 60].map((x, frame) => ({
    frame, outside: false, cuboid: { frame, position: [x, 0, 10], source: frame === 5 ? 'manual' : 'auto' }
  }));
  const result = { tracks: [{ label: 'Car', dense: true, keyframes }] } as LidarInferenceResult;
  const options = { filtering: false, threshold: .45, smartFit: false };
  const frames = (range?: 30 | 40 | 50) => applyModelOptions(result, { ...options, range })
    .output.tracks[0].keyframes.map(k => k.frame);
  expect(frames(30)).toEqual([0, 5]);
  expect(frames(40)).toEqual([0, 1, 2, 5]);
  expect(frames(50)).toEqual([0, 1, 2, 3, 5]);
  expect(frames()).toHaveLength(6);
});
