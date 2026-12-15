import { useEffect, useState } from 'react';
import { demoSceneId } from '../../lib/demoScene';
import type { ModelOptions } from '../../lib/modelOptions';

type Pair = [number | null, number, number, number];

export function DemoBenchmark({ options }: { options: ModelOptions }) {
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
  if (!rows.length) return <span>IoU unavailable</span>;
  const pairs = rows.filter(([score, , , distance]) =>
    (!options.range || distance <= options.range) &&
    (!options.filtering || (score !== null && score >= options.threshold)));
  const mean = (column: 1 | 2) => (100 * pairs.reduce((sum, p) => sum + p[column], 0) / pairs.length).toFixed(2) + '%';
  return <span className="tabular-nums text-slate-300"
    title="Precomputed 3D IoU over 32 frames, before → after Smart Fit. Fixed one-to-one overlapping matches of the same class, with both original centres in range and subject to confidence filtering. Excludes manual edits and unmatched boxes.">
    Demo IoU · {pairs.length} pairs {pairs.length > 0 && <>
      <b className={!options.smartFit ? 'text-teal-200' : ''}>{mean(1)}</b> → <b className={options.smartFit ? 'text-teal-200' : ''}>{mean(2)} fit</b>
    </>}
  </span>;
}
