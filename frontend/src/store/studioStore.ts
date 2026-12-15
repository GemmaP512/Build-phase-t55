import { reinterpolateAround, type Footprint } from '../lib/cuboidEditing';
import { demoAnnotationRun, loadDemoAnnotations, demoFrames, demoModelLabel, demoSceneId, loadDemoFrame } from '../lib/demoScene';
import { create } from 'zustand';
import {
  getLidarApi,
  LidarApiError,
  type ApiAdapterMode,
} from '../api/lidarApi';
import type { ColorByMode } from '../components/viewer3d/CuboidLayer';
import type { CameraCommand } from '../components/viewer3d/PerspectiveViewport';
import type { PointColorMode } from '../lib/lidarGeometry';
import { SYNTHETIC_DATASETS } from '../mocks/syntheticLidar';
import type {
  Cuboid3D,
  CameraReferenceItem,
  DatasetSummary,
  LidarInferenceResult,
  LidarRunOptions,
  LidarRunProgress,
  PointCloudData,
} from '../types/lidar';

export type RightDockTab = 'objects' | 'run' | 'appearance';

interface StudioState {
  undo: () => void;
  redo: () => void;
  apiMode: ApiAdapterMode;
  datasets: DatasetSummary[];
  selectedDatasetId: string;
  runOptions: LidarRunOptions;

  activeRunId: string | null;
  runProgress: LidarRunProgress | null;
  result: LidarInferenceResult | null;
  currentFrameIndex: number;
  pointCloud: PointCloudData | null;
  cameras: CameraReferenceItem[];
  isLoadingFrame: boolean;
  errorBanner: string | null;

  selectedTrackId: string | null;
  hiddenTrackIds: string[];
  lockedIds: string[];
  pinnedIds: string[];
  toggleFlag: (key: 'lockedIds' | 'pinnedIds', id: string) => void;
  relabelTrack: (id: string, label: string) => void;
  objectSort: 'id' | 'label' | 'distance';
  objectFilterLabel: string;

  // Appearance & layout toggles
  pointColorMode: PointColorMode;
  pointSize: number;
  colorBy: ColorByMode;
  fillOpacity: number;
  selectedOpacity: number;
  showOrientation: boolean;
  showBorders: boolean;
  showGridAndAxes: boolean;
  showCameraPanel: boolean;
  showOrthoStrip: boolean;
  showLogDrawer: boolean;
  rightTab: RightDockTab;
  isPlaying: boolean;
  cameraCommand: CameraCommand;

  localFile: string | null;
  openDemo: () => Promise<void>;
  autoAnnotate: () => Promise<void>;
  openLocalFile: (name: string, cloud: PointCloudData) => void;
  drawingLabel: string | null;
  setDrawingLabel: (label: string | null) => void;
  drawBox: (label: string, shape: Footprint) => void;
  editBox: (box: Cuboid3D, gesture?: object) => void;
  deleteBox: () => void;

  // Actions
  setApiMode: (mode: ApiAdapterMode) => Promise<void>;
  selectDataset: (datasetId: string) => void;
  updateRunOptions: (patch: Partial<LidarRunOptions>) => void;
  initializeStudio: () => Promise<void>;
  triggerDryRun: (existingId?: string) => Promise<void>;
  setFrameIndex: (frameIndex: number) => Promise<void>;
  selectTrack: (trackId: string | null) => void;
  toggleTrackHidden: (trackId: string) => void;
  setAllTracksHidden: (hidden: boolean) => void;
  setObjectSort: (sort: 'id' | 'label' | 'distance') => void;
  setObjectFilterLabel: (label: string) => void;
  setPointColorMode: (mode: PointColorMode) => void;
  setPointSize: (size: number) => void;
  setColorBy: (mode: ColorByMode) => void;
  setFillOpacity: (opacity: number) => void;
  setSelectedOpacity: (opacity: number) => void;
  setShowOrientation: (show: boolean) => void;
  setShowBorders: (show: boolean) => void;
  setShowGridAndAxes: (show: boolean) => void;
  setShowCameraPanel: (show: boolean) => void;
  setShowOrthoStrip: (show: boolean) => void;
  setShowLogDrawer: (show: boolean) => void;
  setRightTab: (tab: RightDockTab) => void;
  setIsPlaying: (playing: boolean) => void;
  issueCameraCommand: (kind: CameraCommand['kind']) => void;
  clearError: () => void;
}

const initialMode: ApiAdapterMode =
  (import.meta.env.VITE_API_MODE as ApiAdapterMode | undefined) === 'real'
    ? 'real'
    : 'mock';

