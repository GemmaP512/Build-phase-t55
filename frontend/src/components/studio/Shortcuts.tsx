import { Keyboard, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useStudioStore } from '../../store/studioStore';
import type { Cuboid3D } from '../../types/lidar';

const groups = [
  ['Timeline', ['D / F', 'Previous / next frame'], ['← / →', 'Previous / next frame'],
    ['A / S', 'Back / forward 5 frames'], ['Space', 'Play / pause']],
  ['Cuboids', ['N', 'Draw selected class'], ['Esc', 'Cancel drawing or deselect'],
    ['Delete / ⌫', 'Delete from current frame'], ['Q / E', 'Rotate −5° / +5°'],
    ['L', 'Lock / unlock track'], ['H', 'Hide / show selected track']],
  ['Workspace', ['Ctrl / ⌘ Z', 'Undo'], ['Ctrl / ⌘ Shift Z', 'Redo'],
    ['Z', 'Focus selection'], ['T / R', 'Top view / reset camera'],
    ['G', 'Toggle Ground Truth in demo'], ['?', 'Keyboard shortcuts']],
] as const;

interface Props {
  box: Cuboid3D | null;
  drawClass: string;
  showAnnotations: boolean;
  reveal: () => void;
  toggleTruth?: () => void;
}

export function Shortcuts({ box, drawClass, showAnnotations, reveal, toggleTruth }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  function open() {
    useStudioStore.getState().setIsPlaying(false);
    dialog.current?.showModal();
  }
  useEffect(() => {
    function handle(e: KeyboardEvent) {
      if (e.defaultPrevented || e.isComposing || e.altKey || dialog.current?.open) return;
      const target = e.target instanceof HTMLElement ? e.target : null;
      if (target?.isContentEditable || target?.closest('textarea, select, [role="textbox"], input:not([type=checkbox]):not([type=range])')) return;
      const key = e.key.toLowerCase();
      if (target?.closest('input') && (key.startsWith('arrow') || [' ', 'delete', 'backspace'].includes(key))) return;
      const s = useStudioStore.getState();
      if (e.ctrlKey || e.metaKey) {
        if (key !== 'z' || s.drawingLabel) return;
        e.preventDefault();
        if (!e.repeat) (e.shiftKey ? s.redo : s.undo)();
        return;
      }
      if (e.shiftKey && key !== '?') return;
      const steps: Record<string, number> = { d: -1, f: 1, arrowleft: -1, arrowright: 1, a: -5, s: 5 };
      if (Object.hasOwn(steps, key)) {
        if (!s.result?.frames.length) return;
        e.preventDefault();
        if (e.repeat) return;
        s.setIsPlaying(false);
        void s.setFrameIndex(s.currentFrameIndex + steps[key]);
        return;
      }
      if (e.repeat) return;
      const id = box?.trackId;
      const visible = id && showAnnotations && !s.hiddenTrackIds.includes(id);
      switch (key) {
        case '?': open(); break;
        case 'escape':
          if (s.drawingLabel) s.setDrawingLabel(null);
          else s.selectTrack(null);
          break;
        case ' ':
          if (s.drawingLabel || (s.result?.frames.length ?? 0) < 2) return;
          s.setIsPlaying(!s.isPlaying);
          break;
        case 'n':
          if (!s.pointCloud || s.isLoadingFrame) return;
          reveal();
          s.setDrawingLabel(s.drawingLabel ? null : drawClass);
          break;
        case 'g': toggleTruth?.(); break;
        case 'r': s.issueCameraCommand('reset'); break;
        case 't': s.issueCameraCommand('top-down'); break;
        case 'z': if (visible) s.issueCameraCommand('focus-selected'); break;
        case 'h': if (id && !s.drawingLabel) s.toggleTrackHidden(id); break;
        case 'l': if (id && !s.drawingLabel) s.toggleFlag('lockedIds', id); break;
        case 'delete': case 'backspace': case 'q': case 'e': {
          if (!visible || !box || s.isLoadingFrame || s.drawingLabel || s.isPlaying ||
              s.lockedIds.includes(id) || s.selectedTrackId !== id || box.frame !== s.currentFrameIndex) return;
          if (key === 'q' || key === 'e') {
            const angle = box.yaw + (key === 'q' ? -1 : 1) * Math.PI / 36;
            s.editBox({ ...box, yaw: Math.atan2(Math.sin(angle), Math.cos(angle)) });
          } else s.deleteBox();
          break;
        }
        default: return;
      }
      e.preventDefault();
    }
    window.addEventListener('keydown', handle);
    return () => window.removeEventListener('keydown', handle);
  }, [box, drawClass, showAnnotations, reveal, toggleTruth]);

  return <>
    <button type="button" aria-label="Keyboard shortcuts" title="Keyboard shortcuts (?)" onClick={open}
      className="flex h-8 items-center gap-1 rounded-lg border border-white/10 px-2 text-xs text-slate-300 hover:text-teal-200">
      <Keyboard size={17}/> ?
    </button>
    <dialog ref={dialog} aria-label="Keyboard shortcuts" className="m-auto max-h-[90vh] w-96 rounded-xl border border-slate-700 bg-[#141e29] p-5 text-slate-100 shadow-xl backdrop:bg-black/60">
      <header className="flex items-center justify-between font-semibold">Keyboard shortcuts
        <button aria-label="Close shortcuts" onClick={() => dialog.current?.close()}><X size={18}/></button>
      </header>
      {groups.map(([title, ...rows]) => <section key={title} className="mt-4">
        <h3 className="mb-2 text-xs font-semibold text-teal-300">{title}</h3>
        {rows.map(([keys, label]) => <div key={keys} className="flex items-center justify-between py-1 text-xs text-slate-300">
          {label}<kbd className="rounded border border-slate-600 bg-slate-800 px-2 py-0.5 text-slate-100">{keys}</kbd>
        </div>)}
      </section>)}
    </dialog>
  </>;
}
