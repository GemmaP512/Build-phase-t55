import { computePointCloudBounds } from '../lib/lidarGeometry';
import {
  buildSyntheticResult,
  generateSyntheticPointCloud,
  getSyntheticCameraReferences,
  SYNTHETIC_DATASETS,
} from '../mocks/syntheticLidar';
import type {
  CameraReferenceItem,
  Cuboid3D,
  LidarTrack,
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
  currentRunId?(): Promise<string | undefined>;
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

// Wire fields differ from the renderer's view models.
type WireTrack = Pick<LidarTrack, 'id' | 'label' | 'kind' | 'dense'> & {
  keyframes: { frame: number; outside: boolean; geom: Omit<Cuboid3D, 'trackId' | 'source'> }[];
};
export type WireResult = Pick<LidarInferenceResult, 'runId' | 'task' | 'frames' | 'provenance'> & {
  version: '0.1';
  tracks: WireTrack[];
};

export function normalizeResult(data: WireResult, datasetId: string): LidarInferenceResult {
  const totals: Record<string, number> = {};
  const tracks = data.tracks.map((track): LidarTrack => {
    totals[track.label] = (totals[track.label] ?? 0) + 1;
    return { ...track, source: 'auto', keyframes: track.keyframes.map(({frame, outside, geom}) => ({
      frame, outside, cuboid: { ...geom, frame, outside, trackId: track.id, source: 'auto' },
    })) };
  });
  return { ...data, tracks, totals, warnings: [], contractVersion: data.version,
    datasetId };
}

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]', '::1'];

/** Local API mode needs the backend on this machine, or an API URL set at build time. */
export function localApiAvailable(
  hostname: string = globalThis.location?.hostname ?? '',
  apiBase: string | undefined = import.meta.env.VITE_LIDAR_API_BASE,
): boolean {
  return Boolean(apiBase) || LOCAL_HOSTS.includes(hostname);
}

export const NO_BACKEND_MESSAGE =
  'No LiDAR API answered here. Local API mode needs the backend running on this machine; the web demo replays precomputed prelabels instead.';

class HttpLidarApiAdapter implements LidarApiAdapter {
  readonly mode: ApiAdapterMode = 'real';
  private readonly basePath: string;
  private dataset?: DatasetSummary;

  constructor(basePath = import.meta.env.VITE_LIDAR_API_BASE || '/api') {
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
      throw new LidarApiError('BACKEND_UNREACHABLE', NO_BACKEND_MESSAGE);
    }

    const json = res.headers.get('content-type')?.includes('application/json') ?? false;
    if (!res.ok) {
      // A static host answers unknown API paths with an HTML 404 page, and the Vite dev
      // proxy answers 500 text/plain when the backend is not running.
      if (!json && (res.status === 404 || res.status >= 500)) {
        throw new LidarApiError('BACKEND_UNREACHABLE', NO_BACKEND_MESSAGE, res.status);
      }
      let detail = `${res.status} ${res.statusText}`;
      try {
        const body = (await res.json()) as { error?: { message: string }; detail?: string };
        detail = body.error?.message || body.detail || detail;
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

    if (!json) throw new LidarApiError('BACKEND_UNREACHABLE', NO_BACKEND_MESSAGE);
    try {
      return (await res.json()) as T;
    } catch {
      throw new LidarApiError('BACKEND_UNREACHABLE', NO_BACKEND_MESSAGE);
    }
  }

  async listDatasets(): Promise<DatasetSummary[]> {
    this.dataset = undefined;
    const data = await this.requestJson<{ version: string; provenance: Provenance;
      datasets: Omit<DatasetSummary, 'provenance'>[] }>('/datasets');
    if (data.version !== '0.1' || !['mock', 'real'].includes(data.provenance)
        || data.datasets.length !== 1) {
      throw new LidarApiError('CONTRACT', 'Expected a v0.1 local LiDAR dataset.');
    }
    this.dataset = { ...data.datasets[0], provenance: data.provenance };
    return [this.dataset];
  }

  async currentRunId(): Promise<string | undefined> {
    try {
      return (await this.requestJson<{ runId: string }>('/runs/current')).runId;
    } catch (err) {
      if (err instanceof LidarApiError && err.status === 404) return undefined;
      throw err;
    }
  }

  async startDryRun(req: LidarInferenceRequest): Promise<{ runId: string }> {
    if (!this.dataset || this.dataset.id !== req.datasetId) {
      throw new LidarApiError('DATASET', 'Refresh the local dataset before running.');
    }
    return this.requestJson<{ runId: string }>('/runs', {
      method: 'POST',
      body: JSON.stringify({ task: req.task, datasetId: req.datasetId, mode: 'dry-run',
        provenance: this.dataset.provenance, options: {} }),
    });
  }

  async getRunProgress(runId: string): Promise<LidarRunProgress> {
    const data = await this.requestJson<Pick<LidarRunProgress, 'runId' | 'state' | 'log' | 'provenance'>
      & { error?: { type: string; message: string } }>(`/runs/${encodeURIComponent(runId)}`);
    if (!this.dataset || data.runId !== runId || data.provenance !== this.dataset.provenance) {
      throw new LidarApiError('RUN_CHANGED', 'Reconnect to the local API.');
    }
    return { ...data, datasetId: this.dataset.id, indeterminate: true,
      step: data.log.at(-1)?.line,
      error: data.error && { code: data.error.type, message: data.error.message } };
  }

  async getRunResult(runId: string): Promise<LidarInferenceResult> {
    const data = await this.requestJson<WireResult>(`/runs/${encodeURIComponent(runId)}/result`);
    if (!this.dataset || data.version !== '0.1' || data.runId !== runId ||
        data.provenance !== this.dataset.provenance) {
      throw new LidarApiError('CONTRACT', 'Unexpected result. Reconnect to the local API.');
    }
    return normalizeResult(data, this.dataset.id);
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
    const origin = res.headers.get('X-Provenance');
    if (!this.dataset || origin !== this.dataset.provenance || _datasetId !== this.dataset.id) {
      throw new LidarApiError('PROVENANCE', 'Unexpected point cloud source.');
    }
    return decodeBinaryPointCloud(buf, frameIndex, origin);
  }

  async getFrameCameras(): Promise<CameraReferenceItem[]> {
    // API v0.1 exposes no camera endpoint.
    return [];
  }

}

export const mockLidarApi = new MockLidarApiAdapter();
export const httpLidarApi = new HttpLidarApiAdapter();

export function getLidarApi(mode: ApiAdapterMode): LidarApiAdapter {
  return mode === 'real' ? httpLidarApi : mockLidarApi;
}