function formatErr(err: unknown): string {
  if (err instanceof LidarApiError) {
    return `[${err.code}] ${err.message}`;
  }
  if (err instanceof Error) return err.message;
  return String(err);
}

let session = 0;

interface Edit {
  before: LidarInferenceResult;
  after: LidarInferenceResult;
  frame: number;
  track: string;
  gesture?: object;
}

export const useStudioStore = create<StudioState>((set, get) => {
  const past: Edit[] = [];
  const future: Edit[] = [];

  // Results are immutable. A new run or a different file breaks the chain.
  function commit(track: string, change: Partial<StudioState> & { result: LidarInferenceResult }, gesture?: object) {
    const { result, currentFrameIndex: frame } = get();
    if (!result) return;
    const last = past.at(-1);
    if (last?.after !== result) past.length = 0;
    if (gesture && last?.gesture === gesture && last.after === result) {
      last.after = change.result;
    } else {
      past.push({ before: result, after: change.result, frame, track, gesture });
      if (past.length > 50) past.shift();
    }
    future.length = 0;
    set(change);
  }

  function restore(undo: boolean) {
    const from = undo ? past : future;
    const edit = from.at(-1);
    const state = get();
    if (!edit || state.isLoadingFrame || state.result !== (undo ? edit.after : edit.before)
        || state.lockedIds.includes(edit.track)) return;
    from.pop();
    (undo ? future : past).push(edit);
    const result = undo ? edit.before : edit.after;
    const exists = result.tracks.find(t => t.id === edit.track)?.keyframes.some(k => k.frame === edit.frame && !k.outside);
    set({ result, selectedTrackId: exists ? edit.track : null, drawingLabel: null, isPlaying: false });
    if (state.currentFrameIndex !== edit.frame) void state.setFrameIndex(edit.frame);
  }

  return ({
  undo: () => restore(true),
  redo: () => restore(false),
  apiMode: initialMode,
  datasets: SYNTHETIC_DATASETS,
  selectedDatasetId: SYNTHETIC_DATASETS[0].id,
  runOptions: {
    lidarMinBoxes: 3,
    lidarJudge: true,
  },

  activeRunId: null,
  runProgress: null,
  result: null,
  currentFrameIndex: 0,
  pointCloud: null,
  cameras: [],
  isLoadingFrame: false,
  errorBanner: null,

  selectedTrackId: 'trk-cal45',
  hiddenTrackIds: [], lockedIds: [], pinnedIds: [],
  objectSort: 'id',
  objectFilterLabel: 'ALL',

  pointColorMode: 'height',
  pointSize: 2.2,
  colorBy: 'label',
  fillOpacity: 0.18,
  selectedOpacity: 0.36,
  showOrientation: true,
  showBorders: true,
  showGridAndAxes: true,
  showCameraPanel: true,
  showOrthoStrip: true,
  showLogDrawer: false,
  rightTab: 'objects',
  isPlaying: false,
  cameraCommand: { seq: 0, kind: 'reset' },

  localFile: null,
  openLocalFile: (name, cloud) => {
    ++session;
    const id = 'file-' + crypto.randomUUID();
    const { min, max } = cloud.bounds;
    const centre: [number, number, number] = [(min[0]+max[0])/2, (min[1]+max[1])/2, (min[2]+max[2])/2];
    set({
      cameraCommand: { seq: get().cameraCommand.seq + 1, kind: 'fit-cloud', centre,
        radius: Math.hypot(max[0]-min[0], max[1]-min[1], max[2]-min[2])/2 },
      drawingLabel: null, localFile: name, activeRunId: id, currentFrameIndex: 0, pointCloud: cloud,
      result: { runId: id, datasetId: name, task: 'lidar3d', contractVersion: '0.1',
        frames: [{ index: 0, name, pointCount: cloud.count }], tracks: [], totals: {}, warnings: [], provenance: 'real' },
      selectedDatasetId: '', datasets: [], cameras: [], runProgress: null, selectedTrackId: null,
      hiddenTrackIds: [], lockedIds: [], pinnedIds: [], objectFilterLabel: 'ALL', errorBanner: null, isPlaying: false,
      isLoadingFrame: false, rightTab: 'objects', showCameraPanel: false, showLogDrawer: false,
    });
  },
  autoAnnotate: async () => {
    const start = get();
    const demo = start.activeRunId === demoSceneId;
    if (['queued', 'running'].includes(start.runProgress?.state ?? '')) return;
    if (!demo && (start.apiMode !== 'real' || start.localFile || !start.selectedDatasetId)) return;
    if (demo && start.runProgress?.runId === demoAnnotationRun && start.runProgress.state === 'done') return;
    const token = session;
    const pending: LidarRunProgress = { runId: demo ? demoAnnotationRun : '', datasetId: start.selectedDatasetId || demoSceneId,
      provenance: 'real', indeterminate: true, state: 'queued', step: demo ? 'Loading precomputed prelabels…' : 'Connecting to model…', log: [] };
    set({ runProgress: pending, showLogDrawer: true, errorBanner: null, isPlaying: false });
    try {
      if (!demo) {
        const [dataset] = await getLidarApi('real').listDatasets();
        if (token !== session) return;
        if (dataset?.provenance !== 'real') throw new Error('Auto-Annotate requires the real model service.');
        await get().triggerDryRun();
        return;
      }
      const output = await loadDemoAnnotations();
      if (token !== session) return;
      const current = get().result!;
      const totals = { ...current.totals };
      for (const track of output.tracks) totals[track.label] = (totals[track.label] ?? 0) + 1;
      set({ showLogDrawer: false, result: { ...output, tracks: [...current.tracks, ...output.tracks], totals },
        runProgress: { ...pending, state: 'done', indeterminate: false, log: [{ t: Date.now(),
          line: `Loaded ${output.tracks.length} tracks precomputed by ${demoModelLabel} for frames 1-32 of scene-0103's 40 keyframes. No inference ran in the browser.` }] } });
    } catch (error) {
      if (token === session) set({ errorBanner: formatErr(error), runProgress: { ...pending, state: 'error' } });
    }
  },
  openDemo: async () => {
    const token = ++session;
    try {
      const cloud = await loadDemoFrame(0);
      if (token !== session) return;
      get().openLocalFile(demoSceneId, cloud);
      const result = get().result!;
      set({ activeRunId: demoSceneId, showCameraPanel: true, result: { ...result, runId: demoSceneId, frames: demoFrames },
        cameraCommand: { seq: get().cameraCommand.seq + 1, kind: 'reset' } });
    } catch (error) {
      if (token === session) set({ errorBanner: formatErr(error) });
    }
  },
  drawingLabel: null,
  setDrawingLabel: drawingLabel => set({ drawingLabel, isPlaying: false }),
  drawBox: (label, shape) => {
    const { result, currentFrameIndex: frame, pointCloud, isLoadingFrame } = get();
    if (!result || !pointCloud || isLoadingFrame) return;
    const id = 'box-' + crypto.randomUUID().slice(0, 8);
    if (shape.size.some(n => !Number.isFinite(n) || n < 0.05)) return;
    const box: Cuboid3D = { id, trackId: id, label, kind: 'cuboid3d', frame, space: 'lidar',
      ...shape, source: 'manual' };
    commit(id, { result: { ...result, totals: { ...result.totals, [label]: (result.totals[label] ?? 0) + 1 },
      tracks: [...result.tracks, { id, label: box.label, kind: box.kind, source: 'manual',
        dense: true, keyframes: [{ frame, outside: false, cuboid: box }] }] },
      drawingLabel: null, showOrthoStrip: true, selectedTrackId: id, rightTab: 'objects', objectFilterLabel: 'ALL', isPlaying: false });

  },
  toggleFlag: (key, id) => set(state => ({
    [key]: state[key].includes(id) ? state[key].filter(value => value !== id) : [...state[key], id],
  })),
  relabelTrack: (id, label) => {
    const { result, lockedIds } = get();
    const track = result?.tracks.find(t => t.id === id);
    if (!result || !track || !label || track.label === label || lockedIds.includes(id)) return;
    const totals = { ...result.totals };
    if (--totals[track.label] <= 0) delete totals[track.label];
    totals[label] = (totals[label] ?? 0) + 1;
    const tracks = result.tracks.map(t => t !== track ? t : {
      ...t, label, keyframes: t.keyframes.map(k => ({ ...k, cuboid: { ...k.cuboid, label } })),
    });
    commit(id, { result: { ...result, tracks, totals }, isPlaying: false, objectFilterLabel: 'ALL' });
  },
  editBox: (box, gesture) => {
    if (get().lockedIds.includes(box.trackId)) return;
    const { result, currentFrameIndex, selectedTrackId } = get();
    if (!result || box.frame !== currentFrameIndex || box.trackId !== selectedTrackId) return;
    // The edited box becomes a keyframe, and the CVAT-interpolated boxes between it and the
    // track's neighbouring keyframes follow it (see reinterpolateAround).
    commit(box.trackId, { isPlaying: false, result: { ...result, tracks: result.tracks.map(track =>
      track.id !== box.trackId ? track : { ...track, keyframes: reinterpolateAround(track.keyframes.map(k =>
        k.frame === box.frame ? { ...k, cuboid: { ...box, source: 'manual', confidence: undefined, trackConfidence: undefined, sourceKeyframe: undefined, fit: undefined } } : k), box.frame) }) } }, gesture);
  },
  deleteBox: () => {
    if (get().lockedIds.includes(get().selectedTrackId ?? '')) return;
    const { result, currentFrameIndex, selectedTrackId, hiddenTrackIds } = get();
    const track = result?.tracks.find(t => t.id === selectedTrackId);
    if (!result || !track || !track.keyframes.some(k => k.frame === currentFrameIndex && !k.outside && !k.cuboid.outside)) return;
    const keyframes = track.keyframes.filter(k => k.frame !== currentFrameIndex);
    const keep = keyframes.some(k => !k.outside && !k.cuboid.outside);
    const tracks = keep ? result.tracks.map(t => t === track ? { ...track, keyframes } : t)
      : result.tracks.filter(t => t !== track);
    const totals = { ...result.totals };
    if (!keep && --totals[track.label] <= 0) delete totals[track.label];
    commit(track.id, { result: { ...result, tracks, totals }, isPlaying: false, selectedTrackId: null,
      hiddenTrackIds: keep ? hiddenTrackIds : hiddenTrackIds.filter(id => id !== selectedTrackId) });
  },

  setApiMode: async (mode) => {
    const token = ++session;
    set({
      cameraCommand: { seq: get().cameraCommand.seq + 1, kind: 'reset' },
      drawingLabel: null, localFile: null, apiMode: mode, selectedDatasetId: '', selectedTrackId: null,
      cameras: [], currentFrameIndex: 0, hiddenTrackIds: [], lockedIds: [], pinnedIds: [], isLoadingFrame: false,
      isPlaying: false,
      errorBanner: null,
      datasets: [],
      result: null,
      pointCloud: null,
      runProgress: null,
      activeRunId: null,
    });
    const api = getLidarApi(mode);
    try {
      const datasets = await api.listDatasets();
      if (token !== session) return;
      const firstId = datasets[0]?.id ?? '';
      set({ datasets, selectedDatasetId: firstId });
      if (mode === 'real' && firstId) {
        const current = await api.currentRunId?.();
        if (current && token === session && !get().activeRunId) await get().triggerDryRun(current);
      }
      if (mode === 'mock' && firstId) {
        const seedRunId = `mock-run-${firstId}`;
        if (firstId === SYNTHETIC_DATASETS[0].id) {
          const [progress, result] = await Promise.all([
            api.getRunProgress(seedRunId),
            api.getRunResult(seedRunId),
          ]);
          const [cloud, cameras] = await Promise.all([
            api.getFramePointCloud(seedRunId, firstId, 0),
            api.getFrameCameras(seedRunId, firstId, 0),
          ]);
          if (token !== session) return;
          set({
            activeRunId: seedRunId,
            runProgress: progress,
            result,
            currentFrameIndex: 0,
            pointCloud: cloud,
            cameras,
            selectedTrackId: result.tracks[0]?.id ?? null,
          });
        }
      }
    } catch (err) {
      if (token === session) set({ errorBanner: formatErr(err) });
    }
  },

  selectDataset: (datasetId) => {
    set({ selectedDatasetId: datasetId, errorBanner: null });
  },

  updateRunOptions: (patch) => {
    set((s) => ({ runOptions: { ...s.runOptions, ...patch } }));
  },

  initializeStudio: async () => {
    if (initialMode === 'real') await get().setApiMode('real');
    else await get().openDemo();
  },

  triggerDryRun: async (existingId) => {
    const token = session;
    const { apiMode, selectedDatasetId, runOptions } = get();
    if (!selectedDatasetId) {
      set({ errorBanner: 'Select a point-cloud dataset before starting a dry-run.' });
      return;
    }
    const api = getLidarApi(apiMode);
    set({
      errorBanner: null,
      isPlaying: false,
      showLogDrawer: true,
    });

    try {
      const { runId } = existingId ? { runId: existingId } : await api.startDryRun({
        task: 'lidar3d',
        datasetId: selectedDatasetId,
        options: runOptions,
        mode: 'dry-run',
      });
      if (token !== session) return;
      set({ activeRunId: runId, result: null, pointCloud: null, cameras: [], selectedTrackId: null });

      // Poll until terminal state ('done' or 'error')
      for (let attempt = 0; attempt < 3660; attempt += 1) {
        const progress = await api.getRunProgress(runId);
        // Guard against stale polls if mode or activeRunId changed
        if (token !== session || get().activeRunId !== runId) return;
        set({ runProgress: progress });

        if (progress.state === 'error') {
          set({
            errorBanner: progress.error
              ? `[${progress.error.code}] ${progress.error.message}`
              : 'Dry-run failed.',
          });
          return;
        }
        if (progress.state === 'done') {
          const result = await api.getRunResult(runId);
          const [cloud, cameras] = await Promise.all([
            api.getFramePointCloud(runId, result.datasetId, 0),
            api.getFrameCameras(runId, result.datasetId, 0),
          ]);
          if (token !== session || get().activeRunId !== runId) return;
          set({
            result,
            currentFrameIndex: 0,
            pointCloud: cloud,
            cameras,
            hiddenTrackIds: [], lockedIds: [], pinnedIds: [],
            selectedTrackId: result.tracks[0]?.id ?? null,
          });
          return;
        }

        await new Promise((r) => setTimeout(r, 500));
      }
    } catch (err) {
      if (token === session) set({ errorBanner: formatErr(err), runProgress: null });
    }
  },

  setFrameIndex: async (frameIndex) => {
    const { result, activeRunId, apiMode } = get();
    if (!result || !activeRunId) return;
    if (get().drawingLabel) set({ drawingLabel: null });
    const clamped = Math.max(0, Math.min(result.frames.length - 1, frameIndex));
    if (clamped === get().currentFrameIndex && get().pointCloud) return;

    if (activeRunId === demoSceneId) {
      const token = session;
      set({ currentFrameIndex: clamped, pointCloud: null, isLoadingFrame: true, errorBanner: null });
      try {
        const cloud = await loadDemoFrame(clamped);
        if (token === session && get().currentFrameIndex === clamped) set({ pointCloud: cloud, isLoadingFrame: false });
      } catch (error) {
        if (token === session && get().currentFrameIndex === clamped) {
          set({ errorBanner: formatErr(error), isPlaying: false, isLoadingFrame: false });
        }
      }
      return;
    }

    set({ currentFrameIndex: clamped, isLoadingFrame: true });
    const api = getLidarApi(apiMode);
    try {
      const [cloud, cameras] = await Promise.all([
        api.getFramePointCloud(activeRunId, result.datasetId, clamped),
        api.getFrameCameras(activeRunId, result.datasetId, clamped),
      ]);
      if (get().activeRunId === activeRunId && get().currentFrameIndex === clamped) {
        set({ pointCloud: cloud, cameras, isLoadingFrame: false });
      }
    } catch (err) {
      if (get().activeRunId === activeRunId) set({ isLoadingFrame: false, errorBanner: formatErr(err) });
    }
  },

  selectTrack: (trackId) => set(trackId
    ? { selectedTrackId: trackId, showOrthoStrip: true, isPlaying: false, drawingLabel: null }
    : { selectedTrackId: null }),

  toggleTrackHidden: (trackId) =>
    set((s) => ({
      hiddenTrackIds: s.hiddenTrackIds.includes(trackId)
        ? s.hiddenTrackIds.filter((id) => id !== trackId)
        : [...s.hiddenTrackIds, trackId],
    })),

  setAllTracksHidden: (hidden) =>
    set((s) => ({
      hiddenTrackIds: hidden && s.result ? s.result.tracks.map((t) => t.id) : [],
    })),

  setObjectSort: (objectSort) => set({ objectSort }),
  setObjectFilterLabel: (objectFilterLabel) => set({ objectFilterLabel }),
  setPointColorMode: (pointColorMode) => set({ pointColorMode }),
  setPointSize: (pointSize) => set({ pointSize }),
  setColorBy: (colorBy) => set({ colorBy }),
  setFillOpacity: (fillOpacity) => set({ fillOpacity }),
  setSelectedOpacity: (selectedOpacity) => set({ selectedOpacity }),
  setShowOrientation: (showOrientation) => set({ showOrientation }),
  setShowBorders: (showBorders) => set({ showBorders }),
  setShowGridAndAxes: (showGridAndAxes) => set({ showGridAndAxes }),
  setShowCameraPanel: (showCameraPanel) => set({ showCameraPanel }),
  setShowOrthoStrip: (showOrthoStrip) => set({ showOrthoStrip }),
  setShowLogDrawer: (showLogDrawer) => set({ showLogDrawer }),
  setRightTab: (rightTab) => set({ rightTab }),
  setIsPlaying: (isPlaying) => set({ isPlaying }),
  issueCameraCommand: (kind) =>
    set((s) => ({ cameraCommand: { seq: s.cameraCommand.seq + 1, kind } })),
  clearError: () => set({ errorBanner: null }),
  });
});
