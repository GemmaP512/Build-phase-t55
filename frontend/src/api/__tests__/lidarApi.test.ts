import { describe, expect, it } from 'vitest';
import {
  decodeBinaryPointCloud,
  LidarApiError,
  mockLidarApi,
} from '../lidarApi';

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
