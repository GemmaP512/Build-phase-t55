import { useStudioStore } from '../../store/studioStore';
import {
  Box,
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
  drawClass: string;
  onDraw: () => void;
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
  drawClass, onDraw,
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
  const { drawingLabel, setDrawingLabel, pointCloud, isLoadingFrame } = useStudioStore();
  const btnBase =
    'flex h-8 w-8 items-center justify-center rounded-lg transition-colors';
  const inactive =
    'text-[#8791a3] hover:bg-white/[0.06] hover:text-[#edf0f5]';
  const active =
    'bg-[#5b8def]/18 text-[#8fb4ff] ring-1 ring-inset ring-[#5b8def]/30';

  return (
    <nav
      aria-label="3D viewport tools"
      className="studio-panel flex w-12 shrink-0 flex-col items-center gap-1.5 overflow-y-auto py-2.5 [&>button]:shrink-0"
    >
      <button type="button" aria-label={drawingLabel ? 'Cancel drawing' : 'Draw cuboid'}
        title={drawingLabel ? 'Cancel drawing (Esc)' : 'Draw cuboid (N) · ' + drawClass}
        aria-pressed={!!drawingLabel} disabled={!pointCloud || isLoadingFrame}
        className="flex h-12 w-10 flex-col items-center justify-center gap-1 rounded-lg bg-teal-400/10 text-[10px] text-teal-200 aria-pressed:bg-teal-200 aria-pressed:text-slate-950 disabled:opacity-40"
        onClick={() => {
          if (!drawingLabel) onDraw();
          setDrawingLabel(drawingLabel ? null : drawClass);
        }}>
        <Box size={19}/>{drawingLabel ? 'Cancel' : 'Draw'}
      </button>
      <button
        type="button"
        onClick={onResetCamera}
        title="Reset camera (R)"
        className={`${btnBase} ${inactive}`}
      >
        <RotateCcw className="h-4 w-4" />
      </button>

      <button
        type="button"
        onClick={onFocusSelected}
        disabled={!hasSelection}
        title="Focus selected object (Z)"
        className={`${btnBase} ${inactive} disabled:opacity-25 disabled:hover:bg-transparent`}
      >
        <Crosshair className="h-4 w-4" />
      </button>

      <button
        type="button"
        onClick={onTopDownCamera}
        title="Top-down view (T)"
        className={`${btnBase} ${inactive}`}
      >
        <Compass className="h-4 w-4" />
      </button>

      <div className="my-1.5 h-px w-6 bg-white/[0.08]" />

      <button
        type="button"
        onClick={onCyclePointColor}
        title={`Point shading: ${pointColorMode} (click to cycle)`}
        className={`${btnBase} ${active}`}
      >
        <Palette className="h-4 w-4" />
      </button>

      <button
        type="button"
        onClick={onToggleGridAndAxes}
        title="Toggle range rings & sensor axes"
        className={`${btnBase} ${showGridAndAxes ? active : inactive}`}
      >
        <Grid className="h-4 w-4" />
      </button>

      <button
        type="button"
        onClick={onToggleOrthoStrip}
        title="Toggle Top / Side / Front views"
        className={`${btnBase} ${showOrthoStrip ? active : inactive}`}
      >
        <Layers className="h-4 w-4" />
      </button>

      <button
        type="button"
        onClick={onToggleCameraPanel}
        title="Toggle camera reference panel"
        className={`${btnBase} ${showCameraPanel ? active : inactive}`}
      >
        <Camera className="h-4 w-4" />
      </button>

      <div className="mt-auto" />

      <button
        type="button"
        onClick={onToggleLogDrawer}
        title="Toggle run logs"
        className={`${btnBase} ${showLogDrawer ? active : inactive}`}
      >
        <Terminal className="h-4 w-4" />
      </button>
    </nav>
  );
}
