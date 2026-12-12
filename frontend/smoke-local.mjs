// Run against a dedicated synthetic server only. Starts a new mock job.
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const vite = await createServer({ server: { open: false } });
const origin = 'http://127.0.0.1:5173';
const request = globalThis.fetch;
try {
  await vite.listen();
  globalThis.fetch = (path, init) => request(new URL(path, origin), {
    ...init, headers: { Origin: origin, ...init?.headers },
  });
  const { useStudioStore: store } = await vite.ssrLoadModule('/src/store/studioStore.ts');
  const { resolveFrameCuboids } = await vite.ssrLoadModule('/src/lib/lidarGeometry.ts');
  const state = store.getState;
  const datasets = await (await fetch('/api/datasets')).json();
  assert.equal(datasets.provenance, 'mock');
  assert.equal(datasets.datasets[0].id, 'mock-pointcloud');
  const blocked = await fetch('/api/tasks', { headers: { Origin: 'https://example.org' } });
  assert.equal(blocked.status, 404);
  await state().setApiMode('real');
  assert.equal(state().errorBanner, null);
  await state().triggerDryRun();
  assert.equal(state().errorBanner, null);
  const { activeRunId, result } = state();
  assert.equal(result.provenance, 'mock');
  assert.equal(result.frames.length, 4);
  for (const frame of result.frames) {
    await state().setFrameIndex(frame.index);
    assert.equal(state().errorBanner, null);
    assert.equal(state().pointCloud.provenance, 'mock');
    assert.equal(state().pointCloud.count, frame.pointCount);
    const { cuboids } = resolveFrameCuboids(result.tracks, frame.index);
    assert.equal(cuboids.length, frame.index === 3 ? 0 : 1);
    if (cuboids.length) assert.equal(cuboids[0].trackId, result.tracks[0].id);
  }
  await state().setApiMode('mock');
  await state().setApiMode('real');
  assert.equal(state().result.runId, activeRunId);
  console.log('PASS: Vite proxy, mock run, 4 XYZI frames, outside marker and resume');
} finally {
  globalThis.fetch = request;
  await vite.close();
}
