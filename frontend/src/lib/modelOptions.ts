import type { LidarInferenceResult, LidarTrack } from '../types/lidar';

export type ClassGroup = 'vehicle' | 'pedestrian' | 'two_wheels' | 'barrier';

// The tool's per-group floors on a track's best score, and its detection ranges in metres.
export const TOOL_FLOORS: Record<ClassGroup, number> = { vehicle: 0.55, pedestrian: 0.45, two_wheels: 0.45, barrier: 0.40 };
export const TOOL_RANGES: Record<ClassGroup, number> = { vehicle: 50, pedestrian: 40, two_wheels: 40, barrier: 30 };
/** Classes outside the tool's groups (for example traffic cones in the ground truth) use the widest range. */
export const FALLBACK_RANGE = 50;

export interface ModelOptions {
  /** Drop boxes beyond their class group's range (vehicle 50 m, pedestrian and two_wheels 40 m, barrier 30 m) */
  classRanges: boolean;
  /** Keep or drop whole tracks on their best score against the per-group floors */
  filtering: boolean;
  /** Moves every floor by the same amount; 0 is the tool's floors */
  floorShift: number;
  /** Hide boxes that CVAT interpolates between keyframes (`sourceKeyframe === false`) */
  hideInterpolated: boolean;
  /** Experimental per-frame point fit */
  pointFit: boolean;
}

export const DEFAULT_MODEL_OPTIONS: ModelOptions = {
  classRanges: false, filtering: true, floorShift: 0, hideInterpolated: false, pointFit: false,
};

/** Accepts the tool's class names and nuScenes category names. */
export function classGroup(label: string): ClassGroup | undefined {
  const name = label.toLowerCase();
  if (name === 'two_wheels' || name === 'vehicle.motorcycle' || name === 'vehicle.bicycle') return 'two_wheels';
  if (['car', 'truck', 'bus', 'trailer', 'construction_vehicle'].includes(name) ||
      /^vehicle\.(car|truck|bus|trailer|construction)(\.|$)/.test(name)) return 'vehicle';
  if (name === 'pedestrian' || name.startsWith('human.pedestrian')) return 'pedestrian';
  if (name === 'barrier' || name === 'movable_object.barrier') return 'barrier';
  return undefined;
}

export function floorFor(label: string, shift = 0): number | undefined {
  const group = classGroup(label);
  if (!group) return undefined;
  return Math.min(1, Math.max(0, Math.round((TOOL_FLOORS[group] + shift) * 100) / 100));
}

export function rangeFor(label: string): number {
  const group = classGroup(label);
  return group ? TOOL_RANGES[group] : FALLBACK_RANGE;
}

/** Inclusive horizontal distance check against the class group's range. */
export function inClassRange(label: string, x: number, y: number): boolean {
  return Math.hypot(x, y) <= rangeFor(label);
}

/** Best score of the model's boxes in a track. Manual edits carry no score. */
export function trackConfidence(track: LidarTrack): number | undefined {
  let best: number | undefined;
  let bestFrame: number | undefined;
  for (const { cuboid } of track.keyframes) {
    if (cuboid.source === 'manual') continue;
    if (typeof cuboid.trackConfidence === 'number') best = Math.max(best ?? -Infinity, cuboid.trackConfidence);
    if (typeof cuboid.confidence === 'number') bestFrame = Math.max(bestFrame ?? -Infinity, cuboid.confidence);
  }
  return best ?? bestFrame;
}

export function applyModelOptions(result: LidarInferenceResult, options: ModelOptions) {
  const totals: Record<string, number> = {};
  let removed = 0;
  let droppedTracks = 0;
  let hidden = 0;
  let adjusted = 0;
  const tracks = result.tracks.flatMap(track => {
    const floor = options.filtering ? floorFor(track.label, options.floorShift) : undefined;
    const best = trackConfidence(track);
    // A track without any score is never dropped.
    const drop = floor !== undefined && best !== undefined && best < floor;
    if (drop) droppedTracks++;
    const keyframes = track.keyframes.flatMap(key => {
      const { cuboid } = key;
      if (key.outside || cuboid.outside || cuboid.source === 'manual') return [key];
      if (drop || (options.classRanges && !inClassRange(cuboid.label ?? track.label, cuboid.position[0], cuboid.position[1]))) {
        removed++;
        return [];
      }
      if (options.hideInterpolated && cuboid.sourceKeyframe === false) {
        hidden++;
        return [];
      }
      const { fit, ...original } = cuboid;
      if (options.pointFit && fit) {
        adjusted++;
        return [{ ...key, cuboid: { ...original, ...fit } }];
      }
      return [{ ...key, cuboid: original }];
    });
    if (!keyframes.some(k => !k.outside && !k.cuboid.outside)) return [];
    totals[track.label] = (totals[track.label] ?? 0) + 1;
    return [{ ...track, keyframes, dense: track.dense && keyframes.length === track.keyframes.length }];
  });
  return { output: { ...result, tracks, totals }, removed, droppedTracks, hidden, adjusted };
}
