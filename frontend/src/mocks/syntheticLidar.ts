import { computePointCloudBounds } from '../lib/lidarGeometry';
import type {
  CameraReferenceItem,
  Cuboid3D,
  DatasetSummary,
  LidarFrameMeta,
  LidarInferenceResult,
  LidarTrack,
  PointCloudData,
} from '../types/lidar';

/** Deterministic PRNG (Mulberry32) so synthetic sweeps are 100% reproducible across sessions and tests */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const SYNTHETIC_DATASETS: DatasetSummary[] = [
  {
    id: 'synthetic-urban-sweep-6f',
    name: 'Synthetic Urban Sweep (6 frames, +45° calibration vehicle)',
    modality: 'pointcloud',
    frameCount: 6,
    origin: 'synthetic',
    sequenceCount: 1,
    hasCameras: false,
    provenance: 'mock',
    description:
      'Procedural 32-beam LiDAR road sweep with known +45° cuboid cluster, moving vehicles, pedestrians, barrier row, and an outside=true track exit on frame 4.',
  },
  {
    id: 'synthetic-intersection-4f',
    name: 'Synthetic Crossing & Long-Truck Check (4 frames)',
    modality: 'pointcloud',
    frameCount: 4,
    origin: 'synthetic',
    sequenceCount: 1,
    hasCameras: false,
    provenance: 'mock',
    description:
      'Procedural intersection sweep highlighting a 5.4 m pickup/long-car warning (>= 5.2 m guideline check) and crossing traffic.',
  },
];

interface SyntheticObjectSpec {
  trackId: string;
  label: Cuboid3D['label'];
  size: [number, number, number];
  poseAtFrame: (frame: number) => {
    position: [number, number, number];
    yaw: number;
    outside?: boolean;
    note?: string;
  } | null;
}

function buildSpecsForDataset(datasetId: string): SyntheticObjectSpec[] {
  if (datasetId === 'synthetic-intersection-4f') {
    return [
      {
        trackId: 'trk-01',
        label: 'Car',
        size: [5.4, 1.96, 1.82],
        poseAtFrame: (f) => ({
          position: [-3.2, 11.0 + f * 1.9, -0.74],
          yaw: Math.PI / 2,
          note: 'Length 5.4 m >= 5.2 m pickup threshold (check Truck vs Car guideline)',
        }),
      },
      {
        trackId: 'trk-02',
        label: 'Truck',
        size: [7.8, 2.48, 2.9],
        poseAtFrame: (f) => ({
          position: [8.5 - f * 2.2, 22.0, -0.2],
          yaw: Math.PI,
        }),
      },
      {
        trackId: 'trk-03',
        label: 'Pedestrian',
        size: [0.72, 0.68, 1.72],
        poseAtFrame: (f) => ({
          position: [-6.4 + f * 0.45, 8.5, -0.79],
          yaw: 0,
        }),
      },
    ];
  }

  return [
    {
      // Known +45 deg (+pi/4) calibration vehicle mirroring cvatkit.py task 18/19 verification
      trackId: 'trk-cal45',
      label: 'Car',
      size: [4.5, 1.8, 1.5],
      poseAtFrame: () => ({
        position: [5.5, 12.5, -0.9],
        yaw: Math.PI / 4,
        note: 'Known +45° (+π/4 rad) calibration cluster [4.5 × 1.8 × 1.5 m]',
      }),
    },
    {
      trackId: 'trk-lead-car',
      label: 'Car',
      size: [4.62, 1.88, 1.52],
      poseAtFrame: (f) => ({
        position: [-1.8, 10.5 + f * 2.4, -0.89],
        yaw: Math.PI / 2,
      }),
    },
    {
      trackId: 'trk-oncoming-truck',
      label: 'Truck',
      size: [6.8, 2.42, 2.65],
      poseAtFrame: (f) => ({
        position: [-5.6, 28.0 - f * 3.1, -0.32],
        yaw: -Math.PI / 2,
      }),
    },
    {
      // Exits scene at frame 4 -> outside=true terminator written at frame 4
      trackId: 'trk-exit-car',
      label: 'Car',
      size: [4.35, 1.82, 1.48],
      poseAtFrame: (f) => {
        if (f < 4) {
          return {
            position: [2.4, 21.0 + f * 3.4, -0.91],
            yaw: Math.PI / 2,
          };
        }
        if (f === 4) {
          return {
            position: [2.4, 31.2, -0.91],
            yaw: Math.PI / 2,
            outside: true,
            note: 'CVAT track terminator (outside=true)',
          };
        }
        return null;
      },
    },
    {
      trackId: 'trk-ped-1',
      label: 'Pedestrian',
      size: [0.74, 0.68, 1.74],
      poseAtFrame: (f) => ({
        position: [7.6, 7.2 + f * 0.55, -0.78],
        yaw: Math.PI / 2,
      }),
    },
    {
      trackId: 'trk-ped-2',
      label: 'Pedestrian',
      size: [0.7, 0.66, 1.68],
      poseAtFrame: (f) => ({
        position: [8.4, 6.6 + f * 0.52, -0.81],
        yaw: Math.PI / 2,
      }),
    },
    {
      trackId: 'trk-barrier-1',
      label: 'Barrier',
      size: [2.4, 0.55, 0.95],
      poseAtFrame: () => ({
        position: [-8.6, 14.0, -1.17],
        yaw: Math.PI / 2,
      }),
    },
  ];
}

