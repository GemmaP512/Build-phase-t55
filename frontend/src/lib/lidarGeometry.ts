import type {
  Cuboid3D,
  LidarClassLabel,
  LidarTrack,
  PointCloudBounds,
} from '../types/lidar';

export type Vec3 = [number, number, number];
export type PointColorMode = 'height' | 'intensity' | 'flat';
export type OrthoViewKind = 'top' | 'side' | 'front';

export interface RenderCuboidTransform {
  /** Three.js world centre [x_R, y_R, z_R] = [x_L, z_L, -y_L] */
  position: Vec3;
  /** Three.js full box dimensions [L, H, W] along local [X_R, Y_R, Z_R] at rotationY = 0 */
  scale: Vec3;
  /** Rotation in radians around Three.js +Y_R (equals +yaw from LiDAR +Z_L CCW) */
  rotationY: number;
}

export interface OrthoFrameTarget {
  centreLidar: Vec3;
  sizeLidar: Vec3;
  yawLidar: number;
  isObject: boolean;
  label?: string;
  trackId?: string;
}

export interface ProjectedOrthoPoint {
  /** Horizontal ortho coordinate in metres */
  u: number;
  /** Vertical ortho coordinate in metres (+up on screen) */
  v: number;
  /** Whether the 3D point lies inside the target cuboid */
  insideBox: boolean;
  /** Normalized intensity 0..1 for subtle shading */
  intensity: number;
}

export interface OrthoProjectionResult {
  view: OrthoViewKind;
  /** Box width in ortho horizontal axis (metres) */
  boxSpanU: number;
  /** Box height in ortho vertical axis (metres) */
  boxSpanV: number;
  /** Recommended half-extent in metres for framing */
  halfExtent: number;
  /** Axis labels for horizontal (+right) and vertical (+up) directions */
  axisU: string;
  axisV: string;
  /** Whether this view has a heading marker at top (+V) or right (+U) */
  headingDirection: 'up' | 'right' | 'towards-viewer';
  points: ProjectedOrthoPoint[];
}

export const CLASS_PALETTE: Record<string, string> = {
  Car: '#38bdf8',
  Truck: '#f59e0b',
  Trailer: '#fb923c',
  Bus: '#eab308',
  Construction_vehicle: '#f97316',
  Pedestrian: '#22c55e',
  Two_wheels: '#a855f7',
  Barrier: '#fb7185',
};

const TRACK_PALETTE = [
  '#38bdf8',
  '#34d399',
  '#f59e0b',
  '#a78bfa',
  '#fb7185',
  '#2dd4bf',
  '#facc15',
  '#60a5fa',
];

export function colorForClass(label: LidarClassLabel): string {
  return CLASS_PALETTE[label] ?? '#94a3b8';
}

export function colorForTrack(trackId: string): string {
  let hash = 0;
  for (let i = 0; i < trackId.length; i += 1) {
    hash = (hash * 31 + trackId.charCodeAt(i)) | 0;
  }
  return TRACK_PALETTE[Math.abs(hash) % TRACK_PALETTE.length];
}

/**
 * Right-handed basis transform from nuScenes LiDAR space
 * (+X right, +Y forward, +Z up) to Three.js Y-up render space
 * (+X right, +Y up, -Z forward):
 *   (x_L, y_L, z_L) -> (x_L, z_L, -y_L)
 * Determinant = +1 (pure -90 deg rotation about +X, zero reflection).
 */
export function lidarPointToRender(pt: Vec3): Vec3 {
  return [pt[0], pt[2], pt[1] === 0 ? 0 : -pt[1]];
}

/** Inverse transform from Three.js render space back to LiDAR space. */
export function renderPointToLidar(pt: Vec3): Vec3 {
  return [pt[0], pt[2] === 0 ? 0 : -pt[2], pt[1]];
}

/**
 * Maps a LiDAR Cuboid3D into Three.js BoxGeometry transform parameters.
 * At yaw = 0, heading points along +X_L (+X_R), width along +Y_L (-Z_R), height along +Z_L (+Y_R).
 * Rotating by +yaw about +Y_R matches CCW yaw about +Z_L identically for all 8 corners.
 */
export function cuboidToRenderTransform(
  cuboid: Pick<Cuboid3D, 'position' | 'size' | 'yaw'>
): RenderCuboidTransform {
  const [x, y, z] = cuboid.position;
  const [l, w, h] = cuboid.size;
  return {
    position: [x, z, -y],
    scale: [l, h, w],
    rotationY: cuboid.yaw,
  };
}

