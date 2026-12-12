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
      className="flex h-36 shrink-0 flex-col border-t border-slate-800 bg-slate-950 text-xs"
    >
      <div className="flex items-center justify-between border-b border-slate-800/90 bg-slate-900 px-3 py-1">
        <div className="flex items-center gap-2">
          <Terminal className="h-3.5 w-3.5 text-sky-400" />
          <span className="font-semibold text-slate-200">
            Run Status & Worker Logs
          </span>
          {progress && (
            <span
              className={`rounded px-1.5 py-0.5 font-mono text-[10px] uppercase ${
                progress.state === 'done'
                  ? 'bg-emerald-500/15 text-emerald-300'
                  : progress.state === 'error'
                    ? 'bg-red-500/20 text-red-300'
                    : 'bg-sky-500/20 text-sky-300'
              }`}
            >
              {progress.state} · {progress.provenance}
            </span>
          )}
          {isRunning && (
            <span className="flex items-center gap-1 text-[11px] text-sky-300">
              <Loader2 className="h-3 w-3 animate-spin" />
              {progress?.step ?? 'Running inference (indeterminate)...'}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-slate-400 hover:bg-slate-800 hover:text-slate-200"
        >
          Hide
          <ChevronDown className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Indeterminate progress indicator when running (never fabricated percentage) */}
      {isRunning && (
        <div className="h-0.5 w-full overflow-hidden bg-slate-900">
          <div className="h-full w-1/3 animate-pulse bg-sky-400" />
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-3 py-1.5 font-mono text-[11px] space-y-1">
        {warnings.map((w, i) => (
          <div key={i} className="flex items-start gap-1.5 text-amber-300">
            <AlertCircle className="mt-0.5 h-3 w-3 shrink-0" />
            <span>{w}</span>
          </div>
        ))}
        {progress?.log.map((entry, idx) => (
          <div key={idx} className="text-slate-300">
            <span className="text-slate-500">
              [{new Date(entry.t).toLocaleTimeString()}]
            </span>{' '}
            {entry.line}
          </div>
        ))}
        {!progress && warnings.length === 0 && (
          <div className="text-slate-500">
            No run logs yet. Start a dry-run to inspect worker output.
          </div>
        )}
      </div>
    </section>
  );
}
