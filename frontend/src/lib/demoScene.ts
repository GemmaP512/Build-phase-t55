import { normalizeResult, type WireResult } from '../api/lidarApi';
import frames from './scene0103.json';
import { readLocalCloud } from './localCloud';

export const demoSceneId = 'scene-0103';
export const demoFrames = frames;

export async function loadDemoFrame(index: number) {
  const frame = demoFrames[index];
  const filename = frame.name.replace('.pcd.bin', '.bin');
  const response = await fetch(`${import.meta.env.BASE_URL}${demoSceneId}/${filename}`);
  if (!response.ok) throw new Error(`Could not load ${frame.name} (HTTP ${response.status}).`);
  const blob = await response.blob();
  if (blob.size !== frame.pointCount * 16) throw new Error(`Incomplete frame: ${frame.name}`);
  const cloud = await readLocalCloud(new File([blob], filename));
  return { ...cloud, frame: index };
}

export const demoAnnotationRun = 'scene-0103-bevfusion-e1222505';
/** The whole pipeline that produced the demo boxes, not the detector alone. */
export const demoModelLabel = 'auto-annotate lidar3d --lidar-bevfusion (BEVFusion + PointPillars, tuned tracking, sparse keyframes)';
export const demoReplayNote = 'Replay: precomputed by auto-annotate lidar3d --lidar-bevfusion. No inference runs in the browser.';

export async function loadDemoAnnotations() {
  const response = await fetch(`${import.meta.env.BASE_URL}${demoSceneId}/annotations.json`);
  if (!response.ok) throw new Error('Could not load the saved scene annotations.');
  const data: WireResult = await response.json();
  if (data.version !== '0.1' || data.provenance !== 'real' || data.runId !== demoAnnotationRun ||
      data.frames.length !== demoFrames.length || data.frames.some((frame, i) =>
        frame.name !== demoFrames[i].name || frame.pointCount !== demoFrames[i].pointCount)) {
    throw new Error('The saved model output does not match this scene.');
  }
  return normalizeResult(data, demoSceneId);
}
