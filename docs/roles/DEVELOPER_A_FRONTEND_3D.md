# Developer A — Thanh | Frontend and 3D handoff V3

Read `docs/TEAM_HANDOFF_V3.md` first. It supersedes old A/B/C plans. Own all `frontend/`, including dependency manifest/lockfile, types, API adapter, shell, 3D viewer and tests; own `docs/handoffs/A.md`. Do not edit `server/` or write a competing `docs/API_CONTRACT.md`. Existing frontend or old B's work must be inspected and preserved; only remove unused 2D dependencies/components after reviewing usage and receiving human agreement. No reset/reclone, no broad cleanup, no repeat audit.

Goal: a compact CVAT-like 3D workspace for `lidar3d`, not a full CVAT clone. Use React/TS/Vite and Three.js/R3F; use existing compatible UI libraries and lockfile, no unnecessary package churn. No Konva or separate 2D viewer needed. Existing 2D task implementations in Python are untouched. No third developer dependency.

Independent sequence:
- Check current Git status and checkpoint; retain existing scaffold, settings, layout, mock adapter and usable prior 3D work. Read V3, targeted old Phase 1.1 geometry findings if needed; ignore superseded 2D/three-role scope.
- Implement one 3D viewport with synthetic XYZI Float32Array (explicit mock), known rotated cuboid, orbit/zoom/pan and fit. Map LiDAR axes consistently to rendering axes and test size/centre/yaw. Render points efficiently as BufferGeometry rather than thousands of DOM nodes. Avoid heavy assets and private data.
- Add frame navigation, selected-object state, list/inspector, top/side/front views, dataset/run controls, status/error and logs. Camera reference optional with explicit unavailable/no calibration state; no fabricated overlay. Outside tracks hidden; dense frames first. Sparse support only with tested semantics. No manual annotation editor.
- Make mock and real client share an interface. B writes API contract; use provisional types until review. Include run ID, frame index, provenance, optional capabilities, stable run-scoped track IDs and typed errors. No confidence on LiDAR unless real source supplies it. Real progress indeterminate unless measured. Push disabled in mock and unavailable until approved.
- Test type-check/build, geometry transform and selection/frame behavior with synthetic data. Then wire verified B API using a same-origin local proxy where appropriate. Actual real-model demo requires approved data/weights and runtime test.

Branch: `feat/frontend-thanh` (confirm actual branch). Commit/push small reviewed checkpoints with human authorization; follow V3 protocol. Before long work or quota risk update `docs/handoffs/A.md`, verify remote SHA. If quota ends, teammate may take over only through explicit transfer and exact pushed checkpoint. Deliver changed paths, actual tests, blockers and next task, not another architecture report.