/**
 * Exact port of `lidar3d.box_corners_xy`:
 * Returns the 4 XY footprint corners in LiDAR space, front-left first, counter-clockwise:
 *   0: front-left  (+L/2, +W/2)
 *   1: rear-left   (-L/2, +W/2)
 *   2: rear-right  (-L/2, -W/2)
 *   3: front-right (+L/2, -W/2)
 */
export function boxFootprintCornersLidar(
  centre: Vec3,
  size: Vec3,
  yaw: number
): [number, number][] {
  const [cx, cy] = centre;
  const hl = size[0] / 2;
  const hw = size[1] / 2;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const offsets: [number, number][] = [
    [hl, hw],
    [-hl, hw],
    [-hl, -hw],
    [hl, -hw],
  ];
  return offsets.map(([dx, dy]) => [
    cx + c * dx - s * dy,
    cy + s * dx + c * dy,
  ]);
}

/**
 * Returns the 8 3D corners of a LiDAR cuboid in LiDAR space (matches `camreview.corners3d`):
 *   0..3: bottom face (-H/2) [FL, RL, RR, FR]
 *   4..7: top face    (+H/2) [FL, RL, RR, FR]
 */
export function cuboidCornersLidar(
  cuboid: Pick<Cuboid3D, 'position' | 'size' | 'yaw'>
): Vec3[] {
  const xy = boxFootprintCornersLidar(cuboid.position, cuboid.size, cuboid.yaw);
  const cz = cuboid.position[2];
  const hh = cuboid.size[2] / 2;
  const out: Vec3[] = [];
  for (const dz of [-hh, hh]) {
    for (const [x, y] of xy) {
      out.push([x, y, cz + dz]);
    }
  }
  return out;
}

/**
 * Computes the 8 Three.js render-space corners directly from a `RenderCuboidTransform`
 * using Three.js Y-axis rotation convention:
 *   x_R = pos.x + u * cos(ry) + w * sin(ry)
 *   y_R = pos.y + v
 *   z_R = pos.z - u * sin(ry) + w * cos(ry)
 * In the same corner order [bottom FL, RL, RR, FR, top FL, RL, RR, FR].
 */
export function cornersFromRenderTransform(t: RenderCuboidTransform): Vec3[] {
  const [px, py, pz] = t.position;
  const [hl, hh, hw] = [t.scale[0] / 2, t.scale[1] / 2, t.scale[2] / 2];
  const c = Math.cos(t.rotationY);
  const s = Math.sin(t.rotationY);
  // Note: LiDAR +dy (left of heading at yaw=0) corresponds to w = -dy in render space.
  const planar: [number, number][] = [
    [hl, -hw], // FL
    [-hl, -hw], // RL
    [-hl, hw], // RR
    [hl, hw], // FR
  ];
  const out: Vec3[] = [];
  for (const v of [-hh, hh]) {
    for (const [u, w] of planar) {
      out.push([px + u * c + w * s, py + v, pz - u * s + w * c]);
    }
  }
  return out;
}

/** Transforms a LiDAR point into the cuboid's local frame (dx along heading, dy left, dz up). */
export function pointToCuboidLocal(
  ptLidar: Vec3,
  cuboid: Pick<Cuboid3D, 'position' | 'yaw'>
): Vec3 {
  const rx = ptLidar[0] - cuboid.position[0];
  const ry = ptLidar[1] - cuboid.position[1];
  const rz = ptLidar[2] - cuboid.position[2];
  const c = Math.cos(cuboid.yaw);
  const s = Math.sin(cuboid.yaw);
  return [rx * c + ry * s, -rx * s + ry * c, rz];
}

export function isPointInsideCuboid(
  ptLidar: Vec3,
  cuboid: Pick<Cuboid3D, 'position' | 'size' | 'yaw'>
): boolean {
  const [lx, ly, lz] = pointToCuboidLocal(ptLidar, cuboid);
  return (
    Math.abs(lx) <= cuboid.size[0] / 2 + 1e-6 &&
    Math.abs(ly) <= cuboid.size[1] / 2 + 1e-6 &&
    Math.abs(lz) <= cuboid.size[2] / 2 + 1e-6
  );
}

