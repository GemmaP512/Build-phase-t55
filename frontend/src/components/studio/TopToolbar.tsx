import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Lock,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Sparkles,
} from 'lucide-react';
import type { ApiAdapterMode } from '../../api/lidarApi';
import type { LidarFrameMeta, Provenance, RunLifecycleState } from '../../types/lidar';

interface TopToolbarProps {
  apiMode: ApiAdapterMode;
  provenance: Provenance;
  runState: RunLifecycleState;
  frames: LidarFrameMeta[];
  currentFrameIndex: number;
  pointCount: number;
  activeCuboidCount: number;
  isPlaying: boolean;
  onChangeApiMode: (mode: ApiAdapterMode) => void;
  onSetFrame: (index: number) => void;
  onTogglePlay: () => void;
  onRunDryRun: () => void;
}

export function TopToolbar({
  apiMode,
  provenance,
  runState,
  frames,
  currentFrameIndex,
  pointCount,
  activeCuboidCount,
  isPlaying,
  onChangeApiMode,
  onSetFrame,
  onTogglePlay,
  onRunDryRun,
}: TopToolbarProps) {
  const maxFrame = Math.max(0, frames.length - 1);
  const currentMeta = frames[currentFrameIndex] ?? null;
  const isRunning = runState === 'running' || runState === 'queued';

  const navBtn =
    'flex h-7 w-7 items-center justify-center rounded border border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white disabled:opacity-35';

  return (
    <header className="flex flex-col border-b border-slate-800 bg-slate-900">
      {/* Persistent amber mock banner whenever synthetic/mock provenance is active */}
      {provenance === 'mock' && (
        <div
          role="status"
          className="flex items-center justify-between border-b border-amber-500/35 bg-amber-950/70 px-3.5 py-1 text-[11px] text-amber-200"
        >
          <span>
            <strong>MOCK DATA MODE:</strong> Displaying deterministic synthetic LiDAR
            sweeps and cuboids — not real CenterPoint / PointPillars inference output.
          </span>
          <span className="font-mono text-[10px] text-amber-300/90">
            CVAT Push disabled · Contract: provisional-0.1
          </span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2">
        {/* Left: Brand & Adapter switch */}
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-2">
            <span className="rounded bg-sky-500/15 px-2 py-0.5 font-mono text-xs font-bold tracking-tight text-sky-300 border border-sky-500/30">
              CVAT-3D
            </span>
            <div>
              <div className="text-xs font-semibold text-slate-100 leading-tight">
                auto-annotate Studio
              </div>
              <div className="font-mono text-[10px] text-slate-400 leading-tight">
                task: lidar3d · Standard 3D
              </div>
            </div>
          </div>

          <div
            role="group"
            aria-label="API adapter mode"
            className="ml-2 flex rounded border border-slate-800 bg-slate-950 p-0.5 text-[11px]"
          >
            <button
              type="button"
              onClick={() => onChangeApiMode('mock')}
              className={`rounded px-2 py-0.5 font-medium transition-colors ${
                apiMode === 'mock'
                  ? 'bg-amber-500/20 text-amber-200 border border-amber-500/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Mock (Synthetic)
            </button>
            <button
              type="button"
              onClick={() => onChangeApiMode('real')}
              className={`rounded px-2 py-0.5 font-medium transition-colors ${
                apiMode === 'real'
                  ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Local API
            </button>
          </div>
        </div>

        {/* Center: CVAT-inspired frame timeline transport */}
        <div className="flex flex-1 max-w-2xl items-center justify-center gap-1.5">
          <button
            type="button"
            onClick={() => onSetFrame(0)}
            disabled={frames.length === 0 || currentFrameIndex === 0}
            title="First frame (Home)"
            className={navBtn}
          >
            <SkipBack className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onSetFrame(currentFrameIndex - 5)}
            disabled={frames.length === 0 || currentFrameIndex === 0}
            title="Back 5 frames"
            className={navBtn}
          >
            <ChevronsLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onSetFrame(currentFrameIndex - 1)}
            disabled={frames.length === 0 || currentFrameIndex === 0}
            title="Previous frame (Left arrow)"
            className={navBtn}
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            disabled={frames.length <= 1}
            title={isPlaying ? 'Pause playback (Space)' : 'Play sequence (Space)'}
            className={`${navBtn} border-sky-500/40 text-sky-300`}
          >
            {isPlaying ? (
              <Pause className="h-3.5 w-3.5" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={() => onSetFrame(currentFrameIndex + 1)}
            disabled={frames.length === 0 || currentFrameIndex >= maxFrame}
            title="Next frame (Right arrow)"
            className={navBtn}
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onSetFrame(currentFrameIndex + 5)}
            disabled={frames.length === 0 || currentFrameIndex >= maxFrame}
            title="Forward 5 frames"
            className={navBtn}
          >
            <ChevronsRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onSetFrame(maxFrame)}
            disabled={frames.length === 0 || currentFrameIndex >= maxFrame}
            title="Last frame (End)"
            className={navBtn}
          >
            <SkipForward className="h-3.5 w-3.5" />
          </button>

          <div className="mx-2 flex flex-1 flex-col">
            <input
              aria-label="Frame timeline scrubber"
              type="range"
              min={0}
              max={maxFrame}
              value={Math.min(currentFrameIndex, maxFrame)}
              disabled={frames.length <= 1}
              onChange={(e) => onSetFrame(Number(e.target.value))}
              className="h-1.5 w-full cursor-pointer accent-sky-400"
            />
            <div className="mt-0.5 flex items-center justify-between font-mono text-[10px] text-slate-400">
              <span className="truncate max-w-[230px]">
                {currentMeta ? currentMeta.name : 'no sweep loaded'}
              </span>
              <span>
                {pointCount.toLocaleString()} pts · {activeCuboidCount} boxes
              </span>
            </div>
          </div>

          <input
            aria-label="Current frame index"
            type="number"
            min={0}
            max={maxFrame}
            value={currentFrameIndex}
            disabled={frames.length === 0}
            onChange={(e) => {
              const v = Number.parseInt(e.target.value, 10);
              if (!Number.isNaN(v)) onSetFrame(v);
            }}
            className="h-7 w-14 rounded border border-slate-700 bg-slate-950 px-1.5 text-center font-mono text-xs text-slate-100"
          />
          <span className="font-mono text-[11px] text-slate-400">
            / {maxFrame}
          </span>
        </div>

        {/* Right: Run dry-run & gated CVAT push */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onRunDryRun}
            disabled={isRunning}
            className="flex items-center gap-1.5 rounded border border-sky-500/60 bg-sky-600/90 px-3 py-1.5 text-xs font-medium text-white hover:bg-sky-500 disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {isRunning ? 'Running...' : 'Dry-Run lidar3d'}
          </button>

          <button
            type="button"
            disabled
            title="CVAT Push is disabled in Mock mode and deferred in MVP until local CVAT write flow is owner-approved."
            className="flex cursor-not-allowed items-center gap-1 rounded border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-500"
          >
            <Lock className="h-3 w-3" />
            Push to CVAT
          </button>
        </div>
      </div>
    </header>
  );
}
