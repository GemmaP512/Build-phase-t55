# Developer A Handoff — Thanh (Frontend & 3D Studio)

```
ROLE / ACTIVE WRITER: Developer A (Thanh) — Frontend & 3D LiDAR Studio
BRANCH / BASE / CONTRACT VERSION: feat/frontend-thanh / base 7792bea (origin/main) / provisional-0.1 (awaiting docs/API_CONTRACT.md from Developer B)
STATUS: WIP
COMPLETED / CHANGED FILES:
  - docs/TEAM_HANDOFF_V3.md, docs/roles/DEVELOPER_A_FRONTEND_3D.md, docs/roles/DEVELOPER_B_BACKEND_3D.md (M0)
  - frontend/package.json, frontend/package-lock.json, frontend/tsconfig.json, frontend/vite.config.ts, frontend/.gitignore, frontend/index.html
  - frontend/src/types/lidar.ts (provisional LiDAR-first contracts grounded in Phase 1.1 static findings)
  - frontend/src/lib/lidarGeometry.ts (right-handed LIDAR_TOP -> Three.js Y-up mapping, +45 deg cuboid transform, point-in-box counter, outside/sparse track resolver, Top/Side/Front slab projections)
  - frontend/src/lib/__tests__/lidarGeometry.test.ts (4 Vitest suites verifying axis mapping, +45 deg 8-corner equivalence, full LWH extent, point containment, and outside/sparse track handling)
  - frontend/src/mocks/syntheticLidar.ts (deterministic synthetic 32-beam XYZI sweep + +45 deg calibration cuboid + moving tracks + outside=true exit frame)
  - frontend/src/components/viewer3d/PointCloudLayer.tsx, CuboidLayer.tsx, PerspectiveViewport.tsx
  - frontend/src/App.tsx, frontend/src/main.tsx, frontend/src/index.css
TESTS (commands + outcomes or NOT RUN):
  - npm run test (in frontend/): PASS (1 file, 4 tests passed)
  - npm run typecheck (in frontend/): PASS (tsc --noEmit 0 errors)
  - npm run build (in frontend/): PASS (tsc -b && vite build)
KNOWN ISSUES:
  - M1 ships the 3D perspective foundation and mock frame/selection controls; full CVAT-inspired workspace panels (Top/Side/Front orthographic views, Object Inspector dock, Run/Dataset controls, Camera reference panel, and dual mock/HTTP API adapters) are next in M2/M3.
  - docs/API_CONTRACT.md from Developer B is not yet present; frontend types remain provisional.
NEXT SMALLEST TASK:
  - M2 & M3: Implement typed mock + HTTP API adapters (binary f32-xyzi-le reader, polling run monitor, disabled push guard) and complete the CVAT-inspired 3D workspace (Top/Side/Front orthographic views, Object list & inspector, Frame timeline, Dataset & Run panel, optional Camera reference panel with honest unavailable state, and store/adapter unit tests).
DEPENDENCIES / REQUESTS:
  - Developer B: publish draft docs/API_CONTRACT.md v0.1 when ready so provisional TS types and endpoint paths can be aligned.
```