/** Fast typed-array scan counting LiDAR points enclosed by a 3D cuboid. */
export function countPointsInsideCuboid(
  pointsXyzi: Float32Array,
  cuboid: Pick<Cuboid3D, 'position' | 'size' | 'yaw'>
): number {
  const [cx, cy, cz] = cuboid.position;
  const hl = cuboid.size[0] / 2 + 1e-5;
  const hw = cuboid.size[1] / 2 + 1e-5;
  const hh = cuboid.size[2] / 2 + 1e-5;
  const maxPlanarRadiusSq = hl * hl + hw * hw;
  const c = Math.cos(cuboid.yaw);
  const s = Math.sin(cuboid.yaw);
  let inside = 0;

  for (let i = 0; i + 3 < pointsXyzi.length; i += 4) {
    const dz = pointsXyzi[i + 2] - cz;
    if (dz < -hh || dz > hh) continue;
    const rx = pointsXyzi[i] - cx;
    const ry = pointsXyzi[i + 1] - cy;
    if (rx * rx + ry * ry > maxPlanarRadiusSq) continue;
    const lx = rx * c + ry * s;
    if (lx < -hl || lx > hl) continue;
    const ly = -rx * s + ry * c;
    if (ly >= -hw && ly <= hw) {
      inside += 1;
    }
  }
  return inside;
}

export function computePointCloudBounds(pointsXyzi: Float32Array): PointCloudBounds {
  if (pointsXyzi.length < 4) {
    return { min: [0, 0, 0], max: [0, 0, 0] };
  }
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;

  for (let i = 0; i + 3 < pointsXyzi.length; i += 4) {
    const x = pointsXyzi[i];
    const y = pointsXyzi[i + 1];
    const z = pointsXyzi[i + 2];
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) continue;
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (z < minZ) minZ = z;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
    if (z > maxZ) maxZ = z;
  }

  if (!Number.isFinite(minX)) {
    return { min: [0, 0, 0], max: [0, 0, 0] };
  }
  return {
    min: [minX, minY, minZ],
    max: [maxX, maxY, maxZ],
  };
}

/**
 * Resolves visible cuboids at `frameIndex`.
 * - Hides tracks marked `outside: true`.
 * - Dense tracks resolve exact frame entries.
 * - Sparse tracks ONLY render on explicit non-outside keyframes and report `sparseTrackIds`
 *   so the UI surfaces an honest notice instead of inventing untested linear interpolation.
 */
export function resolveFrameCuboids(
  tracks: LidarTrack[],
  frameIndex: number
): { cuboids: Cuboid3D[]; sparseGapTrackIds: string[] } {
  const cuboids: Cuboid3D[] = [];
  const sparseGapTrackIds: string[] = [];

  for (const track of tracks) {
    if (!track.keyframes.length) continue;
    const exact = track.keyframes.find((kf) => kf.frame === frameIndex);
    if (exact) {
      if (!exact.outside && !exact.cuboid.outside) {
        cuboids.push(exact.cuboid);
      }
      continue;
    }

    if (!track.dense) {
      const firstFrame = track.keyframes[0].frame;
      const lastKf = track.keyframes[track.keyframes.length - 1];
      const endExclusive = lastKf.outside ? lastKf.frame : lastKf.frame + 1;
      if (frameIndex > firstFrame && frameIndex < endExclusive) {
        sparseGapTrackIds.push(track.id);
      }
    }
  }

  return { cuboids, sparseGapTrackIds };
}

function clamp01(v: number): number {
  if (v <= 0) return 0;
  if (v >= 1) return 1;
  return v;
}

/** Smooth turbo-like ramp from deep blue (-2.2m) -> cyan -> emerald -> amber (+2.2m) */
function heightColorRgb(zLidar: number): [number, number, number] {
  const t = clamp01((zLidar + 2.0) / 4.2);
  if (t < 0.35) {
    const k = t / 0.35;
    return [0.22 + 0.12 * k, 0.38 + 0.42 * k, 0.72 + 0.24 * k];
  }
  if (t < 0.7) {
    const k = (t - 0.35) / 0.35;
    return [0.34 + 0.32 * k, 0.8 + 0.14 * k, 0.96 - 0.52 * k];
  }
  const k = (t - 0.7) / 0.3;
  return [0.66 + 0.32 * k, 0.94 - 0.22 * k, 0.44 - 0.28 * k];
}

/**
 * Builds Three.js BufferGeometry attribute arrays (`positions` & `colors`, length N*3)
 * from an N*4 LiDAR `Float32Array` `[x, y, z, intensity]`.
 */