export function buildSyntheticResult(datasetId: string, frameLimit?: number): LidarInferenceResult {
  const ds = SYNTHETIC_DATASETS.find((d) => d.id === datasetId) ?? SYNTHETIC_DATASETS[0];
  const totalFrames = frameLimit
    ? Math.max(1, Math.min(ds.frameCount, frameLimit))
    : ds.frameCount;

  const frames: LidarFrameMeta[] = Array.from({ length: totalFrames }, (_, index) => ({
    index,
    number: index,
    name: `pointcloud/${String(index).padStart(6, '0')}.pcd`,
    pointCount: null,
    hasCameras: false,
  }));

  const specs = buildSpecsForDataset(ds.id);
  const totals: Record<string, number> = {};
  const tracks: LidarTrack[] = [];

  for (const spec of specs) {
    const keyframes: LidarTrack['keyframes'] = [];
    for (let f = 0; f < totalFrames; f += 1) {
      const pose = spec.poseAtFrame(f);
      if (!pose) continue;
      const cuboid: Cuboid3D = {
        id: `${spec.trackId}-f${f}`,
        trackId: spec.trackId,
        label: spec.label,
        frame: f,
        space: 'lidar',
        kind: 'cuboid3d',
        position: pose.position,
        size: spec.size,
        yaw: pose.yaw,
        outside: Boolean(pose.outside),
        source: 'auto',
        note: pose.note,
      };
      keyframes.push({
        frame: f,
        outside: Boolean(pose.outside),
        cuboid,
      });
    }
    if (keyframes.length > 0) {
      tracks.push({
        id: spec.trackId,
        label: spec.label,
        kind: 'cuboid3d',
        source: 'auto',
        dense: true,
        keyframes,
      });
      totals[spec.label] = (totals[spec.label] ?? 0) + 1;
    }
  }

  // Populate accurate point count metadata from the procedural sweep generator
  for (const fm of frames) {
    const cloud = generateSyntheticPointCloud(ds.id, fm.index, tracks);
    fm.pointCount = cloud.count;
  }

  const warnings: string[] = [
    'MOCK PROVENANCE: Synthetic procedural point clouds and cuboids — not produced by CenterPoint or PointPillars.',
  ];
  if (ds.id === 'synthetic-intersection-4f') {
    warnings.push(
      '1 Car track is 5.2 m or longer (trk-01: 5.4 m): a pickup is a Truck in the guideline size table.'
    );
  }

  return {
    runId: `mock-run-${ds.id}`,
    datasetId: ds.id,
    task: 'lidar3d',
    contractVersion: 'provisional-0.1',
    frames,
    tracks,
    totals,
    warnings,
    provenance: 'mock',
  };
}

/**
 * Generates a realistic 32-beam synthetic nuScenes-style LiDAR sweep (`Float32Array` N x 4 XYZI)
 * in `LIDAR_TOP` coordinates (+X right, +Y forward, +Z up; ground plane at z = -1.65 m)
 * including dense surface clusters on every active cuboid so orthographic fit inspection is meaningful.
 */
