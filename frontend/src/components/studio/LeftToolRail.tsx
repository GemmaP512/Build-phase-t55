import {
  Camera,
  Compass,
  Crosshair,
  Grid,
  Layers,
  Palette,
  RotateCcw,
  Terminal,
} from 'lucide-react';
import type { PointColorMode } from '../../lib/lidarGeometry';

interface LeftToolRailProps {
  hasSelection: boolean;
  pointColorMode: PointColorMode;
  showGridAndAxes: boolean;
  showOrthoStrip: boolean;
  showCameraPanel: boolean;
  showLogDrawer: boolean;
  onResetCamera: () => void;
  onFocusSelected: () => void;
  onTopDownCamera: () => void;
  onCyclePointColor: () => void;
  onToggleGridAndAxes: () => void;
  onToggleOrthoStrip: () => void;
  onToggleCameraPanel: () => void;
  onToggleLogDrawer: () => void;
}

export function LeftToolRail({
  hasSelection,
  pointColorMode,
  showGridAndAxes,
  showOrthoStrip,
  showCameraPanel,
  showLogDrawer,
  onResetCamera,
  onFocusSelected,
  onTopDownCamera,
  onCyclePointColor,
  onToggleGridAndAxes,
  onToggleOrthoStrip,
  onToggleCameraPanel,
  onToggleLogDrawer,
}: LeftToolRailProps) {
  const btnBase =
    'flex h-8 w-8 items-center justify-center rounded border transition-colors';
  const inactive =
    'border-transparent text-slate-400 hover:border-slate-700 hover:bg-slate-800 hover:text-slate-100';
  const active = 'border-sky-500/50 bg-sky-950/70 text-sky-300';

  return (
    <nav
      aria-label="3D viewport tools"
      className="flex w-11 shrink-0 flex-col items-center gap-1.5 border-r border-slate-800 bg-slate-900 py-2.5"
    >
      <button
        type="button"
        onClick={onResetCamera}
        title="Reset perspective camera (R)"
        className={`${btnBase} ${inactive}`}
      >
        <RotateCcw className="h-4 w-4" />
      </button>

      <button
        type="button"
        onClick={onFocusSelected}
        disabled={!hasSelection}
        title="Focus selected cuboid (F)"
        className={`${btnBase} ${inactive} disabled:opacity-30`}
      >
        <Crosshair className="h-4 w-4" />
      </button>

      <button
        type="button"
        onClick={onTopDownCamera}
        title="Snap perspective to Bird's-Eye View (T)"
        className={`${btnBase} ${inactive}`}
      >
        <Compass className="h-4 w-4" />
      </button>

      <div className="my-1 h-px w-6 bg-slate-800" />

      <button
        type="button"
        onClick={onCyclePointColor}
        title={`Point coloring: ${pointColorMode} (click to cycle Height / Intensity / Flat)`}
        className={`${btnBase} ${active}`}
      >
        <Palette className="h-4 w-4" />
      </button>

      <button
        type="button"
        onClick={onToggleGridAndAxes}
        title="Toggle 10/25/50m range rings & LiDAR axes"
        className={`${btnBase} ${showGridAndAxes ? active : inactive}`}
      >
        <Grid className="h-4 w-4" />
      </button>

      <button
        type="button"
        onClick={onToggleOrthoStrip}
        title="Toggle Top / Side / Front orthographic views"
        className={`${btnBase} ${showOrthoStrip ? active : inactive}`}
      >
        <Layers className="h-4 w-4" />
      </button>

      <button
        type="button"
        onClick={onToggleCameraPanel}
        title="Toggle RGB camera reference panel"
        className={`${btnBase} ${showCameraPanel ? active : inactive}`}
      >
        <Camera className="h-4 w-4" />
      </button>

      <div className="mt-auto" />

      <button
        type="button"
        onClick={onToggleLogDrawer}
        title="Toggle run status & logs console"
        className={`${btnBase} ${showLogDrawer ? active : inactive}`}
      >
        <Terminal className="h-4 w-4" />
      </button>
    </nav>
  );
}
