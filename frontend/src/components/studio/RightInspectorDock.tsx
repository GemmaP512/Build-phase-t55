import {
  AlertTriangle,
  ChevronRight,
  Crosshair,
  Eye,
  EyeOff,
  Play,
  Sliders,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ApiAdapterMode } from '../../api/lidarApi';
import type { ColorByMode } from '../viewer3d/CuboidLayer';
import {
  colorForClass,
  colorForTrack,
  countPointsInsideCuboid,
  type PointColorMode,
} from '../../lib/lidarGeometry';
import type { RightDockTab } from '../../store/studioStore';
import type {
  Cuboid3D,
  DatasetSummary,
  LidarInferenceResult,
  LidarRunOptions,
  RunLifecycleState,
} from '../../types/lidar';

interface RightInspectorDockProps {
  tab: RightDockTab;
  apiMode: ApiAdapterMode;
  datasets: DatasetSummary[];
  selectedDatasetId: string;
  runOptions: LidarRunOptions;
  runState: RunLifecycleState;
  result: LidarInferenceResult | null;
  activeCuboids: Cuboid3D[];
  sparseGapTrackIds: string[];
  pointsXyzi: Float32Array | null;
  selectedTrackId: string | null;
  hiddenTrackIds: ReadonlySet<string>;
  objectSort: 'id' | 'label' | 'distance';
  objectFilterLabel: string;
  pointColorMode: PointColorMode;
  pointSize: number;
  colorBy: ColorByMode;
  fillOpacity: number;
  selectedOpacity: number;
  showOrientation: boolean;
  showBorders: boolean;
  showGridAndAxes: boolean;
  onSetTab: (tab: RightDockTab) => void;
  onSelectDataset: (id: string) => void;
  onUpdateRunOptions: (patch: Partial<LidarRunOptions>) => void;
  onTriggerDryRun: () => void;
  onSelectTrack: (trackId: string | null) => void;
  onFocusSelected: () => void;
  onToggleTrackHidden: (trackId: string) => void;
  onSetAllHidden: (hidden: boolean) => void;
  onSetObjectSort: (sort: 'id' | 'label' | 'distance') => void;
  onSetObjectFilterLabel: (label: string) => void;
  onSetPointColorMode: (mode: PointColorMode) => void;
  onSetPointSize: (size: number) => void;
  onSetColorBy: (mode: ColorByMode) => void;
  onSetFillOpacity: (opacity: number) => void;
  onSetSelectedOpacity: (opacity: number) => void;
  onSetShowOrientation: (show: boolean) => void;
  onSetShowBorders: (show: boolean) => void;
  onSetShowGridAndAxes: (show: boolean) => void;
}

