import { Box, Download, FolderOpen } from 'lucide-react';
import { useRef, useState } from 'react';
import { readLocalCloud } from '../../lib/localCloud';
import { CLASS_PALETTE } from '../../lib/lidarGeometry';
import { useStudioStore } from '../../store/studioStore';

import type { ModelOptions } from '../../lib/modelOptions';
import type { LidarInferenceResult } from '../../types/lidar';
import { ModelControls } from './ModelControls';

interface Props {
  result: LidarInferenceResult | null;
  drawClass: string;
  setDrawClass: (value: string) => void;
  options: ModelOptions;
  setOptions: (options: ModelOptions) => void;
  removed: number;
  droppedTracks: number;
  hidden: number;
  adjusted: number;
  demo: boolean;
}

export function AnnotationBar({ result, drawClass, setDrawClass, options, setOptions, removed, droppedTracks, hidden, adjusted, demo }: Props) {
  const { localFile, pointCloud, drawingLabel, openLocalFile } = useStudioStore();
  const picker = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const request = useRef(0);

  async function load(file?: File) {
    if (!file) return;
    const token = ++request.current;
    const session = useStudioStore.getState().activeRunId;
    setLoading(true);
    try {
      const cloud = await readLocalCloud(file);
      if (token === request.current && useStudioStore.getState().activeRunId === session) openLocalFile(file.name, cloud);
    } catch (error) {
      if (token === request.current) useStudioStore.setState({ errorBanner: error instanceof Error ? error.message : 'Could not read file.' });
    } finally {
      if (token === request.current) setLoading(false);
    }
  }

  function download() {
    if (!result) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = result.datasetId + '.annotations.json';
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return <section aria-label="Annotation workspace" className="annotation-bar">
    <div className="flex items-center gap-3"><Box size={23} className="text-teal-300" />
      <div><h1 className="text-base font-semibold tracking-tight">Cuboid workspace</h1>
      <p className="text-xs text-slate-400">Frame {1 + (pointCloud?.frame ?? 0)} · {localFile ?? result?.datasetId ?? 'No dataset'}</p></div>
    </div>
    <input ref={picker} type="file" accept=".pcd,.xyz,.bin" hidden onChange={e => { void load(e.target.files?.[0]); e.target.value = ''; }} />
    <button className={'file-drop ' + (dragging ? 'dragging' : '')} onClick={() => picker.current?.click()}
      onDragOver={e => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)}
      onDrop={e => { e.preventDefault(); setDragging(false); void load(e.dataTransfer.files[0]); }}>
      <FolderOpen size={18}/><span><strong>{loading ? 'Reading point cloud…' : 'Open or drop a point cloud'}</strong>
      <small>PCD · XYZ · BIN (float32 XYZI) · nuScenes .pcd.bin</small></span>
    </button>
    <ModelControls options={options} setOptions={setOptions} removed={removed} droppedTracks={droppedTracks}
      hidden={hidden} adjusted={adjusted} demo={demo}/>
    <div className="flex flex-wrap items-center gap-2">
      <select className="studio-input p-2 text-xs" aria-label="Cuboid class" disabled={!!drawingLabel} value={drawClass} onChange={e => setDrawClass(e.target.value)}>
        {Object.keys(CLASS_PALETTE).map(value => <option key={value}>{value}</option>)}
      </select>
      <button className="edit-action" disabled={!result} onClick={download}><Download size={15}/>Export JSON</button>
    </div>
  </section>;
}
