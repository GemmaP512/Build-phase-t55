import { useEffect, useMemo, useRef, type PointerEvent, type RefObject } from 'react';
import { PerspectiveCamera, Plane, Raycaster, Vector2, Vector3 } from 'three';
import { drawFootprint, type Footprint } from '../../lib/cuboidEditing';
import type { Vec3 } from '../../lib/lidarGeometry';
import { useStudioStore } from '../../store/studioStore';

interface Props {
  camera: RefObject<PerspectiveCamera>;
  points: Float32Array;
  label: string;
  draft: Footprint | null;
  preview: (shape: Footprint | null) => void;
}

export function DrawSurface({ camera, points, label, draft, preview }: Props) {
  const start = useRef<Vec3 | null>(null);
  const ground = useMemo(() => {
    // Estimate the road from the most populated 10 cm elevation band.
    const bins = new Map<number, number>();
    let best = 0, count = 0;
    for (let i = 2; i < points.length; i += 4) {
      const z = Math.round(points[i] * 10);
      const n = (bins.get(z) ?? 0) + 1;
      bins.set(z, n);
      if (n > count) { best = z; count = n; }
    }
    return best / 10;
  }, [points]);

  useEffect(() => () => preview(null), [preview]);

  function hit(event: PointerEvent<HTMLDivElement>): Vec3 | null {
    if (!camera.current) return null;
    const rect = event.currentTarget.getBoundingClientRect();
    const pointer = new Vector2(2 * (event.clientX - rect.left) / rect.width - 1,
      1 - 2 * (event.clientY - rect.top) / rect.height);
    const ray = new Raycaster();
    ray.setFromCamera(pointer, camera.current);
    const point = ray.ray.intersectPlane(new Plane(new Vector3(0, 1, 0), -ground), new Vector3());
    if (!point || point.distanceTo(camera.current.position) > camera.current.far) return null;
    return [point.x, -point.z, ground];
  }

  function shape(event: PointerEvent<HTMLDivElement>) {
    const end = hit(event);
    if (!start.current || !end) return null;
    const height = label === 'Barrier' ? 0.9 : label === 'Pedestrian' ? 1.75 : 1.6;
    return drawFootprint(start.current, end, height);
  }

  return <div aria-label="Draw cuboid footprint" className="absolute inset-0 z-10 cursor-crosshair touch-none"
    onPointerDown={event => {
      if (!event.isPrimary || event.button !== 0) return;
      start.current = hit(event);
      if (start.current) event.currentTarget.setPointerCapture(event.pointerId);
    }}
    onPointerMove={event => {
      if (start.current && event.isPrimary) preview(shape(event));
    }}
    onPointerCancel={() => { start.current = null; preview(null); }}
    onPointerUp={event => {
      if (!event.isPrimary || !start.current) return;
      const box = shape(event);
      start.current = null;
      preview(null);
      if (box) useStudioStore.getState().drawBox(label, box);
    }}>
    <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-lg bg-teal-950/95 px-3 py-2 text-center text-xs text-teal-100">
      {draft ? draft.size.map(n => n.toFixed(2)).join(' × ') + ' m' : 'Drag across the ground to draw · Esc to cancel'}
    </div>
  </div>;
}
