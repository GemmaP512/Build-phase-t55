import { describe, expect, it } from 'vitest';
import { resolveFrameCuboids } from '../../lib/lidarGeometry';
import { useStudioStore } from '../studioStore';

describe('useStudioStore frame navigation & track selection', () => {
  it('initializes mock mode with synthetic sweep, navigates frames, and hides outside tracks on frame 4', async () => {
    await useStudioStore.getState().setApiMode('mock');
    const s0 = useStudioStore.getState();

    expect(s0.result?.provenance).toBe('mock');
    expect(s0.pointCloud?.provenance).toBe('mock');
    expect(s0.pointCloud?.count).toBeGreaterThan(500);
    expect(s0.currentFrameIndex).toBe(0);

    // Frame 0 has trk-exit-car visible
    const f0Boxes = resolveFrameCuboids(s0.result!.tracks, 0).cuboids;
    expect(f0Boxes.some((c) => c.trackId === 'trk-exit-car')).toBe(true);

    // Navigate to frame 4 where trk-exit-car has outside=true terminator
    await useStudioStore.getState().setFrameIndex(4);
    const s4 = useStudioStore.getState();
    expect(s4.currentFrameIndex).toBe(4);
    const f4Boxes = resolveFrameCuboids(s4.result!.tracks, 4).cuboids;
    expect(f4Boxes.some((c) => c.trackId === 'trk-exit-car')).toBe(false);

    // Toggle track visibility and selection
    useStudioStore.getState().selectTrack('trk-cal45');
    useStudioStore.getState().toggleTrackHidden('trk-cal45');
    expect(useStudioStore.getState().selectedTrackId).toBe('trk-cal45');
    expect(useStudioStore.getState().hiddenTrackIds).toContain('trk-cal45');
  });
});
