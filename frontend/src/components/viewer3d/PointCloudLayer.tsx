import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { buildRenderPointBuffers, type PointColorMode } from '../../lib/lidarGeometry';

interface PointCloudLayerProps {
  pointsXyzi: Float32Array;
  colorMode: PointColorMode;
  pointSize: number;
}

export function PointCloudLayer({
  pointsXyzi,
  colorMode,
  pointSize,
}: PointCloudLayerProps) {
  const geometry = useMemo(() => {
    const { positions, colors } = buildRenderPointBuffers(pointsXyzi, colorMode);
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geom.computeBoundingSphere();
    return geom;
  }, [pointsXyzi, colorMode]);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  return (
    <points geometry={geometry} frustumCulled={false}>
      <pointsMaterial
        size={pointSize}
        vertexColors
        sizeAttenuation={false}
        transparent
        opacity={0.95}
      />
    </points>
  );
}
