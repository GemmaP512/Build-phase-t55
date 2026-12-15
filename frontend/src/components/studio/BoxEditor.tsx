import { RotateCcw, RotateCw, Trash2 } from 'lucide-react';
import { useStudioStore } from '../../store/studioStore';
import type { Cuboid3D } from '../../types/lidar';

export function BoxEditor({ box }: { box: Cuboid3D }) {
  const { editBox, deleteBox } = useStudioStore();
  const heading = Math.round(box.yaw * 180 / Math.PI * 100) / 100;
  function rotate(degrees: number) {
    const radians = degrees * Math.PI / 180;
    editBox({ ...box, yaw: Math.atan2(Math.sin(radians), Math.cos(radians)) });
  }
  return <div className="space-y-3">
    {(['position', 'size'] as const).map(group =>
      <fieldset key={group}><legend className="mb-1 text-slate-300">{group === 'position' ? 'Centre' : 'Dimensions'} (m)</legend>
        <div className="grid grid-cols-3 gap-2">
          {(group === 'position' ? ['X', 'Y', 'Z'] : ['Length', 'Width', 'Height']).map((axis, i) =>
            <label key={axis} className="text-[10px] text-slate-400">{axis}
              <input key={box.id + group + box[group][i]} type="number" step="any" min={group === 'size' ? 0.001 : undefined}
                className="studio-input mt-1 w-full p-1.5 text-xs" defaultValue={Number(box[group][i].toFixed(4))}
                onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                onBlur={e => {
                  const n = e.currentTarget.valueAsNumber;
                  if (!Number.isFinite(n) || (group === 'size' && n <= 0)) { e.currentTarget.value = String(box[group][i]); return; }
                  if (n === Number(box[group][i].toFixed(4))) return;
                  const vector: [number, number, number] = [...box[group]];
                  vector[i] = n;
                  editBox({ ...box, [group]: vector });
                }}/></label>)}
        </div></fieldset>)}
    <label className="flex justify-between text-slate-300">Heading around Z <strong className="text-teal-300">{heading}°</strong></label>
    <input type="range" className="studio-range w-full" aria-label="Box heading in degrees" min="-180" max="180" step="1" value={heading} onChange={e => rotate(Number(e.target.value))}/>
    <div className="flex flex-wrap gap-1.5">
      <button className="edit-action" title="Rotate −5° (Q)" onClick={() => rotate(heading - 5)}><RotateCw size={13}/>−5°</button>
      <button className="edit-action" title="Rotate +5° (E)" onClick={() => rotate(heading + 5)}><RotateCcw size={13}/>+5°</button>
      <button className="edit-action" onClick={() => rotate(heading + 180)}>Flip 180°</button>
    </div>
    <button className="edit-action danger" title="Delete / Backspace" onClick={deleteBox}><Trash2 size={13}/>Delete box from frame</button>
  </div>;
}
