import { Shortcuts } from './components/studio/Shortcuts';
import { DemoBenchmark } from './components/studio/DemoBenchmark';
import { applyModelOptions, DEFAULT_MODEL_OPTIONS, inClassRange, type ModelOptions } from './lib/modelOptions';
import { ReferencePanel } from './components/studio/ReferencePanel';
import { demoSceneId, demoFrames, demoReplayNote } from './lib/demoScene';
import type { ReferenceFrame } from './lib/reference';
import { AnnotationBar } from './components/studio/AnnotationBar';
import { AlertOctagon, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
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
    activeRunId,
    apiMode,
    localFile,
    editBox,
    datasets,
    selectedDatasetId,
    runOptions,
    runProgress,
    result: rawResult,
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
    autoAnnotate,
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

  const demo = activeRunId === demoSceneId;
  const [drawClass, setDrawClass] = useState('Car');
  const [options, setOptions] = useState<ModelOptions>(DEFAULT_MODEL_OPTIONS);
  // Per-class ranges apply to the nuScenes demo only.
  const classRanges = demo && options.classRanges;
  const processed = useMemo(() => rawResult && applyModelOptions(rawResult, { ...options, classRanges }), [rawResult, options, classRanges]);
  const result = processed?.output ?? null;
  const [references, setReferences] = useState<ReferenceFrame[]>([]);
  const [showTruth, setShowTruth] = useState(false);
  const [showAnnotations, setShowAnnotations] = useState(true);
  const [referenceError, setReferenceError] = useState(false);
  const [retry, setRetry] = useState(0);
  const reference = useMemo(() => {
    const frame = demo ? references[currentFrameIndex] : undefined;
    if (!frame || !classRanges) return frame;
    return { ...frame, boxes: frame.boxes.filter(({ label, corners }) => {
      const x = corners.reduce((sum, v) => sum + v[0], 0) / corners.length;
      const y = corners.reduce((sum, v) => sum + v[1], 0) / corners.length;
      return inClassRange(label, x, y);
    }) };
  }, [demo, references, currentFrameIndex, classRanges]);
  useEffect(() => {
    if (!demo || references.length) return;
    const controller = new AbortController();
    setReferenceError(false);
    fetch(`${import.meta.env.BASE_URL}${demoSceneId}/reference.json`, { signal: controller.signal })
      .then(response => response.json())
      .then((frames: ReferenceFrame[]) => {
        if (frames.length !== demoFrames.length || frames.some((f, i) => !demoFrames[i].name.includes(f.id))) {
          throw new Error('Reference timestamps do not match the demo.');
        }
        setReferences(frames);
      })
      .catch(() => { if (!controller.signal.aborted) setReferenceError(true); });
    return () => controller.abort();
  }, [demo, references.length, retry]);

  // Frame playback loop
  useEffect(() => {
    if (!isPlaying || !result || result.frames.length <= 1) return;
    const timer = window.setInterval(() => {
      const state = useStudioStore.getState();
      const total = state.result?.frames.length ?? 0;
      if (total <= 1 || state.isLoadingFrame) return;
      const next = (state.currentFrameIndex + 1) % total;
      void state.setFrameIndex(next);
    }, 420);
    return () => window.clearInterval(timer);
  }, [isPlaying, result]);

  const hiddenSet = useMemo(() => new Set(hiddenTrackIds), [hiddenTrackIds]);

  const { cuboids: activeCuboids } = useMemo(
    () => resolveFrameCuboids(result?.tracks ?? [], currentFrameIndex),
    [currentFrameIndex, result?.tracks]
  );

  const { sparseGapTrackIds } = useMemo(
    () => resolveFrameCuboids(rawResult?.tracks ?? [], currentFrameIndex),
    [currentFrameIndex, rawResult?.tracks]
  );

  const selectedCuboid = useMemo(
    () => activeCuboids.find((c) => c.trackId === selectedTrackId) ?? null,
    [activeCuboids, selectedTrackId]
  );

  const effectiveProvenance =
    result?.provenance ?? pointCloud?.provenance ?? datasets.find((d) => d.id === selectedDatasetId)?.provenance ?? 'mock';

  return (
    <div className="studio-shell flex h-screen w-screen flex-col gap-2 overflow-hidden bg-[#0c0e12] p-2 text-[#edf0f5]">
      <TopToolbar
        shortcuts={<Shortcuts box={selectedCuboid} drawClass={drawClass} showAnnotations={!demo || showAnnotations}
          reveal={() => setShowAnnotations(true)} toggleTruth={reference ? () => setShowTruth(v => !v) : undefined} />}
        localFile={localFile}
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
        onAutoAnnotate={() => { setShowAnnotations(true); void autoAnnotate(); }}
      />

      <AnnotationBar result={result} drawClass={drawClass} setDrawClass={setDrawClass}
        options={options} setOptions={setOptions} removed={processed?.removed ?? 0}
        droppedTracks={processed?.droppedTracks ?? 0} hidden={processed?.hidden ?? 0}
        adjusted={processed?.adjusted ?? 0} demo={demo} />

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

      <div className="studio-layout flex flex-1 gap-2 overflow-hidden">
        <LeftToolRail
          drawClass={drawClass}
          onDraw={() => setShowAnnotations(true)}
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
          {demo && (
            <div className="studio-panel flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-1.5 text-xs">
              <p role="note" className="w-full text-[11px] text-sky-200">{demoReplayNote}</p>
              <div role="group" aria-label="Detection range"
                title="The tool's ranges per class group: vehicle 50 m, pedestrian and two-wheeler 40 m, barrier 30 m (other classes 50 m), measured from the LiDAR to the original box centre. Filters prelabels, Ground Truth and export. Manual boxes are kept."
                className="flex items-center gap-0.5 rounded-lg border border-slate-700 bg-slate-950/60 p-0.5">
                <span className="px-1.5 text-slate-400">Range</span>
                {([false, true] as const).map(on => (
                  <button key={String(on)} type="button" aria-pressed={options.classRanges === on}
                    onClick={() => setOptions({ ...options, classRanges: on })}
                    className="rounded-md px-2 py-1 font-medium tabular-nums text-slate-300 hover:bg-slate-700 aria-pressed:bg-teal-300 aria-pressed:text-slate-950">
                    {on ? 'Tool ranges 50 / 40 / 30 m' : 'All'}
                  </button>
                ))}
              </div>
              <label className="flex items-center gap-2 text-[#ff86e1]">
                <input className="accent-pink-400" type="checkbox" checked={showTruth} disabled={!reference}
                  onChange={e => setShowTruth(e.target.checked)} />
                Ground Truth {reference && `· ${reference.boxes.length}`}
              </label>
              <label className="flex items-center gap-2 text-teal-200">
                <input type="checkbox" className="accent-teal-300" checked={showAnnotations}
                  onChange={e => setShowAnnotations(e.target.checked)} />
                Annotations · {activeCuboids.length}
              </label>
              {rawResult?.tracks.some(t => t.source === 'auto') && <DemoBenchmark pointFit={options.pointFit}
                followsFilters={!options.hideInterpolated && !classRanges && (!options.filtering || options.floorShift <= 0)} />}
              {referenceError && <button className="text-amber-300" onClick={() => setRetry(n => n + 1)}>Retry reference data</button>}
              <button className="ml-auto text-slate-200" aria-pressed={showCameraPanel}
                onClick={() => setShowCameraPanel(!showCameraPanel)}>{showCameraPanel ? 'Hide' : 'Show'} 2D cameras</button>
            </div>
          )}
          <div className="viewer-row flex flex-1 gap-2 overflow-hidden">
            <div className="studio-panel flex-1 overflow-hidden">
              <PerspectiveViewport
                pointsXyzi={pointCloud?.points ?? null}
                groundTruth={showTruth ? reference?.boxes : undefined}
                cuboids={demo && !showAnnotations ? [] : activeCuboids}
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
                onPlaceSelected={position => selectedCuboid && editBox({ ...selectedCuboid, position })}
                onSelectTrack={selectTrack}
              />
            </div>

            {showCameraPanel && reference && (
              <ReferencePanel frame={reference} showTruth={showTruth}
                boxes={showAnnotations ? activeCuboids.filter(box => !hiddenSet.has(box.trackId)) : []}
                onClose={() => setShowCameraPanel(false)} />
            )}
            {showCameraPanel && !demo && (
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
          localFile={localFile}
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
          onTriggerDryRun={() => void (apiMode === 'real' ? autoAnnotate() : triggerDryRun())}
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
