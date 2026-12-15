import type { ModelOptions } from '../../lib/modelOptions';
import { useStudioStore } from '../../store/studioStore';

interface Props {
  options: ModelOptions;
  setOptions: (options: ModelOptions) => void;
  removed: number;
  adjusted: number;
  demo: boolean;
}

export function ModelControls({ options, setOptions, removed, adjusted, demo }: Props) {
  const available = useStudioStore(s => s.result?.tracks.some(track =>
    track.keyframes.some(key => key.cuboid.confidence !== undefined)));
  if (!demo && !available) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums accent-teal-300">
      <div>
        <label className="flex items-center gap-2" title="Keep scored detections at or above threshold. Hide interpolated boxes.">
          <input type="checkbox" checked={options.filtering}
            onChange={e => setOptions({ ...options, filtering: e.target.checked })}/>
          Confidence <b className="text-teal-200">{options.threshold.toFixed(2)}</b>
        </label>
        <input aria-label="Confidence threshold" className="mt-1 block h-2 w-36" type="range" min="0" max="1" step="0.01"
          value={options.threshold} onChange={e => setOptions({ ...options, filtering: true, threshold: Number(e.target.value) })}/>
      </div>
      <div>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={options.smartFit}
            onChange={e => setOptions({ ...options, smartFit: e.target.checked })}/>
          Smart Fit
        </label>
        <div className="mt-1 text-[10px] text-slate-400">{available ? `${removed} filtered · ${adjusted} fitted` : 'Apply on Auto-Annotate'}</div>
      </div>
    </div>
  );
}