export function generateSyntheticPointCloud(
  datasetId: string,
  frameIndex: number,
  tracks: LidarTrack[]
): PointCloudData {
  const rand = mulberry32(
    0x51a700 + frameIndex * 7919 + (datasetId === 'synthetic-intersection-4f' ? 997 : 0)
  );
  const groundZ = -1.65;
  const rows: number[] = [];

  // 1. Concentric 32-beam ground scan rings around ego sensor (0, 0, 0)
  const radii = [
    3.2, 4.1, 5.1, 6.3, 7.6, 9.1, 10.8, 12.7, 14.8, 17.2, 19.9, 22.9, 26.2, 29.8, 33.8, 38.2, 43.0,
  ];
  for (const r of radii) {
    const samples = Math.max(90, Math.floor(240 - r * 2.3));
    for (let s = 0; s < samples; s += 1) {
      const theta = (s / samples) * Math.PI * 2 + (rand() - 0.5) * 0.014;
      const x = Math.cos(theta) * r;
      const y = Math.sin(theta) * r;
      // Keep corridor realistic (-20..+20 m lateral, -18..+44 m longitudinal)
      if (Math.abs(x) > 22 || y < -18 || y > 44) continue;
      // Lane marking reflectivity bands at x = -3.6, 0, +3.6
      const nearLaneLine =
        Math.abs(Math.abs(x) - 3.6) < 0.14 || (Math.abs(x) < 0.12 && Math.floor(y) % 4 < 2);
      const zJitter = (rand() - 0.5) * 0.035;
      const intensity = nearLaneLine ? 0.82 + rand() * 0.16 : 0.16 + rand() * 0.14;
      rows.push(x, y, groundZ + zJitter, intensity);
    }
  }

  // 2. Roadside building facades / kerbs along x = +-11.2 m so perspective & alignment depth read clearly
  for (const side of [-1, 1]) {
    const kerbX = side * 9.8;
    const wallX = side * 12.6;
    for (let y = -12; y <= 40; y += 0.42) {
      rows.push(kerbX + (rand() - 0.5) * 0.06, y, groundZ + 0.14 + rand() * 0.05, 0.38);
      if (Math.abs(y % 9) > 1.2) {
        for (let z = groundZ + 0.25; z <= 1.8; z += 0.36) {
          rows.push(
            wallX + (rand() - 0.5) * 0.08,
            y + (rand() - 0.5) * 0.12,
            z + (rand() - 0.5) * 0.05,
            0.28 + rand() * 0.2
          );
        }
      }
    }
  }

  // 3. Object surface returns strictly bounded within each active cuboid at `frameIndex`
  for (const track of tracks) {
    const kf = track.keyframes.find((k) => k.frame === frameIndex);
    if (!kf || kf.outside || kf.cuboid.outside) continue;

    const { position, size, yaw, label } = kf.cuboid;
    const [cx, cy, cz] = position;
    const [l, w, h] = size;
    const hl = l * 0.48;
    const hw = w * 0.48;
    const hh = h * 0.48;
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);

    const pointBudget =
      label === 'Truck' ? 320 : label === 'Car' ? 240 : label === 'Barrier' ? 110 : 85;

    for (let p = 0; p < pointBudget; p += 1) {
      // Bias points onto realistic shell surfaces + roof/hood profile while staying inside [-hl..hl, -hw..hw, -hh..hh]
      let lx: number;
      let ly: number;
      let lz: number;
      const facePick = p % 5;
      if (facePick === 0) {
        // Roof / upper contour
        lx = (rand() * 2 - 1) * hl * 0.72;
        ly = (rand() * 2 - 1) * hw * 0.85;
        lz = hh * (0.78 + rand() * 0.2);
      } else if (facePick === 1) {
        // Front / rear bumpers
        lx = (rand() > 0.45 ? 1 : -1) * hl * (0.88 + rand() * 0.11);
        ly = (rand() * 2 - 1) * hw * 0.94;
        lz = (rand() * 2 - 1) * hh * 0.75;
      } else if (facePick === 2 || facePick === 3) {
        // Left / right flanks
        lx = (rand() * 2 - 1) * hl * 0.95;
        ly = (facePick === 2 ? 1 : -1) * hw * (0.88 + rand() * 0.11);
        lz = (rand() * 2 - 1) * hh * 0.82;
      } else {
        // Interior / hood deck
        lx = (rand() * 2 - 1) * hl * 0.9;
        ly = (rand() * 2 - 1) * hw * 0.9;
        lz = (rand() * 2 - 1) * hh * 0.6;
      }

      const wx = cx + c * lx - s * ly;
      const wy = cy + s * lx + c * ly;
      const wz = cz + lz;
      const refl = label === 'Car' || label === 'Truck' ? 0.62 + rand() * 0.35 : 0.48 + rand() * 0.3;
      rows.push(wx, wy, wz, refl);
    }
  }

  const points = new Float32Array(rows);
  const bounds = computePointCloudBounds(points);
  return {
    frame: frameIndex,
    count: points.length / 4,
    format: 'f32-xyzi-le',
    fields: ['x', 'y', 'z', 'intensity'],
    points,
    bounds,
    provenance: 'mock',
  };
}

export function getSyntheticCameraReferences(frameIndex: number): CameraReferenceItem[] {
  return [
    {
      frame: frameIndex,
      name: 'CAM_FRONT (rgb)',
      imageUrl: null,
      calibration: null,
      unavailableReason:
        'Mock/offline point-cloud dataset provides no context camera images, and camera-to-LiDAR calibration is unavailable in the current engine.',
    },
  ];
}
