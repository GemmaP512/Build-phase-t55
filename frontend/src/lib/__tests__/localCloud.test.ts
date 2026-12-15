import { expect, it } from 'vitest';
import { readLocalCloud } from '../localCloud';

it('reads a native nuScenes .pcd.bin as 20-byte records and keeps X, Y, Z, intensity', async () => {
  const records = new Float32Array([
    1, 2, 3, 10, 0,
    4, 5, 6, 20, 1,
    -7, 8, -9, 30, 31,
    0.5, -0.5, 0.25, 40, 2,
  ]);
  expect(records.byteLength).toBe(80);
  const cloud = await readLocalCloud(new File([records], 'n015-LIDAR_TOP-1533151603547590.pcd.bin'));
  expect(cloud.count).toBe(4);
  expect(Array.from(cloud.points)).toEqual([1, 2, 3, 10, 4, 5, 6, 20, -7, 8, -9, 30, 0.5, -0.5, 0.25, 40]);
  expect(cloud.bounds).toEqual({ min: [-7, -0.5, -9], max: [4, 8, 6] });
});

it('rejects a .pcd.bin whose size is not a multiple of 20 bytes', async () => {
  await expect(readLocalCloud(new File([new Float32Array(4)], 'sweep.PCD.BIN'))).rejects.toThrow('five float32');
});
