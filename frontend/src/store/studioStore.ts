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
  CameraReferenceItem,
  DatasetSummary,
  LidarInferenceResult,
  LidarRunOptions,
  LidarRunProgress,
  PointCloudData,
} from '../types/lidar';

export type RightDockTab = 'objects' | 'run' | 'appearance';

interface StudioState {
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

export const useStudioStore = create<StudioState>((set, get) => ({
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
  hiddenTrackIds: [],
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

  setApiMode: async (mode) => {
    const token = ++session;
    set({
      apiMode: mode, selectedDatasetId: '', selectedTrackId: null,
      cameras: [], currentFrameIndex: 0, hiddenTrackIds: [], isLoadingFrame: false,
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
    await get().setApiMode(get().apiMode);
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
            hiddenTrackIds: [],
            selectedTrackId: result.tracks[0]?.id ?? null,
          });
          return;
        }

        await new Promise((r) => setTimeout(r, 500));
      }
    } catch (err) {
      if (token === session) set({ errorBanner: formatErr(err) });
    }
  },

  setFrameIndex: async (frameIndex) => {
    const { result, activeRunId, apiMode } = get();
    if (!result || !activeRunId) return;
    const clamped = Math.max(0, Math.min(result.frames.length - 1, frameIndex));
    if (clamped === get().currentFrameIndex && get().pointCloud) return;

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

  selectTrack: (trackId) => set({ selectedTrackId: trackId }),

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
}));
