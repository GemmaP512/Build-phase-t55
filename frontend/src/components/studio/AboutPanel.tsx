import { Info, X } from 'lucide-react';
import { useMemo, useRef } from 'react';
import { demoModelLabel, demoSceneId } from '../../lib/demoScene';
import { useStudioStore } from '../../store/studioStore';

// Measured on the nuScenes val test half, by replay with a model of an annotator (not timed people).
const measured = [
  ['Per-track correction actions', '28,928', '32,286', '−10.4%'],
  ['Frame-level cost', '33,830', '36,353', ''],
  ['Matched 3D IoU', '0.668', '0.625', ''],
  ['Overlapping track pairs', '17', '131', ''],
] as const;

export function AboutPanel() {
  const dialog = useRef<HTMLDialogElement>(null);
  const result = useStudioStore(s => s.result);
  // Count only the scene-0103 replay; other runs carry no sparse keyframes.
  const demo = useStudioStore(s => s.activeRunId === demoSceneId);
  const counts = useMemo(() => {
    let keyframes = 0, interpolated = 0, tracks = 0;
    for (const track of demo ? result?.tracks ?? [] : []) {
      if (track.source !== 'auto') continue;
      tracks++;
      for (const { outside, cuboid } of track.keyframes) {
        if (outside || cuboid.outside) continue;
        if (cuboid.sourceKeyframe === true) keyframes++;
        else if (cuboid.sourceKeyframe === false && cuboid.source === 'auto') interpolated++;
      }
    }
    return { keyframes, interpolated, tracks };
  }, [demo, result]);

  return <>
    <button type="button" aria-label="About this demo and the tool's results" title="About and results"
      onClick={() => { useStudioStore.getState().setIsPlaying(false); dialog.current?.showModal(); }}
      className="flex h-8 items-center gap-1 rounded-lg border border-white/10 px-2 text-xs text-slate-300 hover:text-teal-200">
      <Info size={16}/> About
    </button>
    <dialog ref={dialog} aria-label="About this demo" className="m-auto max-h-[90vh] w-[34rem] max-w-[95vw] overflow-y-auto rounded-xl border border-slate-700 bg-[#141e29] p-5 text-xs leading-relaxed text-slate-300 shadow-xl backdrop:bg-black/60">
      <header className="flex items-center justify-between text-sm font-semibold text-slate-100">About this demo
        <button aria-label="Close about" onClick={() => dialog.current?.close()}><X size={18}/></button>
      </header>

      <section className="mt-4">
        <h3 className="mb-1 font-semibold text-teal-300">Tool results (measured)</h3>
        <p className="text-slate-400">
          nuScenes val test half, scored by replay with a model of an annotator, not timed people.
          auto-annotate lidar3d --lidar-bevfusion against the default tool:
        </p>
        <table className="mt-2 w-full tabular-nums">
          <thead className="text-left text-[10px] text-slate-400">
            <tr><th className="font-normal">Measure</th><th className="font-normal">--lidar-bevfusion</th><th className="font-normal">Default tool</th><th/></tr>
          </thead>
          <tbody>
            {measured.map(([name, ours, base, change]) => <tr key={name} className="border-t border-white/5">
              <td className="py-1">{name}</td><td className="text-slate-100">{ours}</td><td>{base}</td><td className="text-teal-200">{change}</td>
            </tr>)}
          </tbody>
        </table>
        <p className="mt-2">BEVFusion test mAP: <b className="text-slate-100">0.5469</b>.</p>
        <p className="mt-2">
          The tool keeps or drops whole tracks on their best score, with floors per class group: vehicle (Car, Truck, Bus,
          Trailer, Construction_vehicle) 0.55, Barrier 0.40, Pedestrian 0.45, Two_wheels 0.45. Ranges: vehicle 50 m,
          pedestrian and two_wheels 40 m, barrier 30 m.
        </p>
        <p className="mt-2 text-amber-200/90">Known limit: long trucks. The tool leaves them for the annotator.</p>
      </section>

      <section className="mt-4 rounded-lg border border-white/10 p-3">
        <h3 className="mb-1 font-semibold text-sky-300">This demo</h3>
        <p>Boxes: {demoModelLabel}, precomputed. No inference runs in the browser.</p>
        <p className="mt-1">
          It shows frames 1-32 of scene-0103's 40 keyframes, which hold 64 of the run's 69 tracks. The scene-0103 IoU in
          the workspace is one scene of this demo and is not the tool's benchmark above.
        </p>
        {demo && <p className="mt-1 tabular-nums">
          {counts.tracks
            ? <>Loaded: {counts.tracks} tracks, {counts.keyframes} keyframe boxes, {counts.interpolated} interpolated (CVAT) boxes.</>
            : 'Run Auto-Annotate to load the prelabels and count their keyframes.'}
        </p>}
        <p className="mt-1">
          Keyframes are sparse. CVAT interpolates centre and size linearly and yaw the short way round (checked on a
          local CVAT on 2026-12-10). Editing a box makes it a keyframe, and the interpolated boxes between it and the
          track's neighbouring keyframes are interpolated again the same way. Boxes after a track's last keyframe in
          these 32 frames are left as they are, because their next keyframe lies outside the demo.
        </p>
      </section>

      <p className="mt-4 text-[11px] text-slate-400">Data: nuScenes (Caesar et al., CVPR 2020), non-commercial use.</p>
    </dialog>
  </>;
}
