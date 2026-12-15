import { computePointCloudBounds } from './lidarGeometry';
import type { PointCloudData } from '../types/lidar';

/** Sensor coordinates in metres. BIN uses little-endian XYZI float32 records. */
export async function readLocalCloud(file: File): Promise<PointCloudData> {
  let points: Float32Array;
  if (/\.bin$/i.test(file.name)) {
    if (file.size % 16) throw new Error('BIN requires four float32 values per point (X, Y, Z, intensity).');
    points = new Float32Array(await file.arrayBuffer());
  } else if (/\.pcd$/i.test(file.name)) {
    const { PCDLoader } = await import('three/examples/jsm/loaders/PCDLoader.js');
    const mesh = new PCDLoader().parse(await file.arrayBuffer());
    const pos = mesh.geometry.getAttribute('position');
    const intensity = mesh.geometry.getAttribute('intensity');
    points = new Float32Array((pos?.count ?? 0) * 4);
    for (let i = 0; i < points.length / 4; i++) {
      points.set([pos.getX(i), pos.getY(i), pos.getZ(i), intensity?.getX(i) ?? 0], i * 4);
    }
    mesh.geometry.dispose();
    mesh.material.dispose();
  } else if (/\.xyz$/i.test(file.name)) {
    const rows = (await file.text()).split(/\r?\n/);
    const values: number[] = [];
    for (const [index, row] of rows.entries()) {
      const line = row.trim();
      if (!line || line.startsWith('#')) continue;
      const fields = line.split(/\s+/).map(Number);
      if (fields.length < 3 || fields.length > 4 || !fields.every(Number.isFinite)) {
        throw new Error(`Invalid XYZ row ${index + 1}. Expected X Y Z and optional intensity.`);
      }
      values.push(fields[0], fields[1], fields[2], fields[3] ?? 0);
    }
    points = new Float32Array(values);
  } else {
    throw new Error('Choose a PCD, XYZ, or float32 XYZI BIN file.');
  }
  if (!points.length || !points.every(Number.isFinite)) throw new Error('The point cloud is empty or contains invalid coordinates.');
  return { frame: 0, count: points.length / 4, format: 'f32-xyzi-le', fields: ['x', 'y', 'z', 'intensity'],
    points, bounds: computePointCloudBounds(points), provenance: 'real' };
}
