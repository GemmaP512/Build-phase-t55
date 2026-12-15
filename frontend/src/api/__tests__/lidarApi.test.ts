import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  decodeBinaryPointCloud,
  httpLidarApi,
  LidarApiError,
  localApiAvailable,
  mockLidarApi,
  NO_BACKEND_MESSAGE,
} from '../lidarApi';

afterEach(() => vi.unstubAllGlobals());

describe('lidarApi binary decoder & mock adapter', () => {
  it('decodes little-endian f32-xyzi-le binary buffers and filters non-finite points', () => {
    const buf = new ArrayBuffer(3 * 16);
    const view = new DataView(buf);

    // Point 0: valid
    view.setFloat32(0, 4.5, true);
    view.setFloat32(4, 12.0, true);
    view.setFloat32(8, -0.75, true);
    view.setFloat32(12, 0.85, true);

    // Point 1: NaN y -> filtered out like lidar3d.read_pcd
    view.setFloat32(16, 1.0, true);
    view.setFloat32(20, Number.NaN, true);
    view.setFloat32(24, 0.0, true);
    view.setFloat32(28, 0.5, true);

    // Point 2: valid
    view.setFloat32(32, -2.0, true);
    view.setFloat32(36, 6.0, true);
    view.setFloat32(40, 1.25, true);
    view.setFloat32(44, 0.4, true);

    const decoded = decodeBinaryPointCloud(buf, 3, 'real');
    expect(decoded.count).toBe(2);
    expect(decoded.frame).toBe(3);
    expect(decoded.provenance).toBe('real');
    expect(decoded.bounds.min).toEqual([-2.0, 6.0, -0.75]);
    expect(decoded.bounds.max).toEqual([4.5, 12.0, 1.25]);
  });

  it('rejects malformed binary buffers whose byte length is not a multiple of 16', () => {
    const bad = new ArrayBuffer(18);
    expect(() => decodeBinaryPointCloud(bad, 0, 'real')).toThrow(LidarApiError);
  });

  it('executes mock dry-run with explicit mock provenance, indeterminate progress, and camera calibration null', async () => {
    const datasets = await mockLidarApi.listDatasets();
    expect(datasets.length).toBeGreaterThanOrEqual(2);
    expect(datasets[0].provenance).toBe('mock');

    const { runId } = await mockLidarApi.startDryRun({
      task: 'lidar3d',
      datasetId: datasets[1].id,
      options: { lidarMinBoxes: 3, lidarJudge: true, limit: 2 },
      mode: 'dry-run',
    });

    const progress = await mockLidarApi.getRunProgress(runId);
    expect(progress.provenance).toBe('mock');
    expect(progress.indeterminate).toBe(true);

    const result = await mockLidarApi.getRunResult(runId);
    expect(result.provenance).toBe('mock');
    expect(result.frames).toHaveLength(2);

    const cams = await mockLidarApi.getFrameCameras(runId, datasets[1].id, 0);
    expect(cams[0].calibration).toBeNull();
  });
});

describe('local API availability', () => {
  it('offers Local API mode only on this machine or with a configured API URL', () => {
    // An empty API base means none is configured; undefined would fall back to the build-time value.
    expect(['localhost', '127.0.0.1', '[::1]'].map(host => localApiAvailable(host, ''))).toEqual([true, true, true]);
    expect(localApiAvailable('example.vercel.app', '')).toBe(false);
    expect(localApiAvailable('lab.example', 'http://10.0.0.2:8712/api')).toBe(true);
  });

  it('maps an HTML 404 and a non-JSON answer to a clear backend message', async () => {
    const html = (status: number) => new Response('<!doctype html><title>Not found</title>',
      { status, headers: { 'content-type': 'text/html' } });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(html(404)));
    await expect(httpLidarApi.listDatasets()).rejects.toThrow(NO_BACKEND_MESSAGE);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(html(200)));
    await expect(httpLidarApi.listDatasets()).rejects.toMatchObject({ code: 'BACKEND_UNREACHABLE' });
  });

  it('maps the dev proxy\'s 500 text/plain answer to the clear backend message', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('connect ECONNREFUSED 127.0.0.1:8712',
      { status: 500, headers: { 'content-type': 'text/plain' } })));
    await expect(httpLidarApi.listDatasets()).rejects.toMatchObject({
      code: 'BACKEND_UNREACHABLE', message: NO_BACKEND_MESSAGE, status: 500 });
  });

  it('keeps the server detail of a JSON 404', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ detail: 'Run not found' }, { status: 404 })));
    await expect(httpLidarApi.listDatasets()).rejects.toMatchObject({ code: 'ENDPOINT_OR_RESOURCE_NOT_FOUND', message: 'Run not found' });
  });
});
