import { useMemo } from 'react';
import { lidarPointToRender } from '../../lib/lidarGeometry';
import { boxEdges, type GroundTruthBox } from '../../lib/reference';

export function GroundTruthLayer({ boxes }: { boxes: GroundTruthBox[] }) {
  const vertices = useMemo(() => {
    const data = new Float32Array(boxes.length * boxEdges.length * 6);
    let offset = 0;
    for (const box of boxes) {
      const corners = box.corners.map(lidarPointToRender);
      for (const [a, b] of boxEdges) {
        data.set(corners[a], offset);
        data.set(corners[b], offset + 3);
        offset += 6;
      }
    }
    return data;
  }, [boxes]);

  return (
    <lineSegments raycast={() => {}} frustumCulled={false} renderOrder={5}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[vertices, 3]} />
      </bufferGeometry>
      <lineBasicMaterial color="#ff86e1" transparent opacity={0.95} depthWrite={false} />
    </lineSegments>
  );
}
