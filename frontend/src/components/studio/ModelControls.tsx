import { floorFor, type ModelOptions } from '../../lib/modelOptions';
import { useStudioStore } from '../../store/studioStore';

interface Props {
  options: ModelOptions;
  setOptions: (options: ModelOptions) => void;
  removed: number;
  droppedTracks: number;
  hidden: number;
  adjusted: number;
  demo: boolean;
}

const floorText = (shift: number) =>
  `vehicle ${floorFor('Car', shift)?.toFixed(2)} · ped ${floorFor('Pedestrian', shift)?.toFixed(2)} · ` +
  `two-wheel ${floorFor('Two_wheels', shift)?.toFixed(2)} · barrier ${floorFor('Barrier', shift)?.toFixed(2)}`;

export function ModelControls({ options, setOptions, removed, droppedTracks, hidden, adjusted, demo }: Props) {
  const available = useStudioStore(s => s.result?.tracks.some(track =>
    track.keyframes.some(key => key.cuboid.confidence !== undefined || key.cuboid.trackConfidence !== undefined)));
  if (!demo && !available) return null;
  const shift = options.floorShift;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums accent-teal-300">
      <div>
        <label className="flex items-center gap-2"
          title="Keeps or drops whole tracks on their best score, like the tool. Boxes with no detection on their frame stay in a kept track.">
          <input type="checkbox" checked={options.filtering}
            onChange={e => setOptions({ ...options, filtering: e.target.checked })}/>
          Track floors {shift === 0 ? '(tool)' : <b className="text-amber-200">{shift > 0 ? '+' : ''}{shift.toFixed(2)}</b>}
        </label>
        <input aria-label="Move all track floors together" className="mt-1 block h-2 w-36" type="range" min="-0.3" max="0.3" step="0.01"
          value={shift} onChange={e => setOptions({ ...options, filtering: true, floorShift: Number(e.target.value) })}
          onDoubleClick={() => setOptions({ ...options, floorShift: 0 })}
          title="Moves every class floor by the same amount. Double-click to return to the tool's floors."/>
        <div className="mt-1 text-[10px] text-slate-400">{floorText(shift)}</div>
      </div>
      <label className="flex items-center gap-2" title="Hides the boxes CVAT interpolates between keyframes. Keyframes stay.">
        <input type="checkbox" checked={options.hideInterpolated}
          onChange={e => setOptions({ ...options, hideInterpolated: e.target.checked })}/>
        Hide interpolated (CVAT)
      </label>
      <div>
        <label className="flex items-center gap-2"
          title="Experimental: refits each box to the points of its frame. Off by default.">
          <input type="checkbox" checked={options.pointFit}
            onChange={e => setOptions({ ...options, pointFit: e.target.checked })}/>
          Point fit (experimental)
        </label>
        {demo && <div className="mt-1 text-[10px] text-amber-200/80">Lowered IoU on scene-0103 (0.5929 to 0.5902)</div>}
      </div>
      <div className="text-[10px] text-slate-400">
        {available
          ? `${droppedTracks} tracks · ${removed} boxes filtered · ${hidden} hidden · ${adjusted} fitted`
          : 'Apply on Auto-Annotate'}
      </div>
    </div>
  );
}
