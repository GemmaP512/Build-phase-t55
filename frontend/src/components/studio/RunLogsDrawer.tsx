import { AlertCircle, ChevronDown, Loader2, Terminal } from 'lucide-react';
import type { LidarRunProgress } from '../../types/lidar';

interface RunLogsDrawerProps {
  progress: LidarRunProgress | null;
  warnings: string[];
  onClose: () => void;
}

export function RunLogsDrawer({
  progress,
  warnings,
  onClose,
}: RunLogsDrawerProps) {
  const isRunning =
    progress?.state === 'running' || progress?.state === 'queued';

  return (
    <section
      aria-label="Run status and logs"
      className="studio-panel flex h-36 shrink-0 flex-col overflow-hidden text-xs"
    >
      <div className="flex items-center justify-between border-b border-white/[0.06] px-3.5 py-2">
        <div className="flex items-center gap-2.5">
          <Terminal className="h-3.5 w-3.5 text-[#8fb4ff]" />
          <span className="font-medium text-[#edf0f5]">Run activity</span>
          {progress && (
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-medium capitalize ${
                progress.state === 'done'
                  ? 'bg-[#4ec990]/15 text-[#6dd6a5]'
                  : progress.state === 'error'
                    ? 'bg-rose-500/15 text-rose-300'
                    : 'bg-[#5b8def]/18 text-[#8fb4ff]'
              }`}
            >
              {progress.state} · {progress.provenance === 'mock' ? 'synthetic' : 'real'}
            </span>
          )}
          {isRunning && (
            <span className="flex items-center gap-1.5 text-[11px] text-[#8fb4ff]">
              <Loader2 className="h-3 w-3 animate-spin" />
              {progress?.step ?? 'Running dry-run…'}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] text-[#8791a3] transition-colors hover:bg-white/[0.06] hover:text-[#edf0f5]"
        >
          Hide
          <ChevronDown className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Indeterminate progress indicator when running */}
      {isRunning && (
        <div className="h-0.5 w-full overflow-hidden bg-white/[0.04]">
          <div className="h-full w-1/3 animate-pulse bg-[#5b8def]" />
        </div>
      )}

      <div className="flex-1 overflow-y-auto bg-[#0b0d11] px-3.5 py-2 font-mono text-[11px] space-y-1">
        {warnings.map((w, i) => (
          <div key={i} className="flex items-start gap-1.5 text-[#e6b973]">
            <AlertCircle className="mt-0.5 h-3 w-3 shrink-0" />
            <span>{w}</span>
          </div>
        ))}
        {progress?.log.map((entry, idx) => (
          <div key={idx} className="text-[#b8c0ce]">
            <span className="text-[#60697a]">
              {new Date(entry.t).toLocaleTimeString()}
            </span>{' '}
            {entry.line}
          </div>
        ))}
        {!progress && warnings.length === 0 && (
          <div className="text-[#6e7787]">
            No run logs yet. Start a dry-run to inspect worker output.
          </div>
        )}
      </div>
    </section>
  );
}
