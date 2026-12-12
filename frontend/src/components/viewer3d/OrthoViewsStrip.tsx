import { Maximize2, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  colorForClass,
  projectOrthoSlab,
  type OrthoFrameTarget,
  type OrthoViewKind,
} from '../../lib/lidarGeometry';
import type { Cuboid3D } from '../../types/lidar';

interface OrthoPaneProps {
  title: string;
  view: OrthoViewKind;
  pointsXyzi: Float32Array | null;
  target: OrthoFrameTarget;
  accentColor: string;
}

function OrthoCanvasPane({
  title,
  view,
  pointsXyzi,
  target,
  accentColor,
}: OrthoPaneProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [canvasSize, setCanvasSize] = useState({ width: 300, height: 165 });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect) return;
      setCanvasSize({
        width: Math.max(120, Math.floor(rect.width)),
        height: Math.max(90, Math.floor(rect.height)),
      });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const projection = useMemo(() => {
    const empty = new Float32Array(0);
    return projectOrthoSlab(pointsXyzi ?? empty, target, view);
  }, [pointsXyzi, target, view]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const { width, height } = canvasSize;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Background void matching CVAT 3D orthographic panes
    ctx.fillStyle = '#05070a';
    ctx.fillRect(0, 0, width, height);

    const cx = width / 2;
    const cy = height / 2;
    const halfMeters = projection.halfExtent / zoom;
    const pxPerMeter = Math.min(width, height) / (2 * Math.max(halfMeters, 0.25));

    // Subtle 1m metric grid & centre crosshairs
    ctx.strokeStyle = 'rgba(30, 41, 59, 0.55)';
    ctx.lineWidth = 1;
    const stepM = halfMeters > 8 ? 5 : halfMeters > 3 ? 1 : 0.5;
    const maxSteps = Math.ceil((Math.max(width, height) / 2) / (stepM * pxPerMeter));
    ctx.beginPath();
    for (let k = -maxSteps; k <= maxSteps; k += 1) {
      const offsetPx = k * stepM * pxPerMeter;
      ctx.moveTo(cx + offsetPx, 0);
      ctx.lineTo(cx + offsetPx, height);
      ctx.moveTo(0, cy + offsetPx);
      ctx.lineTo(width, cy + offsetPx);
    }
    ctx.stroke();

    ctx.strokeStyle = 'rgba(71, 85, 105, 0.45)';
    ctx.beginPath();
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, height);
    ctx.moveTo(0, cy);
    ctx.lineTo(width, cy);
    ctx.stroke();

    // Draw projected LiDAR slab points
    for (const pt of projection.points) {
      const sx = cx + pt.u * pxPerMeter;
      const sy = cy - pt.v * pxPerMeter;
      if (sx < -2 || sx > width + 2 || sy < -2 || sy > height + 2) continue;
      if (pt.insideBox) {
        ctx.fillStyle = '#bbf7d0';
        ctx.fillRect(sx - 1.25, sy - 1.25, 2.5, 2.5);
      } else {
        const alpha = 0.26 + pt.intensity * 0.38;
        ctx.fillStyle = `rgba(148, 163, 184, ${alpha.toFixed(2)})`;
        ctx.fillRect(sx - 0.9, sy - 0.9, 1.8, 1.8);
      }
    }

    // Draw CVAT-inspired orthographic cuboid footprint when an object is selected
    if (target.isObject) {
      const bw = projection.boxSpanU * pxPerMeter;
      const bh = projection.boxSpanV * pxPerMeter;
      const x0 = cx - bw / 2;
      const y0 = cy - bh / 2;

      ctx.fillStyle = 'rgba(34, 197, 94, 0.16)';
      ctx.fillRect(x0, y0, bw, bh);

      ctx.strokeStyle = accentColor || '#4ade80';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(x0, y0, bw, bh);

      // Four red corner inspection markers (read-only, matching CVAT Standard 3D ortho view)
      const corners: [number, number][] = [
        [x0, y0],
        [x0 + bw, y0],
        [x0 + bw, y0 + bh],
        [x0, y0 + bh],
      ];
      ctx.fillStyle = '#ef4444';
      for (const [rx, ry] of corners) {
        ctx.beginPath();
        ctx.arc(rx, ry, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Green heading orientation dot (top in Top view, right in Side view, centre-top in Front view)
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      if (projection.headingDirection === 'up') {
        ctx.arc(cx, Math.max(8, y0 - 11), 3.6, 0, Math.PI * 2);
      } else if (projection.headingDirection === 'right') {
        ctx.arc(Math.min(width - 8, x0 + bw + 11), cy, 3.6, 0, Math.PI * 2);
      } else {
        ctx.arc(cx, Math.max(8, y0 - 11), 3.2, 0, Math.PI * 2);
      }
      ctx.fill();
    }
  }, [accentColor, canvasSize, projection, target.isObject, zoom]);

  return (
    <div className="flex h-full flex-col overflow-hidden border-r border-slate-800 last:border-r-0 bg-slate-950">
      <div className="flex items-center justify-between border-b border-slate-800/90 bg-slate-900/90 px-2.5 py-1 text-[11px]">
        <div className="flex items-center gap-1.5">
          <Maximize2 className="h-3 w-3 text-slate-400" />
          <span className="font-semibold text-slate-200">{title}</span>
          {target.isObject && (
            <span className="font-mono text-[10px] text-slate-400">
              {projection.boxSpanU.toFixed(2)}×{projection.boxSpanV.toFixed(2)}m
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 font-mono text-[10px] text-slate-400">
          <span>
            {projection.axisU.split(' ')[0]} / {projection.axisV.split(' ')[0]}
          </span>
          {zoom !== 1 && (
            <button
              type="button"
              onClick={() => setZoom(1)}
              title="Reset ortho zoom"
              className="rounded p-0.5 text-slate-300 hover:bg-slate-800"
            >
              <RotateCcw className="h-2.5 w-2.5" />
            </button>
          )}
        </div>
      </div>

      <div
        ref={containerRef}
        onWheel={(e) => {
          e.preventDefault();
          const factor = e.deltaY < 0 ? 1.14 : 0.88;
          setZoom((z) => Math.max(0.45, Math.min(3.5, z * factor)));
        }}
        className="relative flex-1 overflow-hidden"
      >
        <canvas ref={canvasRef} className="block h-full w-full" />
        {!target.isObject && (
          <div className="pointer-events-none absolute bottom-1.5 left-2 rounded bg-slate-950/80 px-1.5 py-0.5 text-[10px] text-slate-400">
            Ego slab · select a cuboid to lock ortho views
          </div>
        )}
      </div>
    </div>
  );
}

interface OrthoViewsStripProps {
  pointsXyzi: Float32Array | null;
  selectedCuboid: Cuboid3D | null;
}

export function OrthoViewsStrip({
  pointsXyzi,
  selectedCuboid,
}: OrthoViewsStripProps) {
  const target: OrthoFrameTarget = useMemo(() => {
    if (selectedCuboid) {
      return {
        centreLidar: selectedCuboid.position,
        sizeLidar: selectedCuboid.size,
        yawLidar: selectedCuboid.yaw,
        isObject: true,
        label: selectedCuboid.label,
        trackId: selectedCuboid.trackId,
      };
    }
    return {
      centreLidar: [0, 14, -0.6],
      sizeLidar: [18, 14, 4.2],
      yawLidar: Math.PI / 2,
      isObject: false,
    };
  }, [selectedCuboid]);

  const accent = selectedCuboid ? colorForClass(selectedCuboid.label) : '#4ade80';

  return (
    <section
      aria-label="Orthographic views"
      className="grid h-48 shrink-0 grid-cols-3 border-t border-slate-800 bg-slate-950"
    >
      <OrthoCanvasPane
        title="Top"
        view="top"
        pointsXyzi={pointsXyzi}
        target={target}
        accentColor={accent}
      />
      <OrthoCanvasPane
        title="Side"
        view="side"
        pointsXyzi={pointsXyzi}
        target={target}
        accentColor={accent}
      />
      <OrthoCanvasPane
        title="Front"
        view="front"
        pointsXyzi={pointsXyzi}
        target={target}
        accentColor={accent}
      />
    </section>
  );
}
