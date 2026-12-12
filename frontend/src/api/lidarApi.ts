import { computePointCloudBounds } from '../lib/lidarGeometry';
import {
  buildSyntheticResult,
  generateSyntheticPointCloud,
  getSyntheticCameraReferences,
  SYNTHETIC_DATASETS,
} from '../mocks/syntheticLidar';
import type {
  CameraReferenceItem,
  DatasetSummary,
  LidarInferenceRequest,
  LidarInferenceResult,
  LidarRunProgress,
  PointCloudData,
  Provenance,
} from '../types/lidar';

export type ApiAdapterMode = 'mock' | 'real';

export class LidarApiError extends Error {
  readonly code: string;
  readonly status?: number;

  constructor(code: string, message: string, status?: number) {
    super(message);
    this.name = 'LidarApiError';
    this.code = code;
    this.status = status;
  }
}

export interface LidarApiAdapter {
  readonly mode: ApiAdapterMode;
  listDatasets(): Promise<DatasetSummary[]>;
  startDryRun(req: LidarInferenceRequest): Promise<{ runId: string }>;
  getRunProgress(runId: string): Promise<LidarRunProgress>;
  getRunResult(runId: string): Promise<LidarInferenceResult>;
  getFramePointCloud(
    runId: string,
    datasetId: string,
    frameIndex: number
  ): Promise<PointCloudData>;
  getFrameCameras(
    runId: string,
    datasetId: string,
    frameIndex: number
  ): Promise<CameraReferenceItem[]>;
}

/**
 * Decodes little-endian binary `f32-xyzi-le` (`N * 4 * 4` bytes: x, y, z, intensity)
 * into a validated `PointCloudData` buffer, filtering non-finite rows (`lidar3d.read_pcd` parity).
 */
export function decodeBinaryPointCloud(
  buffer: ArrayBuffer,
  frameIndex: number,
  provenance: Provenance
): PointCloudData {
  if (buffer.byteLength % 16 !== 0) {
    throw new LidarApiError(
      'INVALID_POINTCLOUD_BINARY',
      `Expected byte length divisible by 16 (4 x float32 XYZI), got ${buffer.byteLength} bytes.`
    );
  }
  const rawCount = buffer.byteLength / 16;
  const view = new DataView(buffer);
  const temp = new Float32Array(rawCount * 4);
  let validPoints = 0;

  for (let i = 0; i < rawCount; i += 1) {
    const byteBase = i * 16;
    const x = view.getFloat32(byteBase, true);
    const y = view.getFloat32(byteBase + 4, true);
    const z = view.getFloat32(byteBase + 8, true);
    const intensity = view.getFloat32(byteBase + 12, true);
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
      continue;
    }
    const dst = validPoints * 4;
    temp[dst] = x;
    temp[dst + 1] = y;
    temp[dst + 2] = z;
    temp[dst + 3] = Number.isFinite(intensity) ? intensity : 0;
    validPoints += 1;
  }

  const points = validPoints === rawCount ? temp : temp.slice(0, validPoints * 4);
  return {
    frame: frameIndex,
    count: validPoints,
    format: 'f32-xyzi-le',
    fields: ['x', 'y', 'z', 'intensity'],
    points,
    bounds: computePointCloudBounds(points),
    provenance,
  };
}

interface MockRunRecord {
  req: LidarInferenceRequest;
  startedAt: number;
  result: LidarInferenceResult;
}

class MockLidarApiAdapter implements LidarApiAdapter {
  readonly mode: ApiAdapterMode = 'mock';
  private runs = new Map<string, MockRunRecord>();
  private seq = 1;

  constructor() {
    // Seed default synthetic dataset run so initial load is immediately inspectable
    const initial = buildSyntheticResult(SYNTHETIC_DATASETS[0].id);
    this.runs.set(initial.runId, {
      req: {
        task: 'lidar3d',
        datasetId: SYNTHETIC_DATASETS[0].id,
        options: { lidarMinBoxes: 3, lidarJudge: true },
        mode: 'dry-run',
      },
      startedAt: Date.now() - 2000,
      result: initial,
    });
  }

