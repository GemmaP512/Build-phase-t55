import { OrbitControls } from '@react-three/drei';
import { Canvas, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import {
  cuboidToRenderTransform,
  type PointColorMode,
} from '../../lib/lidarGeometry';
import type { Cuboid3D, Provenance } from '../../types/lidar';
import { CuboidLayer, type ColorByMode } from './CuboidLayer';
import { PointCloudLayer } from './PointCloudLayer';

export interface CameraCommand {
  seq: number;
  kind: 'reset' | 'focus-selected' | 'top-down';
}

interface PerspectiveViewportProps {
  pointsXyzi: Float32Array | null;
  cuboids: Cuboid3D[];
  selectedTrackId: string | null;
  hiddenTrackIds: ReadonlySet<string>;
  pointColorMode: PointColorMode;
  pointSize: number;
  colorBy: ColorByMode;
  fillOpacity: number;
  selectedOpacity: number;
  showOrientation: boolean;
  showBorders: boolean;
  showGridAndAxes: boolean;
  provenance: Provenance;
  cameraCommand: CameraCommand;
  onSelectTrack: (trackId: string | null) => void;
}

function EgoReferenceGuides() {
  const groundY = -1.65;
  const ringGeometries = useMemo(() => {
    return [10, 25, 50].map((radius) => {
      const segments = 96;
      const pts = new Float32Array(segments * 2 * 3);
      for (let i = 0; i < segments; i += 1) {
        const a0 = (i / segments) * Math.PI * 2;
        const a1 = ((i + 1) / segments) * Math.PI * 2;
        const base = i * 6;
        pts[base] = Math.cos(a0) * radius;
        pts[base + 1] = groundY;
        pts[base + 2] = Math.sin(a0) * radius;
        pts[base + 3] = Math.cos(a1) * radius;
        pts[base + 4] = groundY;
        pts[base + 5] = Math.sin(a1) * radius;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pts, 3));
      return { radius, geometry: g };
    });
  }, []);

  const axes = useMemo(() => {
    // LiDAR sensor axes at origin: +X_L right (red), +Y_L forward -> -Z_R (emerald), +Z_L up -> +Y_R (sky)
    const makeLine = (to: [number, number, number]) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute(
        'position',
        new THREE.BufferAttribute(new Float32Array([0, 0, 0, ...to]), 3)
      );
      return g;
    };
    return {
      xRight: makeLine([3.0, 0, 0]),
      yForward: makeLine([0, 0, -3.0]),
      zUp: makeLine([0, 2.2, 0]),
    };
  }, []);

  return (
    <group>
      {ringGeometries.map(({ radius, geometry }) => (
        <lineSegments key={radius} geometry={geometry}>
          <lineBasicMaterial
            color={radius === 50 ? '#334155' : '#1e293b'}
            transparent
            opacity={0.75}
          />
        </lineSegments>
      ))}
      <lineSegments geometry={axes.xRight}>
        <lineBasicMaterial color="#ef4444" />
      </lineSegments>
      <lineSegments geometry={axes.yForward}>
        <lineBasicMaterial color="#22c55e" />
      </lineSegments>
      <lineSegments geometry={axes.zUp}>
        <lineBasicMaterial color="#38bdf8" />
      </lineSegments>
    </group>
  );
}

function CameraController({
  cameraCommand,
  selectedCuboid,
}: {
  cameraCommand: CameraCommand;
  selectedCuboid: Cuboid3D | null;
}) {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);

  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;

    if (cameraCommand.kind === 'focus-selected' && selectedCuboid) {
      const t = cuboidToRenderTransform(selectedCuboid);
      const dist = Math.max(...selectedCuboid.size, 4) * 2.4;
      controls.target.set(t.position[0], t.position[1], t.position[2]);
      camera.position.set(
        t.position[0] - dist * 0.65,
        t.position[1] + dist * 0.7,
        t.position[2] + dist * 0.85
      );
      controls.update();
      return;
    }

    if (cameraCommand.kind === 'top-down') {
      controls.target.set(0, -0.8, -14);
      camera.position.set(0, 38, -13.99);
      controls.update();
      return;
    }

    // Default chasing perspective behind ego vehicle looking forward (-Z_R = +Y_L)
    controls.target.set(0, -0.6, -14);
    camera.position.set(-9.5, 11.5, 8.5);
    controls.update();
  }, [camera, cameraCommand, selectedCuboid]);

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.1}
      minDistance={1.5}
      maxDistance={130}
    />
  );
}

export function PerspectiveViewport({
  pointsXyzi,
  cuboids,
  selectedTrackId,
  hiddenTrackIds,
  pointColorMode,
  pointSize,
  colorBy,
  fillOpacity,
  selectedOpacity,
  showOrientation,
  showBorders,
  showGridAndAxes,
  provenance,
  cameraCommand,
  onSelectTrack,
}: PerspectiveViewportProps) {
  const selectedCuboid = useMemo(
    () => cuboids.find((c) => c.trackId === selectedTrackId) ?? null,
    [cuboids, selectedTrackId]
  );

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#05070a] select-none">
      <Canvas
        camera={{ position: [-9.5, 11.5, 8.5], fov: 50, near: 0.2, far: 300 }}
        onPointerMissed={() => onSelectTrack(null)}
      >
        <color attach="background" args={['#05070a']} />
        {showGridAndAxes && <EgoReferenceGuides />}
        {pointsXyzi && pointsXyzi.length >= 4 && (
          <PointCloudLayer
            pointsXyzi={pointsXyzi}
            colorMode={pointColorMode}
            pointSize={pointSize}
          />
        )}
        <CuboidLayer
          cuboids={cuboids}
          selectedTrackId={selectedTrackId}
          hiddenTrackIds={hiddenTrackIds}
          colorBy={colorBy}
          fillOpacity={fillOpacity}
          selectedOpacity={selectedOpacity}
          showOrientation={showOrientation}
          showBorders={showBorders}
          onSelectTrack={onSelectTrack}
        />
        <CameraController
          cameraCommand={cameraCommand}
          selectedCuboid={selectedCuboid}
        />
      </Canvas>

      {/* Coordinate triad legend */}
      <div className="pointer-events-none absolute top-2.5 left-3 flex items-center gap-3 rounded border border-slate-800/90 bg-slate-950/80 px-2.5 py-1 font-mono text-[11px] text-slate-300">
        <span className="font-semibold text-slate-100">Perspective 3D</span>
        <span className="text-slate-600">|</span>
        <span>
          <strong className="text-red-400">+X</strong> right
        </span>
        <span>
          <strong className="text-emerald-400">+Y</strong> fwd
        </span>
        <span>
          <strong className="text-sky-400">+Z</strong> up
        </span>
      </div>

      {/* Honest provenance watermark directly inside the 3D canvas */}
      {provenance === 'mock' && (
        <div
          aria-label="Mock data watermark"
          className="pointer-events-none absolute right-3 bottom-2.5 rounded border border-amber-500/45 bg-amber-950/75 px-2.5 py-1 font-mono text-[11px] font-medium tracking-wide text-amber-200"
        >
          MOCK DATA · SYNTHETIC LIDAR SWEEP
        </div>
      )}

      {/* Subtle Orbit/Pan/Zoom mouse hint */}
      <div className="pointer-events-none absolute bottom-2.5 left-3 rounded bg-slate-950/75 px-2 py-0.5 text-[11px] text-slate-400">
        Left drag: orbit · Right drag: pan · Wheel: zoom · Click box: inspect
      </div>
    </div>
  );
}
