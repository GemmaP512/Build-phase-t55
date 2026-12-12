import { AlertOctagon, X } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { CameraReferencePanel } from './components/studio/CameraReferencePanel';
import { LeftToolRail } from './components/studio/LeftToolRail';
import { RightInspectorDock } from './components/studio/RightInspectorDock';
import { RunLogsDrawer } from './components/studio/RunLogsDrawer';
import { TopToolbar } from './components/studio/TopToolbar';
import { OrthoViewsStrip } from './components/viewer3d/OrthoViewsStrip';
import { PerspectiveViewport } from './components/viewer3d/PerspectiveViewport';
import { resolveFrameCuboids, type PointColorMode } from './lib/lidarGeometry';
import { useStudioStore } from './store/studioStore';

const COLOR_MODES: PointColorMode[] = ['height', 'intensity', 'flat'];

export default function App() {
  const {
    apiMode,
    datasets,
    selectedDatasetId,
    runOptions,
    runProgress,
    result,
    currentFrameIndex,
    pointCloud,
    cameras,
    errorBanner,
    selectedTrackId,
    hiddenTrackIds,
    objectSort,
    objectFilterLabel,
    pointColorMode,
    pointSize,
    colorBy,
    fillOpacity,
    selectedOpacity,
    showOrientation,
    showBorders,
    showGridAndAxes,
    showCameraPanel,
    showOrthoStrip,
    showLogDrawer,
    rightTab,
    isPlaying,
    cameraCommand,
    initializeStudio,
    setApiMode,
    selectDataset,
    updateRunOptions,
    triggerDryRun,
    setFrameIndex,
    selectTrack,
    toggleTrackHidden,
    setAllTracksHidden,
    setObjectSort,
    setObjectFilterLabel,
    setPointColorMode,
    setPointSize,
    setColorBy,
    setFillOpacity,
    setSelectedOpacity,
    setShowOrientation,
    setShowBorders,
    setShowGridAndAxes,
    setShowCameraPanel,
    setShowOrthoStrip,
    setShowLogDrawer,
    setRightTab,
    setIsPlaying,
    issueCameraCommand,
    clearError,
  } = useStudioStore();

  useEffect(() => {
    void initializeStudio();
  }, [initializeStudio]);

  // Frame playback loop
  useEffect(() => {
    if (!isPlaying || !result || result.frames.length <= 1) return;
    const timer = window.setInterval(() => {
      const state = useStudioStore.getState();
      const total = state.result?.frames.length ?? 0;
      if (total <= 1) return;
      const next = (state.currentFrameIndex + 1) % total;
      void state.setFrameIndex(next);
    }, 420);
    return () => window.clearInterval(timer);
  }, [isPlaying, result]);

  // Studio keyboard shortcuts (ignored when typing in inputs/selects)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

      const state = useStudioStore.getState();
      const frameCount = state.result?.frames.length ?? 0;

      if (e.key === 'ArrowLeft' && frameCount > 0) {
        e.preventDefault();
        void state.setFrameIndex(state.currentFrameIndex - 1);
      } else if (e.key === 'ArrowRight' && frameCount > 0) {
        e.preventDefault();
        void state.setFrameIndex(state.currentFrameIndex + 1);
      } else if (e.key === ' ' && frameCount > 1) {
        e.preventDefault();
        state.setIsPlaying(!state.isPlaying);
      } else if (e.key === 'r' || e.key === 'R') {
        state.issueCameraCommand('reset');
      } else if ((e.key === 'f' || e.key === 'F') && state.selectedTrackId) {
        state.issueCameraCommand('focus-selected');
      } else if (e.key === 't' || e.key === 'T') {
        state.issueCameraCommand('top-down');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const hiddenSet = useMemo(() => new Set(hiddenTrackIds), [hiddenTrackIds]);

  const { cuboids: activeCuboids, sparseGapTrackIds } = useMemo(
    () => resolveFrameCuboids(result?.tracks ?? [], currentFrameIndex),
    [currentFrameIndex, result?.tracks]
  );

  const selectedCuboid = useMemo(
    () => activeCuboids.find((c) => c.trackId === selectedTrackId) ?? null,
    [activeCuboids, selectedTrackId]
  );

  const effectiveProvenance =
    result?.provenance ?? pointCloud?.provenance ?? datasets.find((d) => d.id === selectedDatasetId)?.provenance ?? 'mock';

  return (
    <div className="flex h-screen w-screen flex-col gap-2 overflow-hidden bg-[#0c0e12] p-2 text-[#edf0f5]">
      <TopToolbar
        apiMode={apiMode}
        provenance={effectiveProvenance}
        runState={runProgress?.state ?? 'idle'}
        frames={result?.frames ?? []}
        currentFrameIndex={currentFrameIndex}
        pointCount={pointCloud?.count ?? 0}
        activeCuboidCount={activeCuboids.length}
        isPlaying={isPlaying}
        onChangeApiMode={(mode) => void setApiMode(mode)}
        onSetFrame={(idx) => void setFrameIndex(idx)}
        onTogglePlay={() => setIsPlaying(!isPlaying)}
        onRunDryRun={() => void triggerDryRun()}
      />

      {errorBanner && (
        <div
          role="alert"
          className="flex items-center justify-between rounded-xl border border-rose-400/25 bg-rose-950/50 px-3.5 py-2 text-xs text-rose-100"
        >
          <div className="flex items-center gap-2">
            <AlertOctagon className="h-4 w-4 shrink-0 text-rose-300" />
            <span>{errorBanner}</span>
          </div>
          <button
            type="button"
            onClick={clearError}
            className="rounded-md p-1 text-rose-200 transition-colors hover:bg-rose-500/20"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="flex flex-1 gap-2 overflow-hidden">
        <LeftToolRail
          hasSelection={Boolean(selectedCuboid)}
          pointColorMode={pointColorMode}
          showGridAndAxes={showGridAndAxes}
          showOrthoStrip={showOrthoStrip}
          showCameraPanel={showCameraPanel}
          showLogDrawer={showLogDrawer}
          onResetCamera={() => issueCameraCommand('reset')}
          onFocusSelected={() => issueCameraCommand('focus-selected')}
          onTopDownCamera={() => issueCameraCommand('top-down')}
          onCyclePointColor={() => {
            const next =
              COLOR_MODES[(COLOR_MODES.indexOf(pointColorMode) + 1) % COLOR_MODES.length];
            setPointColorMode(next);
          }}
          onToggleGridAndAxes={() => setShowGridAndAxes(!showGridAndAxes)}
          onToggleOrthoStrip={() => setShowOrthoStrip(!showOrthoStrip)}
          onToggleCameraPanel={() => setShowCameraPanel(!showCameraPanel)}
          onToggleLogDrawer={() => setShowLogDrawer(!showLogDrawer)}
        />

        {/* Center 3D workspace column */}
        <main className="flex flex-1 flex-col gap-2 overflow-hidden">
          <div className="flex flex-1 gap-2 overflow-hidden">
            <div className="studio-panel flex-1 overflow-hidden">
              <PerspectiveViewport
                pointsXyzi={pointCloud?.points ?? null}
                cuboids={activeCuboids}
                selectedTrackId={selectedTrackId}
                hiddenTrackIds={hiddenSet}
                pointColorMode={pointColorMode}
                pointSize={pointSize}
                colorBy={colorBy}
                fillOpacity={fillOpacity}
                selectedOpacity={selectedOpacity}
                showOrientation={showOrientation}
                showBorders={showBorders}
                showGridAndAxes={showGridAndAxes}
                provenance={effectiveProvenance}
                cameraCommand={cameraCommand}
                onSelectTrack={selectTrack}
              />
            </div>

            {showCameraPanel && (
              <CameraReferencePanel
                cameras={cameras}
                onClose={() => setShowCameraPanel(false)}
              />
            )}
          </div>

          {showOrthoStrip && (
            <OrthoViewsStrip
              pointsXyzi={pointCloud?.points ?? null}
              selectedCuboid={selectedCuboid}
            />
          )}

          {showLogDrawer && (
            <RunLogsDrawer
              progress={runProgress}
              warnings={result?.warnings ?? []}
              onClose={() => setShowLogDrawer(false)}
            />
          )}
        </main>

        <RightInspectorDock
          tab={rightTab}
          apiMode={apiMode}
          datasets={datasets}
          selectedDatasetId={selectedDatasetId}
          runOptions={runOptions}
          runState={runProgress?.state ?? 'idle'}
          result={result}
          activeCuboids={activeCuboids}
          sparseGapTrackIds={sparseGapTrackIds}
          pointsXyzi={pointCloud?.points ?? null}
          selectedTrackId={selectedTrackId}
          hiddenTrackIds={hiddenSet}
          objectSort={objectSort}
          objectFilterLabel={objectFilterLabel}
          pointColorMode={pointColorMode}
          pointSize={pointSize}
          colorBy={colorBy}
          fillOpacity={fillOpacity}
          selectedOpacity={selectedOpacity}
          showOrientation={showOrientation}
          showBorders={showBorders}
          showGridAndAxes={showGridAndAxes}
          onSetTab={setRightTab}
          onSelectDataset={selectDataset}
          onUpdateRunOptions={updateRunOptions}
          onTriggerDryRun={() => void triggerDryRun()}
          onSelectTrack={selectTrack}
          onFocusSelected={() => issueCameraCommand('focus-selected')}
          onToggleTrackHidden={toggleTrackHidden}
          onSetAllHidden={setAllTracksHidden}
          onSetObjectSort={setObjectSort}
          onSetObjectFilterLabel={setObjectFilterLabel}
          onSetPointColorMode={setPointColorMode}
          onSetPointSize={setPointSize}
          onSetColorBy={setColorBy}
          onSetFillOpacity={setFillOpacity}
          onSetSelectedOpacity={setSelectedOpacity}
          onSetShowOrientation={setShowOrientation}
          onSetShowBorders={setShowBorders}
          onSetShowGridAndAxes={setShowGridAndAxes}
        />
      </div>
    </div>
  );
}
