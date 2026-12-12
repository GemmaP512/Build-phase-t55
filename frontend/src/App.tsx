import { useMemo, useState } from 'react';
import {
  PerspectiveViewport,
  type CameraCommand,
} from './components/viewer3d/PerspectiveViewport';
import { resolveFrameCuboids } from './lib/lidarGeometry';
import {
  buildSyntheticResult,
  generateSyntheticPointCloud,
  SYNTHETIC_DATASETS,
} from './mocks/syntheticLidar';

export default function App() {
  const [frameIndex, setFrameIndex] = useState(0);
  const [selectedTrackId, setSelectedTrackId] = useState<string | null>('trk-cal45');
  const [cameraCommand, setCameraCommand] = useState<CameraCommand>({
    seq: 0,
    kind: 'reset',
  });

  const result = useMemo(
    () => buildSyntheticResult(SYNTHETIC_DATASETS[0].id),
    []
  );
  const cloud = useMemo(
    () => generateSyntheticPointCloud(result.datasetId, frameIndex, result.tracks),
    [result.datasetId, result.tracks, frameIndex]
  );
  const { cuboids } = useMemo(
    () => resolveFrameCuboids(result.tracks, frameIndex),
    [result.tracks, frameIndex]
  );
  const emptyHidden = useMemo(() => new Set<string>(), []);

  return (
    <div className="flex h-screen w-screen flex-col bg-slate-950 text-slate-100">
      <header className="flex items-center justify-between border-b border-amber-500/40 bg-amber-950/50 px-4 py-2 text-xs">
        <div className="flex items-center gap-3">
          <span className="rounded bg-amber-500/20 px-2 py-0.5 font-mono font-semibold text-amber-200">
            MOCK DATA (PROVISIONAL)
          </span>
          <span className="text-slate-200">
            auto-annotate 3D LiDAR Studio · M1 Foundation ({cloud.count.toLocaleString()} pts,{' '}
            {cuboids.length} active cuboids)
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFrameIndex((f) => Math.max(0, f - 1))}
            className="rounded border border-slate-700 bg-slate-900 px-2 py-1 hover:bg-slate-800"
          >
            Prev
          </button>
          <span className="font-mono">
            Frame {frameIndex} / {result.frames.length - 1}
          </span>
          <button
            type="button"
            onClick={() =>
              setFrameIndex((f) => Math.min(result.frames.length - 1, f + 1))
            }
            className="rounded border border-slate-700 bg-slate-900 px-2 py-1 hover:bg-slate-800"
          >
            Next
          </button>
          <button
            type="button"
            onClick={() =>
              setCameraCommand((c) => ({ seq: c.seq + 1, kind: 'focus-selected' }))
            }
            disabled={!selectedTrackId}
            className="rounded border border-sky-500/50 bg-sky-950/60 px-2.5 py-1 text-sky-200 hover:bg-sky-900/60 disabled:opacity-40"
          >
            Focus Selected
          </button>
          <button
            type="button"
            onClick={() =>
              setCameraCommand((c) => ({ seq: c.seq + 1, kind: 'reset' }))
            }
            className="rounded border border-slate-700 bg-slate-900 px-2.5 py-1 hover:bg-slate-800"
          >
            Reset View
          </button>
        </div>
      </header>
      <main className="flex-1">
        <PerspectiveViewport
          pointsXyzi={cloud.points}
          cuboids={cuboids}
          selectedTrackId={selectedTrackId}
          hiddenTrackIds={emptyHidden}
          pointColorMode="height"
          pointSize={2.2}
          colorBy="label"
          fillOpacity={0.18}
          selectedOpacity={0.34}
          showOrientation
          showBorders
          showGridAndAxes
          provenance={result.provenance}
          cameraCommand={cameraCommand}
          onSelectTrack={setSelectedTrackId}
        />
      </main>
    </div>
  );
}
