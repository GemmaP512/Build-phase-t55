import { Html } from '@react-three/drei';
import { useMemo } from 'react';
import * as THREE from 'three';
import {
  colorForClass,
  colorForTrack,
  cuboidToRenderTransform,
} from '../../lib/lidarGeometry';
import type { Cuboid3D } from '../../types/lidar';

export type ColorByMode = 'label' | 'track';

interface CuboidLayerProps {
  cuboids: Cuboid3D[];
  selectedTrackId: string | null;
  hiddenTrackIds: ReadonlySet<string>;
  colorBy: ColorByMode;
  fillOpacity: number;
  selectedOpacity: number;
  showOrientation: boolean;
  showBorders: boolean;
  onSelectTrack: (trackId: string | null) => void;
}

const UNIT_BOX_GEOMETRY = new THREE.BoxGeometry(1, 1, 1);
const UNIT_EDGES_GEOMETRY = new THREE.EdgesGeometry(UNIT_BOX_GEOMETRY);

export function CuboidLayer({
  cuboids,
  selectedTrackId,
  hiddenTrackIds,
  colorBy,
  fillOpacity,
  selectedOpacity,
  showOrientation,
  showBorders,
  onSelectTrack,
}: CuboidLayerProps) {
  const headingLineGeometry = useMemo(() => {
    // Unit-box local +X is the cuboid heading direction: draw stem from centre (0,0,0) to front (+0.7, 0, 0)
    const pts = new Float32Array([
      0, 0, 0,
      0.72, 0, 0,
      0.72, 0, 0,
      0.54, 0, -0.18,
      0.72, 0, 0,
      0.54, 0, 0.18,
    ]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    return g;
  }, []);

  return (
    <group>
      {cuboids.map((cuboid) => {
        if (hiddenTrackIds.has(cuboid.trackId)) return null;
        const isSelected = cuboid.trackId === selectedTrackId;
        const baseColor =
          colorBy === 'track'
            ? colorForTrack(cuboid.trackId)
            : colorForClass(cuboid.label);
        const transform = cuboidToRenderTransform(cuboid);
        const opacity = isSelected ? selectedOpacity : fillOpacity;

        return (
          <group
            key={cuboid.id}
            position={transform.position}
            rotation={[0, transform.rotationY, 0]}
          >
            <mesh
              geometry={UNIT_BOX_GEOMETRY}
              scale={transform.scale}
              onClick={(e) => {
                e.stopPropagation();
                onSelectTrack(cuboid.trackId);
              }}
            >
              <meshBasicMaterial
                color={baseColor}
                transparent
                opacity={opacity}
                depthWrite={false}
                side={THREE.DoubleSide}
              />
            </mesh>

            {(showBorders || isSelected) && (
              <lineSegments geometry={UNIT_EDGES_GEOMETRY} scale={transform.scale}>
                <lineBasicMaterial
                  color={isSelected ? '#ffffff' : baseColor}
                  transparent
                  opacity={isSelected ? 1 : 0.92}
                />
              </lineSegments>
            )}

            {showOrientation && (
              <lineSegments geometry={headingLineGeometry} scale={transform.scale}>
                <lineBasicMaterial color={isSelected ? '#4ade80' : baseColor} />
              </lineSegments>
            )}

            {isSelected && (
              <Html
                position={[0, transform.scale[1] / 2 + 0.45, 0]}
                center
                style={{ pointerEvents: 'none' }}
              >
                <div className="whitespace-nowrap rounded-md border border-white/15 bg-[#13161c]/90 px-2 py-0.5 text-[11px] font-medium text-[#edf0f5] shadow-lg backdrop-blur-sm tabular-nums">
                  {cuboid.label}{' '}
                  <span className="text-[#8791a3]">· {cuboid.trackId}</span>
                </div>
              </Html>
            )}
          </group>
        );
      })}
    </group>
  );
}
