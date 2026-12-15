import { expect, it } from 'vitest';
import { applyModelOptions, classGroup, DEFAULT_MODEL_OPTIONS, floorFor, rangeFor, trackConfidence } from '../modelOptions';
import type { LidarInferenceResult } from '../../types/lidar';

const off = { ...DEFAULT_MODEL_OPTIONS, filtering: false };

function track(label: string, trackScore: number | undefined, frames: (number | null)[]) {
  return { id: label + trackScore, label, dense: true, keyframes: frames.map((confidence, frame) => ({
    frame, outside: false, cuboid: { frame, label, confidence, trackConfidence: trackScore, sourceKeyframe: confidence !== null,
      position: [1, 0, 0], yaw: 0, source: 'auto' },
  })) };
}

it('keeps or drops whole tracks on their best score against the per-group floors', () => {
  const result = { tracks: [
    track('Car', 0.55, [0.2, null, 0.55]),
    track('Car', 0.5499, [0.5499]),
    track('Pedestrian', 0.45, [null, 0.45]),
    track('Barrier', 0.40, [0.40]),
    track('Two_wheels', 0.44, [0.44]),
  ] } as unknown as LidarInferenceResult;
  const filtered = applyModelOptions(result, DEFAULT_MODEL_OPTIONS);
  expect(filtered.output.tracks.map(t => t.label)).toEqual(['Car', 'Pedestrian', 'Barrier']);
  // The kept car keeps its low-score and no-detection boxes: no holes.
  expect(filtered.output.tracks[0].keyframes.map(k => k.frame)).toEqual([0, 1, 2]);
  expect(filtered.droppedTracks).toBe(2);
  expect(filtered.removed).toBe(2);
  expect(filtered.output.totals).toEqual({ Car: 1, Pedestrian: 1, Barrier: 1 });
  const shifted = applyModelOptions(result, { ...DEFAULT_MODEL_OPTIONS, floorShift: -0.01 });
  expect(shifted.output.tracks).toHaveLength(5);
  expect(applyModelOptions(result, off).output.tracks).toHaveLength(5);
});

it('never drops a track without a score and keeps manual boxes of a dropped track', () => {
  const unscored = track('Car', undefined, [null, null]);
  const low = track('Car', 0.1, [0.1, 0.1]);
  low.keyframes[1].cuboid.source = 'manual';
  const result = { tracks: [unscored, low] } as unknown as LidarInferenceResult;
  const filtered = applyModelOptions(result, DEFAULT_MODEL_OPTIONS);
  expect(filtered.output.tracks[0].keyframes).toHaveLength(2);
  expect(filtered.output.tracks[1].keyframes.map(k => k.cuboid.source)).toEqual(['manual']);
});

it('falls back to the best frame score when the track score is missing', () => {
  const scored = track('Pedestrian', undefined, [0.3, null, 0.6]) as unknown as LidarInferenceResult['tracks'][number];
  expect(trackConfidence(scored)).toBe(0.6);
  expect(floorFor('Truck', 0.1)).toBe(0.65);
  expect(floorFor('Traffic_cone')).toBeUndefined();
});

it('hides interpolated boxes by sourceKeyframe and restores the original predictions', () => {
  const keyframes = [true, false, false, true].map((sourceKeyframe, frame) => ({
    frame, outside: false, cuboid: { frame, label: 'Car', confidence: frame === 1 ? 0.7 : null, trackConfidence: 0.9,
      sourceKeyframe, position: [1, 0, 0], yaw: 0, source: 'auto', fit: { yaw: 1 } },
  }));
  const result = { tracks: [{ label: 'Car', dense: true, keyframes }] } as unknown as LidarInferenceResult;
  const hidden = applyModelOptions(result, { ...DEFAULT_MODEL_OPTIONS, hideInterpolated: true, pointFit: true });
  expect(hidden.hidden).toBe(2);
  expect(hidden.adjusted).toBe(2);
  expect(hidden.output.tracks[0].keyframes.map(k => [k.frame, k.cuboid.yaw])).toEqual([[0, 1], [3, 1]]);
  expect(hidden.output.tracks[0].dense).toBe(false);
  const restored = applyModelOptions(result, DEFAULT_MODEL_OPTIONS);
  expect(restored.output.tracks[0].keyframes.map(k => k.cuboid.yaw)).toEqual([0, 0, 0, 0]);
  expect(restored.output.tracks[0].keyframes.every(k => !('fit' in k.cuboid))).toBe(true);
});

it('uses inclusive per-group ranges, preserves manual cuboids and restores all distances', () => {
  const boxes = (label: string) => [30, 30.01, 40, 40.01, 50, 50.01].map((x, frame) => ({
    frame, outside: false, cuboid: { frame, label, position: [x, 0, 10], source: 'auto' },
  }));
  const manual = boxes('Barrier');
  manual[5].cuboid.source = 'manual';
  const result = { tracks: [
    { label: 'Car', dense: true, keyframes: boxes('Car') },
    { label: 'Pedestrian', dense: true, keyframes: boxes('Pedestrian') },
    { label: 'Two_wheels', dense: true, keyframes: boxes('Two_wheels') },
    { label: 'Barrier', dense: true, keyframes: manual },
  ] } as unknown as LidarInferenceResult;
  const frames = (classRanges: boolean) => applyModelOptions(result, { ...off, classRanges })
    .output.tracks.map(t => t.keyframes.map(k => k.frame));
  expect(frames(true)).toEqual([[0, 1, 2, 3, 4], [0, 1, 2], [0, 1, 2], [0, 5]]);
  expect(frames(false).every(f => f.length === 6)).toBe(true);
});

it('maps tool and nuScenes class names onto the tool groups', () => {
  expect(['Car', 'Construction_vehicle', 'vehicle.bus.rigid', 'vehicle.truck'].map(classGroup)).toEqual(Array(4).fill('vehicle'));
  expect(['vehicle.motorcycle', 'vehicle.bicycle', 'Two_wheels'].map(classGroup)).toEqual(Array(3).fill('two_wheels'));
  expect(classGroup('human.pedestrian.child')).toBe('pedestrian');
  expect(classGroup('movable_object.barrier')).toBe('barrier');
  expect(rangeFor('movable_object.trafficcone')).toBe(50);
});