  async listDatasets(): Promise<DatasetSummary[]> {
    return SYNTHETIC_DATASETS;
  }

  async startDryRun(req: LidarInferenceRequest): Promise<{ runId: string }> {
    const known = SYNTHETIC_DATASETS.some((d) => d.id === req.datasetId);
    if (!known) {
      throw new LidarApiError(
        'UNKNOWN_DATASET',
        `No synthetic dataset named "${req.datasetId}".`,
        400
      );
    }
    this.seq += 1;
    const runId = `mock-run-${this.seq}-${req.datasetId}`;
    const built = buildSyntheticResult(req.datasetId, req.options.limit);
    const filteredTracks =
      req.options.classes && req.options.classes.length > 0
        ? built.tracks.filter((t) =>
            req.options.classes!.some(
              (wanted) => wanted.toLowerCase() === t.label.toLowerCase()
            )
          )
        : built.tracks;

    const totals: Record<string, number> = {};
    for (const trk of filteredTracks) {
      totals[trk.label] = (totals[trk.label] ?? 0) + 1;
    }

    this.runs.set(runId, {
      req,
      startedAt: Date.now(),
      result: {
        ...built,
        runId,
        tracks: filteredTracks,
        totals,
      },
    });
    return { runId };
  }

  async getRunProgress(runId: string): Promise<LidarRunProgress> {
    const rec = this.runs.get(runId);
    if (!rec) {
      throw new LidarApiError('RUN_NOT_FOUND', `Run "${runId}" was not found.`, 404);
    }
    const elapsedMs = Date.now() - rec.startedAt;
    const isDone = elapsedMs >= 650;
    const t0 = rec.startedAt;
    const logs = [
      {
        t: t0,
        line: `[MOCK SIMULATION] task lidar3d | shape cuboid | synthetic fixture "${rec.req.datasetId}" (${rec.result.frames.length} frames)`,
      },
      {
        t: t0 + 180,
        line: `[MOCK SIMULATION] options: min_boxes=${rec.req.options.lidarMinBoxes}, lidar_judge=${rec.req.options.lidarJudge}, mode=dry-run`,
      },
    ];
    if (isDone) {
      logs.push(
        {
          t: t0 + 480,
          line: `[MOCK SIMULATION] DRY RUN: nothing was sent to any CVAT server.`,
        },
        {
          t: t0 + 620,
          line: `[MOCK SIMULATION] generated ${rec.result.tracks.length} synthetic CVAT track(s) across ${rec.result.frames.length} frame(s).`,
        }
      );
    }
    return {
      runId,
      datasetId: rec.req.datasetId,
      state: isDone ? 'done' : 'running',
      step: isDone
        ? 'Synthetic dry-run ready (mock provenance)'
        : 'Generating synthetic LiDAR sweeps...',
      indeterminate: true,
      log: logs,
      provenance: 'mock',
    };
  }

  async getRunResult(runId: string): Promise<LidarInferenceResult> {
    const rec = this.runs.get(runId);
    if (!rec) {
      throw new LidarApiError('RUN_NOT_FOUND', `Run "${runId}" was not found.`, 404);
    }
    return rec.result;
  }

  async getFramePointCloud(
    runId: string,
    datasetId: string,
    frameIndex: number
  ): Promise<PointCloudData> {
    const rec = this.runs.get(runId);
    const tracks = rec ? rec.result.tracks : buildSyntheticResult(datasetId).tracks;
    return generateSyntheticPointCloud(datasetId, frameIndex, tracks);
  }

  async getFrameCameras(
    _runId: string,
    _datasetId: string,
    frameIndex: number
  ): Promise<CameraReferenceItem[]> {
    return getSyntheticCameraReferences(frameIndex);
  }
}

/**
 * Provisional HTTP adapter for Developer B's local FastAPI wrapper (`server/`).
 * Uses same-origin `/api/...` routes so Vite's local proxy preserves loopback Host checks.
 * Endpoint paths are provisional until `docs/API_CONTRACT.md` v0.1 is published by Developer B.
 */