export function buildRenderPointBuffers(
  pointsXyzi: Float32Array,
  colorMode: PointColorMode
): { positions: Float32Array; colors: Float32Array; count: number } {
  const count = Math.floor(pointsXyzi.length / 4);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);

  for (let i = 0; i < count; i += 1) {
    const src = i * 4;
    const dst = i * 3;
    const xL = pointsXyzi[src];
    const yL = pointsXyzi[src + 1];
    const zL = pointsXyzi[src + 2];
    const intensity = pointsXyzi[src + 3];

    // lidarPointToRender: (x_L, y_L, z_L) -> (x_L, z_L, -y_L)
    positions[dst] = xL;
    positions[dst + 1] = zL;
    positions[dst + 2] = -yL;

    if (colorMode === 'height') {
      const [r, g, b] = heightColorRgb(zL);
      colors[dst] = r;
      colors[dst + 1] = g;
      colors[dst + 2] = b;
    } else if (colorMode === 'intensity') {
      const norm = clamp01(intensity > 1.5 ? intensity / 255 : intensity);
      const lum = 0.24 + 0.76 * norm;
      colors[dst] = lum * 0.85;
      colors[dst + 1] = lum * 0.95;
      colors[dst + 2] = lum;
    } else {
      colors[dst] = 0.84;
      colors[dst + 1] = 0.89;
      colors[dst + 2] = 0.95;
    }
  }

  return { positions, colors, count };
}

/**
 * Projects a tight 3D slab around `target` (selected cuboid or ego origin)
 * into CVAT-aligned Top, Side, and Front orthographic coordinates (in metres):
 *
 * Local cuboid coordinates:
 *   lx = along heading (+front)
 *   ly = left of heading (+left, -right)
 *   lz = vertical (+up)
 *
 * Views:
 * - `top`:   u = -ly (+right on screen), v = +lx (+front/heading UP on screen)
 * - `side`:  u = +lx (+front/heading RIGHT on screen), v = +lz (+up UP on screen)
 * - `front`: u = -ly (object left-to-right from viewer facing front, or +right), v = +lz (+up UP)
 */
export function projectOrthoSlab(
  pointsXyzi: Float32Array,
  target: OrthoFrameTarget,
  view: OrthoViewKind,
  marginFactor = 1.65
): OrthoProjectionResult {
  const [l, w, h] = target.sizeLidar;
  const maxDim = Math.max(l, w, h, 2.0);
  const halfExtent = (maxDim * marginFactor) / 2;

  const hl = l / 2;
  const hw = w / 2;
  const hh = h / 2;

  // Slab bounds keep context points around the object while rejecting distant clutter.
  const slabL = Math.max(hl * 1.8, halfExtent);
  const slabW = Math.max(hw * 1.8, halfExtent);
  const slabH = Math.max(hh * 1.9, halfExtent * 0.85);
  const maxRadiusSq = slabL * slabL + slabW * slabW;

  const [cx, cy, cz] = target.centreLidar;
  const c = Math.cos(target.yawLidar);
  const s = Math.sin(target.yawLidar);

  const projected: ProjectedOrthoPoint[] = [];

  for (let i = 0; i + 3 < pointsXyzi.length; i += 4) {
    const dz = pointsXyzi[i + 2] - cz;
    if (dz < -slabH || dz > slabH) continue;
    const rx = pointsXyzi[i] - cx;
    const ry = pointsXyzi[i + 1] - cy;
    if (rx * rx + ry * ry > maxRadiusSq) continue;

    const lx = rx * c + ry * s;
    if (lx < -slabL || lx > slabL) continue;
    const ly = -rx * s + ry * c;
    if (ly < -slabW || ly > slabW) continue;

    const insideBox =
      target.isObject &&
      Math.abs(lx) <= hl + 1e-5 &&
      Math.abs(ly) <= hw + 1e-5 &&
      Math.abs(dz) <= hh + 1e-5;

    const rawI = pointsXyzi[i + 3];
    const intensity = clamp01(rawI > 1.5 ? rawI / 255 : rawI);

    if (view === 'top') {
      projected.push({ u: -ly, v: lx, insideBox, intensity });
    } else if (view === 'side') {
      projected.push({ u: lx, v: dz, insideBox, intensity });
    } else {
      projected.push({ u: -ly, v: dz, insideBox, intensity });
    }
  }

  if (view === 'top') {
    return {
      view,
      boxSpanU: w,
      boxSpanV: l,
      halfExtent,
      axisU: 'Right (-Y_box)',
      axisV: 'Front (+X_box)',
      headingDirection: 'up',
      points: projected,
    };
  }
  if (view === 'side') {
    return {
      view,
      boxSpanU: l,
      boxSpanV: h,
      halfExtent,
      axisU: 'Front (+X_box)',
      axisV: 'Up (+Z)',
      headingDirection: 'right',
      points: projected,
    };
  }
  return {
    view,
    boxSpanU: w,
    boxSpanV: h,
    halfExtent,
    axisU: 'Cross (-Y_box)',
    axisV: 'Up (+Z)',
    headingDirection: 'towards-viewer',
    points: projected,
  };
}
