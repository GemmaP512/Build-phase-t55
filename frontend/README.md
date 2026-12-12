# auto-annotate | 3D LiDAR Studio (`frontend/`)

CVAT-inspired local-first 3D LiDAR annotation studio focused on `lidar3d` (Team Handoff V3).

## Commands

```bash
cd frontend
npm install
npm run dev         # http://127.0.0.1:5173 (proxies /api -> http://127.0.0.1:8000)
npm run test        # Vitest unit tests (geometry, binary XYZI decoder, store)
npm run typecheck   # tsc --noEmit
npm run build       # Production bundle check
```

## Coordinate & Geometry Conventions

- **Source LiDAR frame (`space: "lidar"`)**: nuScenes `LIDAR_TOP` right-handed metres (`+X` right, `+Y` forward, `+Z` up).
- **Three.js render mapping**: `(x_L, y_L, z_L) -> (x_L, z_L, -y_L)` with `scale = [L, H, W]` (full extents) and `rotation.y = +yaw` (radians CCW around `+Z_L` from `+X_L`). Verified against 8-corner direct projection in `src/lib/__tests__/lidarGeometry.test.ts`.
- **Orthographic views**: `Top`, `Side`, and `Front` slice a local 3D slab around the selected cuboid (or ego corridor when unselected).
- **Provenance & Safety**:
  - Mock mode uses procedural synthetic sweeps tagged `provenance: "mock"` with persistent banner/watermark and CVAT Push disabled.
  - Camera calibration is explicitly marked unavailable (`calibration: null`); no fabricated 3D-to-2D camera overlay is drawn.
  - Shared TypeScript contracts (`src/types/lidar.ts`) and HTTP endpoints (`src/api/lidarApi.ts`) are `provisional-0.1` awaiting Developer B's canonical `docs/API_CONTRACT.md`.
