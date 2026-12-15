import { describe, expect, it } from 'vitest';
import { readLocalCloud } from '../../lib/localCloud';
import { useStudioStore } from '../studioStore';

const state = useStudioStore.getState;

describe('manual annotations', () => {
  it('opens measured points and edits, rotates, then removes a manual box', async () => {
    const file = new File(['1 2 3\n4 5 6 0.5'], 'scan.xyz');
    const cloud = await readLocalCloud(file);
    expect(cloud.bounds).toEqual({ min: [1, 2, 3], max: [4, 5, 6] });
    state().openLocalFile(file.name, cloud);
    state().drawBox('Truck', { position: [1, 2, 3], size: [4, 2, 1], yaw: 0 });
    const box = state().result!.tracks[0].keyframes[0].cuboid;
    state().editBox({ ...box, yaw: Math.PI / 2, position: [3, 4, 5] });
    expect(state().result!.tracks[0].keyframes[0].cuboid).toMatchObject({ label: 'Truck', yaw: Math.PI / 2, position: [3, 4, 5] });
    state().deleteBox();
    expect(state().selectedTrackId).toBeNull();
    expect(state().result!.tracks).toEqual([]);
    expect(state().result!.totals).toEqual({});
  });

  it('deletes only the active frame of an existing track', async () => {
    await state().setApiMode('mock');
    const track = state().result!.tracks.find(t => t.keyframes.length > 1 && t.keyframes[0].frame === 0)!;
    state().selectTrack(track.id);
    state().deleteBox();
    const remaining = state().result!.tracks.find(t => t.id === track.id)!;
    expect(remaining.keyframes).toEqual(track.keyframes.slice(1));
  });

  it('reads binary XYZI and rejects incomplete records', async () => {
    const data = new Float32Array([1, 2, 3, 0.5]);
    expect((await readLocalCloud(new File([data], 'a.bin'))).points).toEqual(data);
    await expect(readLocalCloud(new File(['123'], 'a.bin'))).rejects.toThrow('float32');
  });
});

it('groups a drag into one undo, respects locks and clears redo after a new edit', async () => {
  const cloud = await readLocalCloud(new File(['1 2 3'], 'scan.xyz'));
  state().openLocalFile('scan.xyz', cloud);
  state().drawBox('Car', { position: [0,0,0], size: [4,2,1], yaw: 0 });
  const box = state().result!.tracks[0].keyframes[0].cuboid;
  const gesture = {};
  for (const width of [2.1,2.2,2.3]) state().editBox({ ...box, size: [4,width,1] }, gesture);
  state().toggleFlag('lockedIds', box.trackId);
  state().undo();
  const width = () => state().result!.tracks[0].keyframes[0].cuboid.size[1];
  expect(width()).toBe(2.3);
  state().toggleFlag('lockedIds', box.trackId);
  state().undo();
  expect(width()).toBe(2);
  state().redo();
  expect(width()).toBe(2.3);
  state().undo();
  state().deleteBox();
  state().redo();
  expect(state().result!.tracks).toHaveLength(0);
  state().undo();
  expect(width()).toBe(2);
  state().openLocalFile('other.xyz', cloud);
  state().undo();
  expect(state().result!.tracks).toHaveLength(0);
});
