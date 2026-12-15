import { Box, ChevronDown, Crosshair, Eye, EyeOff, Lock, LockOpen, Pin, PinOff } from 'lucide-react';
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { CLASS_PALETTE } from '../../lib/lidarGeometry';
import { useStudioStore } from '../../store/studioStore';
import type { Cuboid3D } from '../../types/lidar';

export function displayId(id: string) {
  return id.match(/-t(\d+)$/)?.[1] ?? id.replace(/^box-/, '').replace(/^trk-/, '');
}

interface Props {
  box: Cuboid3D;
  accent: string;
  selected: boolean;
  hidden: boolean;
  onSelect: (id: string | null) => void;
  onHide: () => void;
  onFocus: () => void;
  children: ReactNode;
}

export function CuboidRow({ box, accent, selected, hidden, onSelect, onHide, onFocus, children }: Props) {
  const id = box.trackId;
  const row = useRef<HTMLElement>(null);
  const locked = useStudioStore(s => s.lockedIds.includes(id));
  const pinned = useStudioStore(s => s.pinnedIds.includes(id));
  const toggleFlag = useStudioStore(s => s.toggleFlag);
  const relabel = useStudioStore(s => s.relabelTrack);
  useEffect(() => {
    if (selected) row.current?.scrollIntoView({ block: 'nearest' });
  }, [selected]);
  const labels = new Set([...Object.keys(CLASS_PALETTE), box.label]);
  const short = displayId(id);
  // CVAT keyframe state comes from sourceKeyframe; the frame score is a separate field in the details.
  const score = box.sourceKeyframe === true ? 'Keyframe'
    : box.sourceKeyframe === false ? 'Interpolated (CVAT)' : 'Auto';
  return (
    <article ref={row} className="cuboid-row" data-selected={selected} data-hidden={hidden}
      style={{ '--row-color': accent } as CSSProperties}>
      <div className="flex items-center gap-2">
        <button className="row-id" title={id} aria-expanded={selected}
          aria-label={`Cuboid #${short} · ${box.label}`} onClick={() => onSelect(selected ? null : id)}>
          <Box size={14}/><span className="truncate">#{short}</span>
        </button>
        <select className="studio-input min-w-0 flex-1 px-2 py-1 text-xs" value={box.label} disabled={locked}
          aria-label={`Class for track ${short}`} title="Change class across all frames of this track"
          onChange={event => relabel(id, event.target.value)}>
          {[...labels].map(label => <option key={label} value={label}>{label.replaceAll('_', ' ')}</option>)}
        </select>
        <button className="row-tool" title={selected ? 'Collapse details' : 'Inspect cuboid'}
          onClick={() => onSelect(selected ? null : id)}>
          <ChevronDown className={selected ? 'rotate-180' : ''} size={15}/>
        </button>
      </div>
      <div className="mt-1 flex items-center justify-between gap-1">
        <button className="row-measure" onClick={() => onSelect(id)} title="Length × width × height in metres">
          <span>{box.source === 'auto' ? score : 'Manual'} · {Math.hypot(box.position[0], box.position[1]).toFixed(1)} m</span>
          {box.size.map(n => n.toFixed(2)).join(' × ')} m
        </button>
        <div className="flex">
          <button className="row-tool" title={locked ? 'Unlock track' : 'Lock track'} aria-pressed={locked}
            onClick={() => toggleFlag('lockedIds', id)}>{locked ? <Lock/> : <LockOpen/>}</button>
          <button className="row-tool" title="Focus cuboid" onClick={() => {
            if (hidden) onHide();
            onSelect(id);
            onFocus();
          }}><Crosshair/></button>
          <button className="row-tool" title={hidden ? 'Show object' : 'Hide object'} onClick={onHide}>
            {hidden ? <EyeOff/> : <Eye/>}
          </button>
          <button className="row-tool" aria-pressed={pinned} title={pinned ? 'Unpin track' : 'Pin track'}
            onClick={() => toggleFlag('pinnedIds', id)}>{pinned ? <PinOff/> : <Pin/>}</button>
        </div>
      </div>
      {selected && <div className="mt-2 space-y-3 border-t border-white/10 pt-2">{children}</div>}
    </article>
  );
}
