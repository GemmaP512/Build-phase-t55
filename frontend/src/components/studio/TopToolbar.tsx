import { demoAnnotationRun, demoModelLabel, demoSceneId } from '../../lib/demoScene';
import { AboutPanel } from './AboutPanel';
import { useStudioStore } from '../../store/studioStore';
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
import { localApiAvailable, type ApiAdapterMode } from '../../api/lidarApi';
import type { LidarFrameMeta, Provenance, RunLifecycleState } from '../../types/lidar';

interface TopToolbarProps {
  shortcuts: React.ReactNode;
  localFile: string | null;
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
  onAutoAnnotate: () => void;
}

export function TopToolbar({
  shortcuts,
  localFile,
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
  onAutoAnnotate,
}: TopToolbarProps) {
  const demo = useStudioStore(s => s.activeRunId === demoSceneId);
  const loaded = useStudioStore(s => demo && s.runProgress?.runId === demoAnnotationRun && s.runProgress.state === 'done');
  const maxFrame = Math.max(0, frames.length - 1);
  const currentMeta = frames[currentFrameIndex] ?? null;
  const isRunning = runState === 'running' || runState === 'queued';
  // The static web deployment has no backend, so Local API mode is offered only where one can exist.
  const showLocalApi = localApiAvailable() || apiMode === 'real';

  const navBtn =
    'flex h-7 w-7 items-center justify-center rounded-md text-[#9ca4b3] transition-colors hover:bg-white/[0.07] hover:text-[#edf0f5] disabled:opacity-30 disabled:hover:bg-transparent';

  return (
    <header className="studio-panel flex flex-wrap items-center justify-between gap-4 px-3.5 py-2">
      {/* Left: Brand identity, mode selector, and calm provenance pill */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#5b8def]/15 border border-[#5b8def]/30 text-[11px] font-semibold text-[#8fb4ff]">
            3D
          </div>
          <div className="leading-tight">
            <div className="text-[13px] font-semibold tracking-[-0.01em] text-[#edf0f5]">
              LiDAR Studio
            </div>
            <div className="max-w-[26rem] truncate text-[11px] text-[#6e7787]" title={demo ? demoModelLabel : undefined}>
              {demo ? demoModelLabel : 'auto-annotate · lidar3d'}
            </div>
          </div>
        </div>

        <div className="h-5 w-px bg-white/[0.08]" />

        <div
          role="group"
          aria-label="Data source mode"
          className="flex items-center rounded-lg bg-[#0c0e12] p-0.5 border border-white/[0.07] text-[11px]"
        >
          <button type="button" className="rounded-md px-2.5 py-1 text-teal-300 hover:bg-white/10"
            aria-pressed={demo}
            disabled={demo}
            onClick={() => void useStudioStore.getState().openDemo()}>nuScenes demo</button>
          <button
            type="button"
            onClick={() => onChangeApiMode('mock')}
            className={`rounded-md px-2.5 py-1 font-medium transition-all ${
              !localFile && apiMode === 'mock'
                ? 'bg-[#232834] text-[#edf0f5] shadow-sm'
                : 'text-[#8791a3] hover:text-[#edf0f5]'
            }`}
          >
            Mock
          </button>
          {showLocalApi && <button
            type="button"
            title="Needs the backend running on this machine"
            onClick={() => onChangeApiMode('real')}
            className={`rounded-md px-2.5 py-1 font-medium transition-all ${
              !localFile && apiMode === 'real'
                ? 'bg-[#232834] text-[#edf0f5] shadow-sm'
                : 'text-[#8791a3] hover:text-[#edf0f5]'
            }`}
          >
            Local API
          </button>}
        </div>

        {provenance === 'mock' ? (
          <span
            role="status"
            title="Synthetic procedural point clouds and cuboids — not real model output. Push is disabled."
            className="inline-flex items-center gap-1.5 rounded-full border border-[#e2a856]/25 bg-[#e2a856]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#e6b973]"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[#e2a856]" />
            Mock preview · synthetic data
          </span>
        ) : (
          <span
            role="status"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#4ec990]/25 bg-[#4ec990]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#6dd6a5]"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[#4ec990]" />
            {demo ? 'scene-0103 · frames 1-32 of 40' : localFile ? 'Local file' : 'Local engine'}
          </span>
        )}
      </div>

      {/* Center: Unified frame navigation & sequence scrubber */}
      <div className="flex flex-1 max-w-xl items-center gap-2 rounded-lg bg-[#0c0e12]/90 border border-white/[0.06] px-2.5 py-1">
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => onSetFrame(0)}
            disabled={frames.length === 0 || currentFrameIndex === 0}
            title="First frame"
            className={navBtn}
          >
            <SkipBack className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onSetFrame(currentFrameIndex - 5)}
            disabled={frames.length === 0 || currentFrameIndex === 0}
            title="Back 5 frames (A)"
            className={navBtn}
          >
            <ChevronsLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onSetFrame(currentFrameIndex - 1)}
            disabled={frames.length === 0 || currentFrameIndex === 0}
            title="Previous frame (D / ←)"
            className={navBtn}
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            disabled={frames.length <= 1}
            title={isPlaying ? 'Pause sequence (Space)' : 'Play sequence (Space)'}
            className="mx-0.5 flex h-7 w-7 items-center justify-center rounded-md bg-[#5b8def]/18 text-[#8fb4ff] transition-colors hover:bg-[#5b8def]/28 disabled:opacity-30"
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
            title="Next frame (F / →)"
            className={navBtn}
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onSetFrame(currentFrameIndex + 5)}
            disabled={frames.length === 0 || currentFrameIndex >= maxFrame}
            title="Forward 5 frames (S)"
            className={navBtn}
          >
            <ChevronsRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onSetFrame(maxFrame)}
            disabled={frames.length === 0 || currentFrameIndex >= maxFrame}
            title="Last frame"
            className={navBtn}
          >
            <SkipForward className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mx-1.5 flex flex-1 flex-col">
          <input
            aria-label="Frame timeline scrubber"
            type="range"
            min={0}
            max={maxFrame}
            value={Math.min(currentFrameIndex, maxFrame)}
            disabled={frames.length <= 1}
            onChange={(e) => onSetFrame(Number(e.target.value))}
            className="studio-range h-1 w-full"
          />
          <div className="mt-1 flex items-center justify-between text-[10px] text-[#7c8596] tabular-nums">
            <span className="truncate max-w-[200px]">
              {currentMeta ? currentMeta.name : 'No sweep loaded'}
            </span>
            <span>
              {pointCount.toLocaleString()} pts · {activeCuboidCount} objects
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 pl-1">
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
            className="studio-input h-6 w-12 px-1.5 text-center text-[11px] tabular-nums"
          />
          <span className="text-[11px] text-[#6e7787] tabular-nums">
            / {maxFrame}
          </span>
        </div>
      </div>

      {/* Right: Primary dry-run action & clearly disabled CVAT push */}
      <div className="flex items-center gap-2">
        <AboutPanel />
        {shortcuts}
        <button
          type="button"
          onClick={onAutoAnnotate}
          title={demo ? `Load prelabels precomputed by ${demoModelLabel} for frames 1-32 of scene-0103. No inference runs in the browser.` : 'Run the connected LiDAR model'}
          disabled={isRunning || loaded || (!demo && (apiMode !== 'real' || !!localFile))}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#5b8def] px-3.5 text-xs font-medium text-white shadow-sm transition-colors hover:bg-[#6f9cf4] disabled:opacity-45"
        >
          <Sparkles className="h-3.5 w-3.5" />
          {loaded ? 'Prelabels loaded' : isRunning ? (demo ? 'Loading annotations…' : 'Annotating…') : 'Auto-Annotate'}
        </button>

        <button
          type="button"
          disabled
          title={demo ? 'Push is disabled in this web demo.' : apiMode === 'mock' ? 'Push to CVAT is disabled in mock mode and gated until local CVAT write flow is approved.' : 'Push to CVAT is gated until local CVAT write flow is approved.'}
          className="inline-flex h-8 cursor-not-allowed items-center gap-1.5 rounded-lg border border-white/[0.07] bg-white/[0.02] px-3 text-xs font-medium text-[#6e7787]"
        >
          <Lock className="h-3 w-3 opacity-75" />
          Push
        </button>
      </div>
    </header>
  );
}
