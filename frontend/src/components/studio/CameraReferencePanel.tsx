import { CameraOff, Info, X } from 'lucide-react';
import { useState } from 'react';
import type { CameraReferenceItem } from '../../types/lidar';

interface CameraReferencePanelProps {
  cameras: CameraReferenceItem[];
  onClose: () => void;
}

export function CameraReferencePanel({
  cameras,
  onClose,
}: CameraReferencePanelProps) {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const active = cameras[selectedIdx] ?? cameras[0] ?? null;

  return (
    <aside
      aria-label="Camera reference panel"
      className="flex w-72 shrink-0 flex-col border-l border-slate-800 bg-slate-900/95"
    >
      <div className="flex items-center justify-between border-b border-slate-800 px-3 py-1.5 text-xs">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-slate-200">
            {active?.name ?? 'rgb (camera context)'}
          </span>
          {cameras.length > 1 && (
            <select
              aria-label="Select reference camera"
              value={selectedIdx}
              onChange={(e) => setSelectedIdx(Number(e.target.value))}
              className="rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-[11px] text-slate-200"
            >
              {cameras.map((cam, idx) => (
                <option key={cam.name} value={idx}>
                  {cam.name}
                </option>
              ))}
            </select>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          title="Hide camera reference panel"
          className="rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex flex-1 flex-col justify-between p-3">
        {active?.imageUrl ? (
          <div className="space-y-2">
            <img
              src={active.imageUrl}
              alt={`Reference ${active.name}`}
              className="w-full rounded border border-slate-800 bg-black object-contain"
            />
            <div className="flex items-start gap-1.5 rounded border border-amber-500/30 bg-amber-950/40 p-2 text-[11px] text-amber-200">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                Unprojected context image only. Camera-to-LiDAR calibration is
                unavailable (<code>calibration: null</code>), so no 3D cuboid overlay
                is drawn.
              </span>
            </div>
          </div>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center rounded border border-dashed border-slate-800 bg-slate-950/60 p-4 text-center">
            <CameraOff className="mb-2 h-6 w-6 text-slate-500" />
            <p className="text-xs font-medium text-slate-300">
              No camera context image
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
              {active?.unavailableReason ??
                'Offline/mock point-cloud sweeps carry no attached RGB camera images.'}
            </p>
          </div>
        )}

        <div className="mt-2 border-t border-slate-800/80 pt-2 font-mono text-[10px] text-slate-400">
          Calibration status: <span className="text-slate-300">UNAVAILABLE (null)</span>
        </div>
      </div>
    </aside>
  );
}
