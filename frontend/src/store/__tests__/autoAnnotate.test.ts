import { afterEach, expect, it, vi } from 'vitest';
import { demoAnnotationRun, demoFrames, demoSceneId } from '../../lib/demoScene';
import { useStudioStore } from '../studioStore';

const state = useStudioStore.getState;
afterEach(() => vi.unstubAllGlobals());

it('applies precomputed tracks once and keeps manual cuboids', async () => {
  await state().setApiMode('mock');
  const seed = state().result!;
  useStudioStore.setState({
    activeRunId: demoSceneId, runProgress: null,
    result: { ...seed, datasetId: demoSceneId, frames: demoFrames, tracks: [], totals: {}, provenance: 'real' },
  });
  state().drawBox('Bus', { position: [1, 2, 3], size: [4, 2, 1], yaw: 0 });
  const manual = state().result!.tracks[0];
  const response = { runId: demoAnnotationRun, task: 'lidar3d', frames: demoFrames, provenance: 'real',
    version: '0.1', tracks: [{ ...manual, id: 'from-model', keyframes: [{ frame: 0, outside: false, geom: manual.keyframes[0].cuboid }] }] };
  const fetch = vi.fn().mockResolvedValue(Response.json(response));
  vi.stubGlobal('fetch', fetch);
  await state().autoAnnotate();
  await state().autoAnnotate();
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(state().result!.runId).toBe('scene-0103-bevfusion-e1222505');
  expect(state().result!.tracks[0]).toEqual(manual);
  expect(state().result!.tracks[1].keyframes[0].cuboid.source).toBe('auto');
  expect(state().result!.totals.Bus).toBe(2);
});
