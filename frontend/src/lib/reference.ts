import type { Vec3 } from './lidarGeometry';

export interface GroundTruthBox {
  id: string;
  label: string;
  corners: Vec3[];
}

export interface ReferenceFrame {
  id: string;
  cameras: string[];
  cameraImageSizes: Record<string, [number, number]>;
  projection: Record<string, number[][]>;
  boxes: GroundTruthBox[];
}

export const boxEdges = [
  [0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4],
  [0, 4], [1, 5], [2, 6], [3, 7],
];

// Clip each edge at the camera's near plane before perspective division.
export function cameraPath(corners: Vec3[], matrix: number[][]) {
  const points = corners.map(([x, y, z]) =>
    matrix.map(row => row[0] * x + row[1] * y + row[2] * z + row[3]));
  const near = 0.1;
  function project(a: number[], b: number[]) {
    const t = a[2] >= near ? 0 : (near - a[2]) / (b[2] - a[2]);
    const depth = Math.max(near, a[2]);
    return [0, 1].map(i => ((a[i] + t * (b[i] - a[i])) / depth).toFixed(1)).join(',');
  }
  return boxEdges.map(([i, j]) => {
    const a = points[i], b = points[j];
    if (Math.max(a[2], b[2]) < near) return '';
    return 'M' + project(a, b) + 'L' + project(b, a);
  }).join('');
}
