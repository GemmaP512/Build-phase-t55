import type { LidarInferenceResult } from '../types/lidar';

export interface ModelOptions {
  range?: 30 | 40 | 50;
  filtering: boolean;
  threshold: number;
  smartFit: boolean;
}

export function applyModelOptions(result: LidarInferenceResult, options: ModelOptions) {
  const totals: Record<string, number> = {};
  let removed = 0;
  let adjusted = 0;
  const tracks = result.tracks.flatMap(track => {
    const keyframes = track.keyframes.flatMap(key => {
      const { cuboid } = key;
      if (key.outside || cuboid.outside || cuboid.source === 'manual') return [key];
      if (options.range && Math.hypot(cuboid.position[0], cuboid.position[1]) > options.range) {
        removed++;
        return [];
      }
      if (options.filtering && cuboid.confidence !== undefined &&
          (cuboid.confidence === null || cuboid.confidence < options.threshold)) {
        removed++;
        return [];
      }
      const { fit, ...original } = cuboid;
      if (options.smartFit && fit) {
        adjusted++;
        return [{ ...key, cuboid: { ...original, ...fit } }];
      }
      return [{ ...key, cuboid: original }];
    });
    if (!keyframes.some(k => !k.outside && !k.cuboid.outside)) return [];
    totals[track.label] = (totals[track.label] ?? 0) + 1;
    return [{ ...track, keyframes, dense: track.dense && keyframes.length === track.keyframes.length }];
  });
  return { output: { ...result, tracks, totals }, removed, adjusted };
}
