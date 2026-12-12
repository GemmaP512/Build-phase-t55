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
      className="studio-panel flex w-72 shrink-0 flex-col overflow-hidden"
    >
      <div className="flex items-center justify-between border-b border-white/[0.06] px-3 py-2 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <span className="truncate font-medium text-[#edf0f5]">
            Camera reference
          </span>
          {cameras.length > 1 && (
            <select
              aria-label="Select reference camera"
              value={selectedIdx}
              onChange={(e) => setSelectedIdx(Number(e.target.value))}
              className="studio-input px-1.5 py-0.5 text-[11px]"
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
          title="Hide camera reference"
          className="rounded-md p-1 text-[#8791a3] transition-colors hover:bg-white/[0.06] hover:text-[#edf0f5]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex flex-1 flex-col justify-between p-3">
        {active?.imageUrl ? (
          <div className="space-y-2.5">
            <img
              src={active.imageUrl}
              alt={`Reference ${active.name}`}
              className="w-full rounded-lg border border-white/[0.08] bg-black object-contain"
            />
            <div className="flex items-start gap-2 rounded-lg border border-[#e2a856]/25 bg-[#e2a856]/10 p-2.5 text-[11px] leading-relaxed text-[#e6b973]">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                Visual reference only. Camera calibration is unavailable, so 3D
                boxes are not projected onto this image.
              </span>
            </div>
          </div>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center rounded-xl bg-[#0e1117] border border-white/[0.05] px-4 py-6 text-center">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-white/[0.04] border border-white/[0.06] text-[#7c8596]">
              <CameraOff className="h-4.5 w-4.5" />
            </div>
            <p className="text-xs font-medium text-[#d8dee9]">
              No camera frames attached
            </p>
            <p className="mt-1.5 text-[11px] leading-relaxed text-[#7c8596]">
              Offline and synthetic sweeps include LiDAR point clouds only.
              Camera-to-LiDAR calibration is also unavailable in this version.
            </p>
          </div>
        )}

        <div className="mt-3 flex items-center justify-between rounded-lg bg-[#0e1117] px-2.5 py-1.5 text-[11px]">
          <span className="text-[#6e7787]">Calibration</span>
          <span className="font-medium text-[#9ca4b3]">Unavailable</span>
        </div>
      </div>
    </aside>
  );
}
