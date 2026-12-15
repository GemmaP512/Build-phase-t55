import { DrawSurface } from './DrawSurface';
import type { Footprint } from '../../lib/cuboidEditing';
import { useStudioStore } from '../../store/studioStore';
import { GroundTruthLayer } from './GroundTruthLayer';
import type { GroundTruthBox } from '../../lib/reference';
import { Edges, OrbitControls } from '@react-three/drei';
import { Canvas, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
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
  kind: 'reset' | 'focus-selected' | 'top-down' | 'fit-cloud';
  centre?: [number, number, number];
  radius?: number;
}

interface PerspectiveViewportProps {
  range?: number;
  groundTruth?: GroundTruthBox[];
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
  onPlaceSelected: (position: [number, number, number]) => void;
  onSelectTrack: (trackId: string | null) => void;
}

function EgoReferenceGuides({ range }: { range?: number }) {
  const groundY = -1.65;
  const ringGeometries = useMemo(() => {
    return [10, 25, 30, 40, 50].map((radius) => {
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
            color={radius === range ? '#5eead4' : radius === 50 ? '#334155' : '#1e293b'}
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

  const lastCommand = useRef<CameraCommand | null>(null);
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls || lastCommand.current === cameraCommand) return;
    lastCommand.current = cameraCommand;
    if (cameraCommand.kind === 'fit-cloud' && cameraCommand.centre) {
      const [x, y, z] = cameraCommand.centre;
      const distance = Math.max(3, cameraCommand.radius ?? 10) * 3;
      controls.target.set(x, z, -y);
      camera.position.set(x - distance * 0.6, z + distance * 0.65, -y + distance * 0.65);
      controls.maxDistance = Math.max(130, distance * 3);
      camera.far = Math.max(300, distance * 5);
      camera.updateProjectionMatrix();
      controls.update();
      return;
    }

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
  range,
  groundTruth,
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
  onPlaceSelected,
}: PerspectiveViewportProps) {
  const drawing = useStudioStore(s => s.drawingLabel);
  const [draft, setDraft] = useState<Footprint | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const selectedCuboid = useMemo(
    () => cuboids.find((c) => c.trackId === selectedTrackId) ?? null,
    [cuboids, selectedTrackId]
  );

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#080a0e] select-none">
      <Canvas
        onCreated={({ camera }) => { cameraRef.current = camera as THREE.PerspectiveCamera; }}
        camera={{ position: [-9.5, 11.5, 8.5], fov: 50, near: 0.2, far: 300 }}
        onPointerMissed={() => onSelectTrack(null)}
      >
        <color attach="background" args={['#080a0e']} />
        {showGridAndAxes && <EgoReferenceGuides range={range} />}
        {pointsXyzi && pointsXyzi.length >= 4 && (
          <PointCloudLayer
            pointsXyzi={pointsXyzi}
            onPlace={selectedCuboid ? onPlaceSelected : undefined}
            colorMode={pointColorMode}
            pointSize={pointSize}
          />
        )}
        {groundTruth && <GroundTruthLayer boxes={groundTruth} />}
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
        {draft && drawing && (
          <mesh position={cuboidToRenderTransform(draft).position} rotation={[0, draft.yaw, 0]}
            scale={cuboidToRenderTransform(draft).scale}>
            <boxGeometry />
            <meshBasicMaterial color="#61ffda" transparent opacity={0.4} depthWrite={false} />
            <Edges color="#bafff1" />
          </mesh>
        )}
        <CameraController
          cameraCommand={cameraCommand}
          selectedCuboid={selectedCuboid}
        />
      </Canvas>

      {/* Coordinate triad pill */}
      <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-2.5 rounded-lg border border-white/[0.08] bg-[#13161c]/80 px-2.5 py-1 text-[11px] text-[#9ca4b3] backdrop-blur-md">
        <span className="font-medium text-[#edf0f5]">Perspective</span>
        <span className="h-3 w-px bg-white/[0.1]" />
        <span className="tabular-nums">
          <strong className="font-medium text-rose-400/90">+X</strong> right
        </span>
        <span className="tabular-nums">
          <strong className="font-medium text-emerald-400/90">+Y</strong> fwd
        </span>
        <span className="tabular-nums">
          <strong className="font-medium text-[#7aa6f7]">+Z</strong> up
        </span>
      </div>

      {/* Subtle, honest provenance watermark inside the 3D viewport */}
      {provenance === 'mock' && (
        <div
          aria-label="Mock data watermark"
          className="pointer-events-none absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-lg border border-[#e2a856]/25 bg-[#13161c]/80 px-2.5 py-1 text-[11px] font-medium text-[#e6b973] backdrop-blur-md"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-[#e2a856]" />
          Mock preview · synthetic sweep
        </div>
      )}

      {drawing && pointsXyzi && <DrawSurface camera={cameraRef} points={pointsXyzi} label={drawing}
        draft={draft} preview={setDraft} />}
      {/* Quiet interaction hint */}
      <div hidden={!!drawing} className="pointer-events-none absolute bottom-3 left-3 rounded-lg bg-[#13161c]/70 px-2.5 py-1 text-[11px] text-[#7c8596] backdrop-blur-sm">
        Drag to orbit · Right-drag to pan · Scroll to zoom · Click box to inspect · Double-click a point to move the selected box
      </div>
    </div>
  );
}