export function RightInspectorDock({
  tab,
  apiMode,
  datasets,
  selectedDatasetId,
  runOptions,
  runState,
  result,
  activeCuboids,
  sparseGapTrackIds,
  pointsXyzi,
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
  onSetTab,
  onSelectDataset,
  onUpdateRunOptions,
  onTriggerDryRun,
  onSelectTrack,
  onFocusSelected,
  onToggleTrackHidden,
  onSetAllHidden,
  onSetObjectSort,
  onSetObjectFilterLabel,
  onSetPointColorMode,
  onSetPointSize,
  onSetColorBy,
  onSetFillOpacity,
  onSetSelectedOpacity,
  onSetShowOrientation,
  onSetShowBorders,
  onSetShowGridAndAxes,
}: RightInspectorDockProps) {
  const [showTechDetails, setShowTechDetails] = useState(false);

  const availableLabels = useMemo(() => {
    const set = new Set<string>();
    for (const c of activeCuboids) set.add(c.label);
    return ['ALL', ...Array.from(set).sort()];
  }, [activeCuboids]);

  const sortedCuboids = useMemo(() => {
    const filtered =
      objectFilterLabel === 'ALL'
        ? activeCuboids
        : activeCuboids.filter((c) => c.label === objectFilterLabel);
    return [...filtered].sort((a, b) => {
      if (objectSort === 'label') {
        return a.label.localeCompare(b.label) || a.trackId.localeCompare(b.trackId);
      }
      if (objectSort === 'distance') {
        const da = Math.hypot(a.position[0], a.position[1]);
        const db = Math.hypot(b.position[0], b.position[1]);
        return da - db;
      }
      return a.trackId.localeCompare(b.trackId);
    });
  }, [activeCuboids, objectFilterLabel, objectSort]);

  const selectedCuboid = useMemo(
    () => activeCuboids.find((c) => c.trackId === selectedTrackId) ?? null,
    [activeCuboids, selectedTrackId]
  );

  const selectedTrackMeta = useMemo(
    () => result?.tracks.find((t) => t.id === selectedTrackId) ?? null,
    [result, selectedTrackId]
  );

  const enclosedPointCount = useMemo(() => {
    if (!selectedCuboid || !pointsXyzi) return null;
    return countPointsInsideCuboid(pointsXyzi, selectedCuboid);
  }, [pointsXyzi, selectedCuboid]);

  const allHidden =
    activeCuboids.length > 0 &&
    activeCuboids.every((c) => hiddenTrackIds.has(c.trackId));

  const selectedDataset = datasets.find((d) => d.id === selectedDatasetId);

  return (
    <aside
      aria-label="Object inspector and run configuration"
      className="studio-panel flex w-84 shrink-0 flex-col overflow-hidden text-xs"
    >
      {/* Segmented pill tab bar */}
      <div className="p-2.5 pb-2">
        <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#0c0e12] p-1 border border-white/[0.06]">
          {(
            [
              ['objects', `Objects (${activeCuboids.length})`],
              ['run', 'Run'],
              ['appearance', 'Display'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => onSetTab(key)}
              className={`rounded-md py-1.5 text-center text-[11px] font-medium transition-all ${
                tab === key
                  ? 'bg-[#232834] text-[#edf0f5] shadow-sm'
                  : 'text-[#8791a3] hover:text-[#edf0f5]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'objects' && (
        <div className="flex flex-1 flex-col overflow-hidden">
          {/* Selected cuboid card */}
          {selectedCuboid && (
            <div className="px-2.5 pb-2.5">
              <div className="studio-card p-3 space-y-3 border-[#5b8def]/25 bg-[#191f2b]">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{
                        backgroundColor:
                          colorBy === 'track'
                            ? colorForTrack(selectedCuboid.trackId)
                            : colorForClass(selectedCuboid.label),
                      }}
                    />
                    <span className="truncate text-[13px] font-semibold text-[#edf0f5]">
                      {selectedCuboid.label}
                    </span>
                    <span className="rounded-md bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-medium text-[#9ca4b3] tabular-nums">
                      {selectedCuboid.trackId}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={onFocusSelected}
                    title="Center 3D camera on this object (F)"
                    className="inline-flex items-center gap-1 rounded-md bg-[#5b8def]/15 px-2 py-1 text-[11px] font-medium text-[#8fb4ff] transition-colors hover:bg-[#5b8def]/25"
                  >
                    <Crosshair className="h-3 w-3" />
                    Focus
                  </button>
                </div>

                {/* Clean 3-up dimension tiles */}
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ['Length', selectedCuboid.size[0]],
                      ['Width', selectedCuboid.size[1]],
                      ['Height', selectedCuboid.size[2]],
                    ] as const
                  ).map(([dim, val]) => (
                    <div
                      key={dim}
                      className="rounded-lg bg-[#0f1218] border border-white/[0.05] px-2.5 py-1.5"
                    >
                      <div className="text-[10px] text-[#6e7787]">{dim}</div>
                      <div className="mt-0.5 text-xs font-medium text-[#edf0f5] tabular-nums">
                        {val.toFixed(2)} m
                      </div>
                    </div>
                  ))}
                </div>

                {/* Human-readable quick metrics */}
                <div className="grid grid-cols-3 gap-2 border-t border-white/[0.06] pt-2.5 text-[11px]">
                  <div>
                    <div className="text-[10px] text-[#6e7787]">Distance</div>
                    <div className="mt-0.5 font-medium text-[#d8dee9] tabular-nums">
                      {Math.hypot(
                        selectedCuboid.position[0],
                        selectedCuboid.position[1]
                      ).toFixed(1)}{' '}
                      m
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#6e7787]">Heading</div>
                    <div className="mt-0.5 font-medium text-[#d8dee9] tabular-nums">
                      {((selectedCuboid.yaw * 180) / Math.PI).toFixed(1)}°
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#6e7787]">Points inside</div>
                    <div className="mt-0.5 font-medium text-[#6dd6a5] tabular-nums">
                      {enclosedPointCount ?? '—'}
                    </div>
                  </div>
                </div>

                {selectedCuboid.note && (
                  <div className="rounded-lg border border-[#e2a856]/25 bg-[#e2a856]/10 px-2.5 py-1.5 text-[11px] leading-snug text-[#e6b973]">
                    {selectedCuboid.note}
                  </div>
                )}

                {/* Collapsible technical metadata */}
                <div className="border-t border-white/[0.06] pt-2">
                  <button
                    type="button"
                    onClick={() => setShowTechDetails((v) => !v)}
                    className="flex w-full items-center justify-between text-[11px] text-[#8791a3] hover:text-[#edf0f5]"
                  >
                    <span>Technical details</span>
                    <ChevronRight
                      className={`h-3.5 w-3.5 transition-transform ${
                        showTechDetails ? 'rotate-90' : ''
                      }`}
                    />
                  </button>

                  {showTechDetails && (
                    <div className="mt-2 space-y-1.5 rounded-lg bg-[#0f1218] p-2.5 text-[11px] text-[#9ca4b3] tabular-nums">
                      <div className="flex justify-between">
                        <span className="text-[#6e7787]">Centre (X, Y, Z)</span>
                        <span className="text-[#d8dee9]">
                          {selectedCuboid.position[0].toFixed(2)},{' '}
                          {selectedCuboid.position[1].toFixed(2)},{' '}
                          {selectedCuboid.position[2].toFixed(2)} m
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#6e7787]">Yaw (rad)</span>
                        <span className="text-[#d8dee9]">
                          {selectedCuboid.yaw.toFixed(3)} rad
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#6e7787]">Source / Track</span>
                        <span className="text-[#d8dee9]">
                          {selectedCuboid.source} ·{' '}
                          {selectedTrackMeta?.dense ? 'dense' : 'sparse'}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#6e7787]">Confidence score</span>
                        <span className="text-[#8791a3]">Not provided by lidar3d</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Filter & sort bar */}
          <div className="flex items-center gap-1.5 border-y border-white/[0.06] px-2.5 py-2">
            <select
              aria-label="Filter objects by class"
              value={objectFilterLabel}
              onChange={(e) => onSetObjectFilterLabel(e.target.value)}
              className="studio-input flex-1 px-2 py-1 text-[11px]"
            >
              {availableLabels.map((lab) => (
                <option key={lab} value={lab}>
                  {lab === 'ALL' ? 'All classes' : lab}
                </option>
              ))}
            </select>

            <select
              aria-label="Sort objects"
              value={objectSort}
              onChange={(e) =>
                onSetObjectSort(e.target.value as 'id' | 'label' | 'distance')
              }
              className="studio-input flex-1 px-2 py-1 text-[11px]"
            >
              <option value="id">Sort by ID</option>
              <option value="label">Sort by class</option>
              <option value="distance">Sort by distance</option>
            </select>

            <button
              type="button"
              onClick={() => onSetAllHidden(!allHidden)}
              title={allHidden ? 'Show all objects' : 'Hide all objects'}
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0c0e12] text-[#9ca4b3] transition-colors hover:bg-white/[0.06] hover:text-[#edf0f5]"
            >
              {allHidden ? (
                <EyeOff className="h-3.5 w-3.5" />
              ) : (
                <Eye className="h-3.5 w-3.5" />
              )}
            </button>
          </div>

          {sparseGapTrackIds.length > 0 && (
            <div className="mx-2.5 mt-2 flex items-start gap-2 rounded-lg border border-[#e2a856]/25 bg-[#e2a856]/10 px-2.5 py-2 text-[11px] text-[#e6b973]">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                Sparse keyframes on {sparseGapTrackIds.join(', ')}. Intermediate
                frames are not interpolated automatically.
              </span>
            </div>
          )}

          {/* Object list */}
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {sortedCuboids.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/[0.08] py-10 px-4 text-center">
                <p className="text-xs font-medium text-[#9ca4b3]">
                  No objects in this frame
                </p>
                <p className="mt-1 text-[11px] text-[#6e7787]">
                  Step to another frame or clear your class filter.
                </p>
              </div>
            ) : (
              sortedCuboids.map((cuboid) => {
                const isSelected = cuboid.trackId === selectedTrackId;
                const isHidden = hiddenTrackIds.has(cuboid.trackId);
                const swatch =
                  colorBy === 'track'
                    ? colorForTrack(cuboid.trackId)
                    : colorForClass(cuboid.label);
                const dist = Math.hypot(cuboid.position[0], cuboid.position[1]);

                return (
                  <div
                    key={cuboid.id}
                    onClick={() => onSelectTrack(cuboid.trackId)}
                    className={`group flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 transition-colors ${
                      isSelected
                        ? 'bg-[#5b8def]/15 ring-1 ring-inset ring-[#5b8def]/35'
                        : 'hover:bg-white/[0.045]'
                    } ${isHidden ? 'opacity-45' : ''}`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: swatch }}
                        />
                        <span className="truncate text-xs font-medium text-[#edf0f5]">
                          {cuboid.label}
                        </span>
                        <span className="text-[11px] text-[#6e7787] tabular-nums">
                          {cuboid.trackId}
                        </span>
                      </div>
                      <div className="mt-0.5 pl-4.5 text-[11px] text-[#8791a3] tabular-nums">
                        {cuboid.size[0].toFixed(1)} × {cuboid.size[1].toFixed(1)} ×{' '}
                        {cuboid.size[2].toFixed(1)} m · {dist.toFixed(1)} m away
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleTrackHidden(cuboid.trackId);
                      }}
                      title={isHidden ? 'Show object' : 'Hide object'}
                      className="ml-2 rounded-md p-1.5 text-[#6e7787] transition-colors hover:bg-white/[0.08] hover:text-[#edf0f5]"
                    >
                      {isHidden ? (
                        <EyeOff className="h-3.5 w-3.5" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {tab === 'run' && (
        <div className="flex-1 space-y-3 overflow-y-auto p-3">
          {/* Dataset card */}
          <div className="studio-card p-3 space-y-2">
            <label
              htmlFor="dataset-select"
              className="block text-[11px] font-medium text-[#c5ccd9]"
            >
              Point-cloud dataset
            </label>
            <select
              id="dataset-select"
              value={selectedDatasetId}
              onChange={(e) => onSelectDataset(e.target.value)}
              className="studio-input w-full px-2.5 py-1.5 text-xs"
            >
              {datasets.length === 0 && (
                <option value="">
                  {apiMode === 'real'
                    ? 'No local datasets found (start backend)'
                    : 'No datasets available'}
                </option>
              )}
              {datasets.map((ds) => (
                <option key={ds.id} value={ds.id}>
                  {ds.name} ({ds.frameCount} frames)
                </option>
              ))}
            </select>
            {selectedDataset?.description && (
              <p className="text-[11px] leading-relaxed text-[#8791a3]">
                {selectedDataset.description}
              </p>
            )}
          </div>

          {apiMode === 'real' ? (
            <p className="p-3 text-xs text-[#9ca4b3]">
              Detection settings and frame limit are configured when the local server starts.
            </p>
          ) : (
          <div className="studio-card p-3 space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#edf0f5]">
              <Sliders className="h-3.5 w-3.5 text-[#8fb4ff]" />
              <span>Detection settings</span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <label htmlFor="min-boxes" className="text-[11px] text-[#9ca4b3]">
                Min detections per track
              </label>
              <input
                id="min-boxes"
                type="number"
                min={1}
                max={20}
                value={runOptions.lidarMinBoxes}
                onChange={(e) =>
                  onUpdateRunOptions({
                    lidarMinBoxes: Math.max(1, Number(e.target.value) || 3),
                  })
                }
                className="studio-input w-16 px-2 py-1 text-right text-xs tabular-nums"
              />
            </div>

            <div className="flex items-center justify-between gap-2">
              <label htmlFor="frame-limit" className="text-[11px] text-[#9ca4b3]">
                Frame limit
              </label>
              <input
                id="frame-limit"
                type="number"
                min={1}
                max={500}
                placeholder="All"
                value={runOptions.limit ?? ''}
                onChange={(e) => {
                  const raw = e.target.value.trim();
                  onUpdateRunOptions({
                    limit: raw ? Math.max(1, Number(raw)) : undefined,
                  });
                }}
                className="studio-input w-16 px-2 py-1 text-right text-xs tabular-nums"
              />
            </div>

            <label className="flex items-center justify-between gap-2 pt-1 text-[11px] text-[#9ca4b3] cursor-pointer">
              <span>PointPillars second-opinion check</span>
              <input
                type="checkbox"
                checked={runOptions.lidarJudge}
                onChange={(e) =>
                  onUpdateRunOptions({ lidarJudge: e.target.checked })
                }
                className="h-3.5 w-3.5 rounded accent-[#5b8def]"
              />
            </label>
          </div>
          )}

          <button
            type="button"
            onClick={onTriggerDryRun}
            disabled={
              runState === 'running' ||
              runState === 'queued' ||
              !selectedDatasetId
            }
            className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#5b8def] py-2 text-xs font-medium text-white shadow-sm transition-colors hover:bg-[#6f9cf4] disabled:opacity-40"
          >
            <Play className="h-3.5 w-3.5" />
            {runState === 'running' ? 'Running dry-run…' : 'Start Dry-Run'}
          </button>

          {result && (
            <div className="studio-card p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#edf0f5]">
                  Track summary
                </span>
                <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] text-[#9ca4b3]">
                  {result.provenance === 'mock' ? 'Synthetic' : 'Real engine'}
                </span>
              </div>
              <div className="space-y-1.5 pt-0.5">
                {Object.entries(result.totals).map(([cls, count]) => (
                  <div
                    key={cls}
                    className="flex items-center justify-between text-[11px] tabular-nums"
                  >
                    <div className="flex items-center gap-2 text-[#c5ccd9]">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: colorForClass(cls) }}
                      />
                      <span>{cls}</span>
                    </div>
                    <span className="font-medium text-[#edf0f5]">{count}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <p className="px-1 text-[11px] leading-relaxed text-[#6e7787]">
            Dry-runs preview tracks locally without writing to CVAT.
          </p>
        </div>
      )}

      {tab === 'appearance' && (
        <div className="flex-1 space-y-3 overflow-y-auto p-3">
          <div className="studio-card p-3 space-y-3">
            <div>
              <div className="mb-1.5 text-[11px] font-medium text-[#c5ccd9]">
                Color boxes by
              </div>
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#0c0e12] p-1 border border-white/[0.06]">
                {(['label', 'track'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onSetColorBy(mode)}
                    className={`rounded-md py-1 text-[11px] font-medium capitalize transition-all ${
                      colorBy === mode
                        ? 'bg-[#232834] text-[#edf0f5] shadow-sm'
                        : 'text-[#8791a3] hover:text-[#edf0f5]'
                    }`}
                  >
                    {mode === 'label' ? 'Class' : 'Track ID'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-[11px] font-medium text-[#c5ccd9]">
                Point cloud shading
              </div>
              <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#0c0e12] p-1 border border-white/[0.06]">
                {(
                  [
                    ['height', 'Height'],
                    ['intensity', 'Intensity'],
                    ['flat', 'Neutral'],
                  ] as const
                ).map(([mode, title]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onSetPointColorMode(mode)}
                    className={`rounded-md py-1 text-[11px] font-medium transition-all ${
                      pointColorMode === mode
                        ? 'bg-[#232834] text-[#edf0f5] shadow-sm'
                        : 'text-[#8791a3] hover:text-[#edf0f5]'
                    }`}
                  >
                    {title}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="studio-card p-3 space-y-3.5">
            <div>
              <div className="flex justify-between text-[11px] text-[#c5ccd9]">
                <span>Point size</span>
                <span className="text-[#8791a3] tabular-nums">
                  {pointSize.toFixed(1)} px
                </span>
              </div>
              <input
                aria-label="Point size"
                type="range"
                min={1}
                max={5}
                step={0.2}
                value={pointSize}
                onChange={(e) => onSetPointSize(Number(e.target.value))}
                className="studio-range mt-1.5 w-full"
              />
            </div>

            <div>
              <div className="flex justify-between text-[11px] text-[#c5ccd9]">
                <span>Box fill opacity</span>
                <span className="text-[#8791a3] tabular-nums">
                  {Math.round(fillOpacity * 100)}%
                </span>
              </div>
              <input
                aria-label="Box fill opacity"
                type="range"
                min={0}
                max={0.6}
                step={0.02}
                value={fillOpacity}
                onChange={(e) => onSetFillOpacity(Number(e.target.value))}
                className="studio-range mt-1.5 w-full"
              />
            </div>

            <div>
              <div className="flex justify-between text-[11px] text-[#c5ccd9]">
                <span>Selected box opacity</span>
                <span className="text-[#8791a3] tabular-nums">
                  {Math.round(selectedOpacity * 100)}%
                </span>
              </div>
              <input
                aria-label="Selected box opacity"
                type="range"
                min={0.1}
                max={0.75}
                step={0.02}
                value={selectedOpacity}
                onChange={(e) => onSetSelectedOpacity(Number(e.target.value))}
                className="studio-range mt-1.5 w-full"
              />
            </div>
          </div>

          <div className="studio-card p-3 space-y-2.5 text-[11px] text-[#c5ccd9]">
            <label className="flex items-center justify-between cursor-pointer">
              <span>Box outlines</span>
              <input
                type="checkbox"
                checked={showBorders}
                onChange={(e) => onSetShowBorders(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#5b8def]"
              />
            </label>
            <label className="flex items-center justify-between cursor-pointer">
              <span>Heading direction arrow</span>
              <input
                type="checkbox"
                checked={showOrientation}
                onChange={(e) => onSetShowOrientation(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#5b8def]"
              />
            </label>
            <label className="flex items-center justify-between cursor-pointer">
              <span>Range rings (10 / 25 / 50 m) & axes</span>
              <input
                type="checkbox"
                checked={showGridAndAxes}
                onChange={(e) => onSetShowGridAndAxes(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#5b8def]"
              />
            </label>
          </div>
        </div>
      )}
    </aside>
  );
}
