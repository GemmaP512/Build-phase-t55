/**
 * PROVISIONAL FRONTEND DATA CONTRACTS — pre-v0.1
 *
 * Canonical contract owner: Developer B (`docs/API_CONTRACT.md`).
 * Do NOT treat these types as frozen until reviewed against Developer B's contract.
 *
 * Grounded in Phase 1.1 static verification:
 * - LiDAR coordinate space (`space: "lidar"`): nuScenes LIDAR_TOP right-handed metres
 *   (+X right, +Y forward, +Z up). Source: `lidar3d.py` L38-41.
 * - Cuboid3D geometry: `position` = box centre [x, y, z], `size` = FULL extent [L, W, H]
 *   where L is along heading, `yaw` = radians CCW around +Z from +X.
 *   Source: `cvatkit.py` L1007-1050, `lidar3d.py` L454-460, `annotate.py` L3536-3550.
 * - Point clouds: little-endian Float32 N x 4 (`x, y, z, intensity`), missing intensity = 0,
 *   non-finite rows filtered. Source: `lidar3d.py` L114-141.
 * - No confidence score is emitted on `lidar3d` tracks (`cvatkit.py` / `annotate.py`).
 * - Camera calibration is unavailable (`calibration: null`).
 */

export type Provenance = 'mock' | 'real';

export type LidarClassLabel =
  | 'Car'
  | 'Truck'
  | 'Trailer'
  | 'Bus'
  | 'Construction_vehicle'
  | 'Pedestrian'
  | 'Two_wheels'
  | 'Barrier'
  | (string & {});

export interface DatasetSummary {
  /** Allowlisted local dataset identifier */
  id: string;
  name: string;
  modality: 'pointcloud';
  frameCount: number;
  origin: 'local' | 'synthetic';
  sequenceCount?: number;
  hasCameras: boolean;
  provenance: Provenance;
  description?: string;
}

export interface LidarFrameMeta {
  /** 0-based adapter frame index */
  index: number;
  /** Source / CVAT frame number when known; omitted or equal to index offline */
  number?: number;
  /** Sweep filename, e.g. `pointcloud/000000.pcd` */
  name: string;
  /** Declared or filtered point count if known */
  pointCount: number | null;
  hasCameras?: boolean;
}

export interface PointCloudBounds {
  min: [number, number, number];
  max: [number, number, number];
}

export interface PointCloudData {
  frame: number;
  count: number;
  format: 'f32-xyzi-le';
  fields: ['x', 'y', 'z', 'intensity'];
  /** Interleaved Float32Array of length `count * 4`: [x0, y0, z0, i0, ...] in LiDAR space */
  points: Float32Array;
  bounds: PointCloudBounds;
  decimated?: boolean;
  provenance: Provenance;
}

export interface Cuboid3D {
  /** Run-scoped stable shape or track-frame identifier */
  id: string;
  /** Associated track identifier */
  trackId: string;
  label: LidarClassLabel;
  /** 0-based frame index */
  frame: number;
  space: 'lidar';
  kind: 'cuboid3d';
  /** Box centre [x, y, z] in metres (LiDAR space: +X right, +Y forward, +Z up) */
  position: [number, number, number];
  /** Full box extents [length, width, height] in metres (length along heading) */
  size: [number, number, number];
  /** Heading yaw in radians, positive CCW around +Z from +X */
  yaw: number;
  /** CVAT track terminator marker (`outside=true` hides the object from this frame onward) */
  outside?: boolean;
  /** Engine writes `occluded=false` for lidar3d gap fills; preserved when present */
  occluded?: boolean;
  /** `lidar3d` pushes as `source="auto"` */
  source: 'auto' | 'manual';
  /** Optional diagnostic note (e.g., long-car pickup check >= 5.2 m or synthetic marker) */
  note?: string;
}

export interface CuboidTrackKeyframe {
  frame: number;
  outside: boolean;
  cuboid: Cuboid3D;
}

export interface LidarTrack {
  /** Stable run-scoped track ID assigned by wrapper or mock adapter */
  id: string;
  label: LidarClassLabel;
  kind: 'cuboid3d';
  source: 'auto' | 'manual';
  /** True when every active frame has an explicit keyframe (default CenterPoint lidar3d) */
  dense: boolean;
  keyframes: CuboidTrackKeyframe[];
}

export interface CameraReferenceItem {
  frame: number;
  /** e.g. `CAM_FRONT`, `CAM_FRONT_LEFT`, `rgb` */
  name: string;
  imageUrl: string | null;
  /** Real camera-to-LiDAR calibration is NOT available in the current engine */
  calibration: null;
  unavailableReason?: string;
}

export interface LidarRunOptions {
  /** Minimum detections required to keep a track (`--lidar-min-boxes`, default 3) */
  lidarMinBoxes: number;
  /** Second-opinion PointPillars confirmation (`--lidar-judge` / `--no-lidar-judge`, default true) */
  lidarJudge: boolean;
  /** Optional class filter (`--classes`) */
  classes?: string[];
  /** Optional frame count cap (`--limit`) */
  limit?: number;
}

export interface LidarInferenceRequest {
  task: 'lidar3d';
  datasetId: string;
  options: LidarRunOptions;
  /** MVP runs in dry-run only; CVAT push is disabled in mock and gated on approval */
  mode: 'dry-run';
}

export type RunLifecycleState = 'idle' | 'queued' | 'running' | 'done' | 'error';

export interface RunLogEntry {
  t: number;
  line: string;
}

export interface LidarRunProgress {
  runId: string;
  datasetId: string;
  state: RunLifecycleState;
  step?: string;
  /** Indeterminate for real lidar3d runs; never fabricated */
  indeterminate: boolean;
  log: RunLogEntry[];
  error?: {
    code: string;
    message: string;
  };
  provenance: Provenance;
}

export interface LidarInferenceResult {
  runId: string;
  datasetId: string;
  task: 'lidar3d';
  contractVersion: 'provisional-0.1';
  frames: LidarFrameMeta[];
  tracks: LidarTrack[];
  /** Per-label track counts (`totals` returned by `adapter_lidar3d`) */
  totals: Record<string, number>;
  warnings: string[];
  provenance: Provenance;
}
