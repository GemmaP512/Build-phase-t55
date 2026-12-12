import { RotateCcw } from 'lucide-react';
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
  const [canvasSize, setCanvasSize] = useState({ width: 300, height: 150 });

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

    // Calm studio viewport void
    ctx.fillStyle = '#080a0e';
    ctx.fillRect(0, 0, width, height);

    const cx = width / 2;
    const cy = height / 2;
    const halfMeters = projection.halfExtent / zoom;
    const pxPerMeter = Math.min(width, height) / (2 * Math.max(halfMeters, 0.25));

    // Softer metric grid
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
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

    // Subtle centerlines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.beginPath();
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, height);
    ctx.moveTo(0, cy);
    ctx.lineTo(width, cy);
    ctx.stroke();

    // Projected LiDAR slab points
    for (const pt of projection.points) {
      const sx = cx + pt.u * pxPerMeter;
      const sy = cy - pt.v * pxPerMeter;
      if (sx < -2 || sx > width + 2 || sy < -2 || sy > height + 2) continue;
      if (pt.insideBox) {
        ctx.fillStyle = '#a7f3d0';
        ctx.fillRect(sx - 1.25, sy - 1.25, 2.5, 2.5);
      } else {
        const alpha = 0.22 + pt.intensity * 0.34;
        ctx.fillStyle = `rgba(156, 164, 179, ${alpha.toFixed(2)})`;
        ctx.fillRect(sx - 0.9, sy - 0.9, 1.8, 1.8);
      }
    }

    // Selected cuboid projection outline
    if (target.isObject) {
      const bw = projection.boxSpanU * pxPerMeter;
      const bh = projection.boxSpanV * pxPerMeter;
      const x0 = cx - bw / 2;
      const y0 = cy - bh / 2;

      ctx.fillStyle = 'rgba(78, 201, 144, 0.12)';
      ctx.fillRect(x0, y0, bw, bh);

      ctx.strokeStyle = accentColor || '#4ec990';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x0, y0, bw, bh);

      // Subtle corner inspection markers
      const corners: [number, number][] = [
        [x0, y0],
        [x0 + bw, y0],
        [x0 + bw, y0 + bh],
        [x0, y0 + bh],
      ];
      ctx.fillStyle = '#f87171';
      for (const [rx, ry] of corners) {
        ctx.beginPath();
        ctx.arc(rx, ry, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft emerald heading indicator
      ctx.fillStyle = '#4ec990';
      ctx.beginPath();
      if (projection.headingDirection === 'up') {
        ctx.arc(cx, Math.max(8, y0 - 10), 3.2, 0, Math.PI * 2);
      } else if (projection.headingDirection === 'right') {
        ctx.arc(Math.min(width - 8, x0 + bw + 10), cy, 3.2, 0, Math.PI * 2);
      } else {
        ctx.arc(cx, Math.max(8, y0 - 10), 2.8, 0, Math.PI * 2);
      }
      ctx.fill();
    }
  }, [accentColor, canvasSize, projection, target.isObject, zoom]);

  return (
    <div
      className={`studio-panel flex h-full flex-col overflow-hidden transition-colors ${
        target.isObject ? 'border-white/[0.09]' : ''
      }`}
    >
      <div className="flex items-center justify-between border-b border-white/[0.06] px-3 py-1.5 text-[11px]">
        <div className="flex items-center gap-2">
          <span
            className="h-1.5 w-1.5 rounded-full"
            style={{
              backgroundColor: target.isObject ? accentColor : '#6e7787',
            }}
          />
          <span className="font-medium text-[#edf0f5]">{title}</span>
          {target.isObject && (
            <span className="text-[10px] text-[#7c8596] tabular-nums">
              {projection.boxSpanU.toFixed(2)} × {projection.boxSpanV.toFixed(2)} m
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 text-[10px] text-[#6e7787] tabular-nums">
          <span>
            {projection.axisU.split(' ')[0]} · {projection.axisV.split(' ')[0]}
          </span>
          {zoom !== 1 && (
            <button
              type="button"
              onClick={() => setZoom(1)}
              title="Reset zoom"
              className="rounded p-0.5 text-[#9ca4b3] transition-colors hover:bg-white/[0.08] hover:text-[#edf0f5]"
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
          <div className="pointer-events-none absolute bottom-2 left-2.5 rounded-md bg-[#13161c]/80 px-2 py-0.5 text-[10px] text-[#7c8596] backdrop-blur-sm">
            Select an object to frame tightly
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

  const accent = selectedCuboid ? colorForClass(selectedCuboid.label) : '#4ec990';

  return (
    <section
      aria-label="Orthographic views"
      className="grid h-48 shrink-0 grid-cols-3 gap-2"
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
