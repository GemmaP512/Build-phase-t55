import { Expand, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { colorForClass, cuboidCornersLidar } from '../../lib/lidarGeometry';
import { cameraPath, type ReferenceFrame } from '../../lib/reference';
import type { Cuboid3D } from '../../types/lidar';

interface Props {
  frame: ReferenceFrame;
  boxes: Cuboid3D[];
  showTruth: boolean;
  onClose: () => void;
}

export function ReferencePanel({ frame, boxes, showTruth, onClose }: Props) {
  const [camera, setCamera] = useState('CAM_FRONT');
  const [expanded, setExpanded] = useState(false);
  const [overlay, setOverlay] = useState(true);
  const dialog = useRef<HTMLDialogElement>(null);
  const [width, height] = frame.cameraImageSizes[camera];
  const matrix = frame.projection[camera];
  const imageUrl = (name: string) => `${import.meta.env.BASE_URL}scene-0103/cameras/${frame.id}-${name}.jpg`;
  const label = (name: string) => name.slice(4).replaceAll('_', ' ').toLowerCase();
  const photo = (
    <div className="relative overflow-hidden rounded-md bg-black" style={{ aspectRatio: width / height }}>
      <img key={imageUrl(camera)} className="h-full w-full" src={imageUrl(camera)} alt={camera} />
      {overlay && (
        <svg className="absolute inset-0 h-full w-full" viewBox={`0 0 ${width} ${height}`} fill="none" strokeWidth={3}>
          {showTruth && frame.boxes.map(box =>
            <path key={box.id} stroke="#ff86e1" d={cameraPath(box.corners, matrix)}><title>{box.label}</title></path>)}
          {boxes.map(box =>
            <path key={box.id} stroke={colorForClass(box.label)} d={cameraPath(cuboidCornersLidar(box), matrix)} />)}
        </svg>
      )}
    </div>
  );
  const selector = (
    <select aria-label="Camera angle" className="studio-input p-1 capitalize" value={camera} onChange={e => setCamera(e.target.value)}>
      {frame.cameras.map(name => <option key={name} value={name}>{label(name)}</option>)}
    </select>
  );
  return (
    <aside aria-label="2D cameras" className="studio-panel reference-panel shrink-0 space-y-2 overflow-y-auto p-2.5 text-xs">
      <div className="flex items-center justify-between gap-1">
        <strong>2D cameras</strong>{!expanded && selector}
        <button title="Hide cameras" onClick={onClose}><X size={16}/></button>
      </div>
      <button className="relative block w-full" title="Enlarge camera" onClick={() => {
        setExpanded(true);
        dialog.current?.showModal();
      }}>
        {photo}
        <Expand className="absolute right-1 bottom-1 rounded bg-black/70 p-1" size={24}/>
      </button>
      <label className="flex items-center gap-2 text-slate-300">
        <input type="checkbox" checked={overlay} onChange={e => setOverlay(e.target.checked)} /> Project boxes onto image
      </label>
      <div className="grid grid-cols-2 gap-1.5">
        {frame.cameras.map(name =>
          <button key={name} aria-pressed={camera === name} onClick={() => setCamera(name)}
            className="relative overflow-hidden rounded-md border border-transparent aria-pressed:border-teal-300">
            <img key={frame.id} className="aspect-video w-full" src={imageUrl(name)} alt="" />
            <span className="absolute inset-x-0 bottom-0 bg-black/60 py-0.5 text-[10px] capitalize">{label(name)}</span>
          </button>)}
      </div>
      <dialog ref={dialog} className="m-auto w-[min(94vw,145vh)] rounded-xl bg-slate-900 p-3 text-white backdrop:bg-black/80"
        onClose={() => setExpanded(false)}>
        {expanded && <>
          <div className="mb-2 flex items-center justify-between">{selector}
            <button title="Close enlarged image" onClick={() => dialog.current?.close()}><X size={20}/></button>
          </div>
          {photo}
        </>}
      </dialog>
    </aside>
  );
}