class HttpLidarApiAdapter implements LidarApiAdapter {
  readonly mode: ApiAdapterMode = 'real';
  private readonly basePath: string;

  constructor(basePath = '/api') {
    this.basePath = basePath.replace(/\/$/, '');
  }

  private async requestJson<T>(path: string, init?: RequestInit): Promise<T> {
    let res: Response;
    try {
      res = await fetch(`${this.basePath}${path}`, {
        ...init,
        headers: {
          ...(init?.method === 'POST' ? { 'Content-Type': 'application/json' } : {}),
          ...(init?.headers ?? {}),
        },
      });
    } catch {
      throw new LidarApiError(
        'BACKEND_UNREACHABLE',
        'Local FastAPI wrapper is not reachable on /api (127.0.0.1:8000). Switch to Mock mode or start Developer B’s local server once available.'
      );
    }

    if (!res.ok) {
      let detail = `${res.status} ${res.statusText}`;
      try {
        const body = (await res.json()) as { error?: string; detail?: string };
        detail = body.error || body.detail || detail;
      } catch {
        // Keep HTTP status fallback
      }
      const code =
        res.status === 409
          ? 'RUN_BUSY'
          : res.status === 404
            ? 'ENDPOINT_OR_RESOURCE_NOT_FOUND'
            : 'HTTP_ERROR';
      throw new LidarApiError(code, detail, res.status);
    }

    return (await res.json()) as T;
  }

  async listDatasets(): Promise<DatasetSummary[]> {
    const data = await this.requestJson<{ datasets?: DatasetSummary[] } | DatasetSummary[]>(
      '/datasets'
    );
    return Array.isArray(data) ? data : (data.datasets ?? []);
  }

  async startDryRun(req: LidarInferenceRequest): Promise<{ runId: string }> {
    return this.requestJson<{ runId: string }>('/runs', {
      method: 'POST',
      body: JSON.stringify(req),
    });
  }

  async getRunProgress(runId: string): Promise<LidarRunProgress> {
    return this.requestJson<LidarRunProgress>(`/runs/${encodeURIComponent(runId)}`);
  }

  async getRunResult(runId: string): Promise<LidarInferenceResult> {
    return this.requestJson<LidarInferenceResult>(
      `/runs/${encodeURIComponent(runId)}/result`
    );
  }

  async getFramePointCloud(
    runId: string,
    _datasetId: string,
    frameIndex: number
  ): Promise<PointCloudData> {
    let res: Response;
    try {
      res = await fetch(
        `${this.basePath}/runs/${encodeURIComponent(runId)}/frames/${frameIndex}/pointcloud`
      );
    } catch {
      throw new LidarApiError(
        'BACKEND_UNREACHABLE',
        'Failed to fetch binary point cloud from local backend.'
      );
    }
    if (!res.ok) {
      throw new LidarApiError(
        'POINTCLOUD_FETCH_ERROR',
        `Point cloud request failed (${res.status} ${res.statusText}).`,
        res.status
      );
    }
    const buf = await res.arrayBuffer();
    return decodeBinaryPointCloud(buf, frameIndex, 'real');
  }

  async getFrameCameras(
    runId: string,
    _datasetId: string,
    frameIndex: number
  ): Promise<CameraReferenceItem[]> {
    try {
      const data = await this.requestJson<
        { cameras?: CameraReferenceItem[] } | CameraReferenceItem[]
      >(`/runs/${encodeURIComponent(runId)}/frames/${frameIndex}/cameras`);
      return Array.isArray(data) ? data : (data.cameras ?? []);
    } catch {
      return [
        {
          frame: frameIndex,
          name: 'CAM_FRONT',
          imageUrl: null,
          calibration: null,
          unavailableReason:
            'No context camera endpoint or camera images available for this frame; camera calibration is unavailable.',
        },
      ];
    }
  }
}

export const mockLidarApi = new MockLidarApiAdapter();
export const httpLidarApi = new HttpLidarApiAdapter();

export function getLidarApi(mode: ApiAdapterMode): LidarApiAdapter {
  return mode === 'real' ? httpLidarApi : mockLidarApi;
}
