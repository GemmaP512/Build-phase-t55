import { useEffect, useState } from 'react';
import { demoSceneId } from '../../lib/demoScene';

// [frame score, IoU, IoU after point fit, distance] for each matched pair.
type Pair = [number | null, number, number, number];

interface Props {
  pointFit: boolean;
  /** False when the current filters change the box set, since the pairs are precomputed. */
  followsFilters: boolean;
}

export function DemoBenchmark({ pointFit, followsFilters }: Props) {
  const [rows, setRows] = useState<Pair[]>();
  useEffect(() => {
    const controller = new AbortController();
    fetch(import.meta.env.BASE_URL + demoSceneId + '/evaluation.json', { signal: controller.signal })
      .then(response => response.ok ? response.json() : Promise.reject())
      .then(setRows)
      .catch(() => { if (!controller.signal.aborted) setRows([]); });
    return () => controller.abort();
  }, []);
  if (!rows) return null;
  if (!rows.length) return <span>Scene-0103 IoU unavailable</span>;
  const mean = (column: 1 | 2) => (rows.reduce((sum, p) => sum + p[column], 0) / rows.length).toFixed(4);
  return <span className="rounded-md border border-slate-700 px-2 py-0.5 tabular-nums text-slate-300"
    title={'Precomputed mean 3D IoU over frames 1-32: one-to-one overlapping matches of the same class between the prelabels ' +
      'and nuScenes ground truth, before → after point fit. Excludes manual edits and unmatched boxes. ' +
      "One scene of this demo, not the tool's benchmark (see About). At the tool's floors no track of this scene is dropped."}>
    Scene-0103 IoU vs nuScenes ground truth (this demo only) · {rows.length} pairs{' '}
    <b className={!pointFit ? 'text-teal-200' : ''}>{mean(1)}</b> → <b className={pointFit ? 'text-teal-200' : ''}>{mean(2)} point fit</b>
    {!followsFilters && <span className="text-amber-200"> · not recomputed for the current filters</span>}
  </span>;
}
