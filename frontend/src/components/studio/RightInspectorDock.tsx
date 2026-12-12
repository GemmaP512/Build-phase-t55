import {
  AlertTriangle,
  Crosshair,
  Eye,
  EyeOff,
  Play,
  Sliders,
} from 'lucide-react';
import { useMemo } from 'react';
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

  return (
    <aside
      aria-label="Object inspector and run configuration"
      className="flex w-80 shrink-0 flex-col border-l border-slate-800 bg-slate-900 text-xs"
    >
      {/* Top tab switcher */}
      <div className="grid grid-cols-3 border-b border-slate-800 bg-slate-950/60">
        {(
          [
            ['objects', `Objects (${activeCuboids.length})`],
            ['run', 'Run & Data'],
            ['appearance', 'Appearance'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => onSetTab(key)}
            className={`border-b-2 py-2 text-center font-medium transition-colors ${
              tab === key
                ? 'border-sky-400 bg-slate-900 text-sky-200'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'objects' && (
        <div className="flex flex-1 flex-col overflow-hidden">
          {/* Filter / Sort bar */}
          <div className="flex items-center justify-between gap-1.5 border-b border-slate-800 px-2.5 py-2">
            <select
              aria-label="Filter objects by class"
              value={objectFilterLabel}
              onChange={(e) => onSetObjectFilterLabel(e.target.value)}
              className="rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-[11px] text-slate-200"
            >
              {availableLabels.map((lab) => (
                <option key={lab} value={lab}>
                  {lab === 'ALL' ? 'All labels' : lab}
                </option>
              ))}
            </select>

            <select
              aria-label="Sort objects"
              value={objectSort}
              onChange={(e) =>
                onSetObjectSort(e.target.value as 'id' | 'label' | 'distance')
              }
              className="rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-[11px] text-slate-200"
            >
              <option value="id">Sort: Track ID</option>
              <option value="label">Sort: Label</option>
              <option value="distance">Sort: Range (m)</option>
            </select>

            <button
              type="button"
              onClick={() => onSetAllHidden(!allHidden)}
              title={allHidden ? 'Show all tracks' : 'Hide all tracks'}
              className="rounded border border-slate-700 bg-slate-950 p-1 text-slate-300 hover:bg-slate-800"
            >
              {allHidden ? (
                <EyeOff className="h-3.5 w-3.5" />
              ) : (
                <Eye className="h-3.5 w-3.5" />
              )}
            </button>
          </div>

          {sparseGapTrackIds.length > 0 && (
            <div className="flex items-start gap-1.5 border-b border-amber-500/30 bg-amber-950/40 px-2.5 py-1.5 text-[11px] text-amber-200">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                Sparse keyframes on {sparseGapTrackIds.join(', ')}: intermediate
                interpolation is not fabricated in MVP.
              </span>
            </div>
          )}

          {/* Selected cuboid deep-inspection card (CVAT Standard 3D card style) */}
          {selectedCuboid && (
            <div className="border-b border-sky-500/40 bg-sky-950/30 p-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-full"
                    style={{
                      backgroundColor:
                        colorBy === 'track'
                          ? colorForTrack(selectedCuboid.trackId)
                          : colorForClass(selectedCuboid.label),
                    }}
                  />
                  <span className="font-semibold text-sky-100">
                    {selectedCuboid.label}
                  </span>
                  <span className="rounded bg-slate-950/80 px-1.5 py-0.5 font-mono text-[10px] text-sky-300">
                    {selectedCuboid.trackId}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onFocusSelected}
                  title="Center 3D camera on this cuboid"
                  className="flex items-center gap-1 rounded border border-sky-500/40 bg-sky-900/40 px-1.5 py-0.5 text-[10px] text-sky-200 hover:bg-sky-800/60"
                >
                  <Crosshair className="h-3 w-3" />
                  Focus
                </button>
              </div>

              {/* L / W / H full extents row (mirrors CVAT cuboid details) */}
              <div className="mt-2.5 grid grid-cols-3 gap-1.5 font-mono text-[11px]">
                {(
                  [
                    ['L', selectedCuboid.size[0]],
                    ['W', selectedCuboid.size[1]],
                    ['H', selectedCuboid.size[2]],
                  ] as const
                ).map(([dim, val]) => (
                  <div
                    key={dim}
                    className="rounded border border-slate-800 bg-slate-950/90 px-2 py-1"
                  >
                    <span className="text-slate-400">{dim}: </span>
                    <span className="text-slate-100">{val.toFixed(2)}m</span>
                  </div>
                ))}
              </div>

              <div className="mt-2 grid grid-cols-2 gap-x-2 gap-y-1 font-mono text-[10px] text-slate-300">
                <div>
                  Centre:{' '}
                  <span className="text-slate-100">
                    ({selectedCuboid.position[0].toFixed(2)},{' '}
                    {selectedCuboid.position[1].toFixed(2)},{' '}
                    {selectedCuboid.position[2].toFixed(2)})
                  </span>
                </div>
                <div>
                  Range:{' '}
                  <span className="text-slate-100">
                    {Math.hypot(
                      selectedCuboid.position[0],
                      selectedCuboid.position[1]
                    ).toFixed(1)}{' '}
                    m
                  </span>
                </div>
                <div>
                  Yaw:{' '}
                  <span className="text-slate-100">
                    {selectedCuboid.yaw.toFixed(3)} rad (
                    {((selectedCuboid.yaw * 180) / Math.PI).toFixed(1)}°)
                  </span>
                </div>
                <div>
                  Points in box:{' '}
                  <span className="text-emerald-300 font-semibold">
                    {enclosedPointCount ?? '—'}
                  </span>
                </div>
                <div>
                  Source: <span className="text-slate-100">{selectedCuboid.source}</span>
                </div>
                <div>
                  Track:{' '}
                  <span className="text-slate-100">
                    {selectedTrackMeta?.dense ? 'dense' : 'sparse'}
                  </span>
                </div>
              </div>

              <div className="mt-2 rounded bg-slate-950/75 px-2 py-1 text-[10px] text-slate-400">
                Confidence score: <strong className="text-slate-300">unavailable</strong>{' '}
                (default <code>lidar3d</code> emits no track score)
              </div>

              {selectedCuboid.note && (
                <div className="mt-1.5 rounded border border-amber-500/30 bg-amber-950/50 px-2 py-1 text-[10px] text-amber-200">
                  {selectedCuboid.note}
                </div>
              )}
            </div>
          )}

          {/* Object list */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-800/70">
            {sortedCuboids.length === 0 ? (
              <div className="p-5 text-center text-slate-400">
                No active 3D cuboids on this frame.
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
                    className={`flex cursor-pointer items-center justify-between px-3 py-2 transition-colors ${
                      isSelected
                        ? 'bg-sky-500/15 text-sky-100'
                        : 'hover:bg-slate-800/60 text-slate-200'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm"
                          style={{ backgroundColor: swatch }}
                        />
                        <span className="font-medium truncate">{cuboid.label}</span>
                        <span className="font-mono text-[10px] text-slate-400">
                          {cuboid.trackId}
                        </span>
                      </div>
                      <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                        {cuboid.size[0].toFixed(1)}×{cuboid.size[1].toFixed(1)}×
                        {cuboid.size[2].toFixed(1)}m · {dist.toFixed(1)}m ·{' '}
                        {((cuboid.yaw * 180) / Math.PI).toFixed(0)}°
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleTrackHidden(cuboid.trackId);
                      }}
                      title={isHidden ? 'Show cuboid' : 'Hide cuboid'}
                      className="ml-2 rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                    >
                      {isHidden ? (
                        <EyeOff className="h-3.5 w-3.5 text-slate-500" />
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
        <div className="flex-1 space-y-4 overflow-y-auto p-3">
          <div>
            <label
              htmlFor="dataset-select"
              className="block text-[11px] font-medium text-slate-300"
            >
              Point-cloud dataset ({apiMode === 'mock' ? 'Synthetic' : 'Local allowlist'})
            </label>
            <select
              id="dataset-select"
              value={selectedDatasetId}
              onChange={(e) => onSelectDataset(e.target.value)}
              className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100"
            >
              {datasets.length === 0 && (
                <option value="">No datasets available</option>
              )}
              {datasets.map((ds) => (
                <option key={ds.id} value={ds.id}>
                  {ds.name} ({ds.frameCount}f · {ds.provenance})
                </option>
              ))}
            </select>
            {datasets.find((d) => d.id === selectedDatasetId)?.description && (
              <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
                {datasets.find((d) => d.id === selectedDatasetId)?.description}
              </p>
            )}
          </div>

          <div className="space-y-2.5 rounded border border-slate-800 bg-slate-950/70 p-2.5">
            <div className="flex items-center gap-1.5 font-medium text-slate-200">
              <Sliders className="h-3.5 w-3.5 text-sky-400" />
              <span>lidar3d options</span>
            </div>

            <div className="flex items-center justify-between">
              <label htmlFor="min-boxes" className="text-[11px] text-slate-300">
                Min boxes per track (<code>--lidar-min-boxes</code>)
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
                className="w-16 rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-right font-mono text-xs"
              />
            </div>

            <div className="flex items-center justify-between">
              <label htmlFor="frame-limit" className="text-[11px] text-slate-300">
                Frame limit (<code>--limit</code>, blank = all)
              </label>
              <input
                id="frame-limit"
                type="number"
                min={1}
                max={500}
                placeholder="all"
                value={runOptions.limit ?? ''}
                onChange={(e) => {
                  const raw = e.target.value.trim();
                  onUpdateRunOptions({
                    limit: raw ? Math.max(1, Number(raw)) : undefined,
                  });
                }}
                className="w-16 rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-right font-mono text-xs"
              />
            </div>

            <label className="flex items-center justify-between pt-1 text-[11px] text-slate-300">
              <span>PointPillars second-opinion judge</span>
              <input
                type="checkbox"
                checked={runOptions.lidarJudge}
                onChange={(e) =>
                  onUpdateRunOptions({ lidarJudge: e.target.checked })
                }
                className="accent-sky-400"
              />
            </label>
          </div>

          <button
            type="button"
            onClick={onTriggerDryRun}
            disabled={
              runState === 'running' ||
              runState === 'queued' ||
              !selectedDatasetId
            }
            className="flex w-full items-center justify-center gap-1.5 rounded bg-sky-600 py-2 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-45"
          >
            <Play className="h-3.5 w-3.5" />
            {runState === 'running' ? 'Dry-run in progress...' : 'Start Dry-Run'}
          </button>

          {result && (
            <div className="rounded border border-slate-800 bg-slate-950/70 p-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-medium text-slate-300">Track totals</span>
                <span className="font-mono text-[10px] text-slate-400">
                  provenance: {result.provenance}
                </span>
              </div>
              {Object.entries(result.totals).map(([cls, count]) => (
                <div
                  key={cls}
                  className="flex items-center justify-between font-mono text-[11px]"
                >
                  <span className="text-slate-300">{cls}</span>
                  <span className="text-slate-100">{count}</span>
                </div>
              ))}
            </div>
          )}

          <div className="rounded border border-slate-800/80 bg-slate-950/50 p-2.5 text-[11px] leading-relaxed text-slate-400">
            <strong>Contract note:</strong> Shared types are{' '}
            <code>provisional-0.1</code> pending Developer B’s{' '}
            <code>docs/API_CONTRACT.md</code>. Real runs show indeterminate
            progress and live worker logs rather than fabricated percentages.
          </div>
        </div>
      )}

      {tab === 'appearance' && (
        <div className="flex-1 space-y-4 overflow-y-auto p-3">
          <div>
            <div className="mb-1.5 text-[11px] font-medium text-slate-300">
              Color cuboids by
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(['label', 'track'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onSetColorBy(mode)}
                  className={`rounded border py-1.5 text-xs font-medium capitalize ${
                    colorBy === mode
                      ? 'border-sky-500/60 bg-sky-950/70 text-sky-200'
                      : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-[11px] font-medium text-slate-300">
              Color LiDAR points by
            </div>
            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  ['height', 'Height Z'],
                  ['intensity', 'Intensity'],
                  ['flat', 'Flat'],
                ] as const
              ).map(([mode, title]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onSetPointColorMode(mode)}
                  className={`rounded border py-1 text-[11px] font-medium ${
                    pointColorMode === mode
                      ? 'border-sky-500/60 bg-sky-950/70 text-sky-200'
                      : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {title}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>Point size</span>
              <span className="font-mono">{pointSize.toFixed(1)} px</span>
            </div>
            <input
              aria-label="Point size"
              type="range"
              min={1}
              max={5}
              step={0.2}
              value={pointSize}
              onChange={(e) => onSetPointSize(Number(e.target.value))}
              className="mt-1 w-full accent-sky-400"
            />
          </div>

          <div>
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>Cuboid fill opacity</span>
              <span className="font-mono">{Math.round(fillOpacity * 100)}%</span>
            </div>
            <input
              aria-label="Cuboid fill opacity"
              type="range"
              min={0}
              max={0.6}
              step={0.02}
              value={fillOpacity}
              onChange={(e) => onSetFillOpacity(Number(e.target.value))}
              className="mt-1 w-full accent-sky-400"
            />
          </div>

          <div>
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>Selected cuboid opacity</span>
              <span className="font-mono">
                {Math.round(selectedOpacity * 100)}%
              </span>
            </div>
            <input
              aria-label="Selected cuboid opacity"
              type="range"
              min={0.1}
              max={0.75}
              step={0.02}
              value={selectedOpacity}
              onChange={(e) => onSetSelectedOpacity(Number(e.target.value))}
              className="mt-1 w-full accent-sky-400"
            />
          </div>

          <div className="space-y-2 border-t border-slate-800 pt-3 text-[11px] text-slate-300">
            <label className="flex items-center justify-between">
              <span>Outlined cuboid borders</span>
              <input
                type="checkbox"
                checked={showBorders}
                onChange={(e) => onSetShowBorders(e.target.checked)}
                className="accent-sky-400"
              />
            </label>
            <label className="flex items-center justify-between">
              <span>Cuboid heading orientation</span>
              <input
                type="checkbox"
                checked={showOrientation}
                onChange={(e) => onSetShowOrientation(e.target.checked)}
                className="accent-sky-400"
              />
            </label>
            <label className="flex items-center justify-between">
              <span>10/25/50m range rings & sensor axes</span>
              <input
                type="checkbox"
                checked={showGridAndAxes}
                onChange={(e) => onSetShowGridAndAxes(e.target.checked)}
                className="accent-sky-400"
              />
            </label>
          </div>
        </div>
      )}
    </aside>
  );
}
