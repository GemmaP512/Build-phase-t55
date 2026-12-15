# Build-phase-t55 | Team handoff V3 — two developers, LiDAR-first

Status: proposed scope revision for human/owner confirmation. Replaces V1/V2 role assignments and 13-task UI implementation requirements. Repository: https://github.com/GemmaP512/Build-phase-t55. Historical static audit: 7792bea (not a target to reset to). Current Git state and previous implementation are unknown. Keep all existing work until reviewed. Read only relevant prior findings; do not repeat onboarding.

## 1. Product scope

Build one lightweight local-first CVAT-inspired 3D annotation demo using the existing Python auto-annotate engine. Prioritize `lidar3d` end-to-end. Workspace: data/run controls, point-cloud perspective viewport, cuboids, top/side/front orthographic views, selection and object inspector, frame navigation, logs/errors and visible provenance. Optional camera reference images when actually available, without claiming calibrated projection. Viewer/reviewer/launcher, not a manual annotation editor or full CVAT replacement.

*Superseded 2026-12-15 (ship commit 16102e5 and the fix round): the deployed studio also edits cuboids, shows the six nuScenes camera images with calibrated box projection, and replays precomputed `--lidar-bevfusion` boxes for scene-0103. It is still not a full CVAT replacement. See `DEMO.md` and `docs/handoffs/fix-2026-12-15.md`.*

**Scope decision to confirm:** no custom 2D viewer or Konva, no dedicated UI for the other 12 tasks or Day 11 in this MVP. This does not remove or alter those tasks in the engine. If the owner still requires all 13 tasks demonstrated, agree a separate minimal result-preview approach; do not silently claim full coverage. `cuboid3d` is projected image-space geometry, not true LiDAR 3D. No new database/cloud/user management. Dry-run/local data first. CVAT sources and push deferred until explicitly approved and tested; preserve existing policies.

## 2. Two roles and boundaries

| Role | Owns | Responsibilities |
|---|---|---|
| A (Thanh) | `frontend/`, `docs/TEAM_HANDOFF_V3.md`, `docs/handoffs/A.md` | Shared shell, dependencies/lockfile, TS contracts, API client, mock adapter, all 3D visualization, controls and UI integration |
| B (remaining teammate) | `server/`, `docs/API_CONTRACT.md`, `docs/handoffs/B.md` | Backend worker, engine adapters, point-cloud/geometry API, validation, tests and contract draft |
| Repo owner | Existing Python engine, root `tasks.json`, engine tests | Approval for changes, local runtime/data/weights, final merge |

B is a role, not a specific previous developer. Confirm actual human ownership and branch first. If prior B already built 3D or prior C built backend, preserve and hand over existing work deliberately; swap role assignments if needed rather than duplicating implementation. Retire the third active role, not their code. Never delete branches or uncommitted work automatically. One file and branch, one active writer. Cross-boundary changes need explicit agreement. B writes the canonical API contract, A reviews and mirrors it in TS. No competing frontend scaffold or backend wrapper.

## 3. Verified static findings; not runtime evidence

- `annotate.ADAPTERS[task](frames, label_map, args)` returns shapes/tracks and totals; existing demos reuse it. CLI setup/validation/data policy must still be preserved. Options are not fully specified by `tasks.json`; inspect relevant parser/setup only.
- `lidar3d` produces true cuboid tracks. Raw CVAT 3D cuboid has 16 floats: centre position[3], rotation[3], scale[3], seven zeros. Scale is full length/width/height; yaw in radians, positive CCW around +Z from +X. Engine typically writes (0,0,yaw). Keep raw separate from normalized geometry. Source: `cvatkit.py` L1007-1050, `annotate.py` L3536-3550 at audit baseline.
- Sweep coordinates x right, y forward, z up; metres inferred for nuScenes, verify actual dataset. Define/test source-to-render axes (for example x,y,z -> x,z,-y with matching yaw; do not mix conventions). Test known +45 degree cuboid and all orthographic views.
- `lidar3d.read_pcd(bytes)` reads ASCII/binary PCD, returns N x 4 float32 xyzi; absent intensity zero; nonfinite rows filtered. No binary_compressed support. `pcd3d.py` is not the universal parser. Source: `lidar3d.py` L34-142.
- Tracks lack internal ID; assign stable run-scoped IDs, preserve 0-based frame index vs CVAT frame number and `outside`. Default LiDAR output dense, BEVFusion may be sparse. Do not invent interpolation; either support explicit tested interpolation/expansion or mark sparse unsupported in MVP. *Superseded 2026-12-15: the demo replays sparse `--lidar-bevfusion` output with CVAT's filled frames already expanded in the export and tagged by `sourceKeyframe`. The client does not interpolate on load. After a user edits a box, it becomes a keyframe and the browser re-interpolates the CVAT-filled boxes between it and the track's neighbouring keyframes the way CVAT does (centre and size linear, yaw the short way round; `reinterpolateAround` in `frontend/src/lib/cuboidEditing.ts`). A side with no keyframe beyond it (track end, outside marker, end of the loaded frames) is left as it is.*
- Camera images may exist as CVAT related context images; offline folders do not normally supply them. Actual calibration not available in current engine; `camreview.py` has approximate constants only. No invented camera overlay. *Superseded 2026-12-15 for the nuScenes demo only: `reference.json` carries real nuScenes LiDAR-to-pixel matrices and the camera panel projects boxes with them. The engine and the HTTP API still have no calibration.*
- Review flags, model confidence and ensemble agreement are different. No score on default LiDAR tracks verified. No invented confidence. *Superseded 2026-12-15: a 4-line side channel in `annotate.py` records per-frame detector scores for the server, and the replay carries the exported frame and track scores. Review flags are still separate from scores.* Quality rules are limited; `ok` only means no triggered checks.
- Worker subprocess proposed to isolate SystemExit and process-global stderr changes. No cooperative cancel. Only Day 11 determinate progress callback established; LiDAR should show indeterminate progress and actual logs. Do not implement untested cancel or cancel during CVAT writes.
- Existing Day 11 HTTP API is unrelated to general LiDAR integration. New API below is proposed, not present. Real runtime not verified. Fixtures and weights may be absent from Git. Do not download or use private samples without approval.

## 4. Shared contract and milestones

B publishes draft `docs/API_CONTRACT.md` v0.1; A reviews. Use `docs/planning/phase1_1_contract_verification.md` sections 1-4 for technical evidence if available; it predates this scope revision and is not the authority on roles or MVP. `phase1_blueprint.md` is historical. Draft endpoint set: GET tasks/capabilities or a lidar3d capability, GET datasets (allowlisted local folders), POST runs (dry-run), GET run status, GET result, GET frame pointcloud (binary xyzi), optional camera media. Exact names, schemas and errors must be agreed; polling first, SSE optional. Include example payloads and contract version. Prefer small stable interface over every future option. A can build mock-first against provisional types; label provisional, do not freeze unilaterally. B does not need A's foundation to begin.

M0: review current branches/diffs, agree scope and ownership, publish V3 docs; preserve previous checkpoints. A builds/continues minimal existing React/Vite/TS scaffold (Tailwind/shadcn only as useful, Three.js/R3F). B drafts contract independently.
M1: A renders synthetic point cloud and known cuboid in perspective, selection and frame controls, clearly mocked. B builds fake-worker/local API slice after owner approval, verifies adapter setup with approved local sample and weights when available.
M2: A adds orthographic views, inspector and run UI; B normalizes dense tracks, media and run results, tests atomic run admission/errors and actual dry-run. Agree and test contract.
M3: connect real adapter to verified API, run approved sample end-to-end, polish demo, record actual coverage. Only then consider optional camera, sparse tracks, extra tasks or CVAT write flow. No need to implement old 2D or third-person milestones.

Definition of done: real LiDAR dry-run with approved input and weights, actual logs/status, point cloud and matching cuboid geometry, frame selection, 3D views and inspector, error states; mocks explicitly marked and push disabled. If runtime is blocked, label demo mock-only or partial. Never equate static audit/mock tests with real inference.

## 5. Git and quota continuity

A: `feat/frontend-thanh`; B: `feat/backend-integration` or existing agreed backend branch. If existing work is on `feat/frontend-3d`, do not abandon it; arrange reviewed handoff. Use owner-approved integration target (e.g. `develop/studio` if already used) or reviewed PR to main if appropriate. Do not add a branch merely for ceremony. No direct push to main/integration, no force-push, no automatic merge/reset/clean/rebase/stash. Check actual branch, HEAD, working tree, remote branches and authorized fetch before editing. Preserve dirty work and reconcile overlap with humans first.

Humans may authorize agents in advance to commit/push scoped checkpoints to their own feature branch only. Otherwise humans do it. Save after every coherent unit and before long changes/model switches, not just when quota is nearly gone. Review actual/staged diff, stage explicit reviewed paths, run relevant checks or mark NOT RUN, record honest WIP state. Never stage .env, keys, private data, weights, caches, venv or build output. WIP allowed on feature branch, not ready to merge. Verify remote SHA matches local commit using `git rev-parse HEAD` and `git ls-remote --heads origin <actual-branch>`. Share branch and full SHA in team chat. Update own handoff before commit:

```
ROLE / ACTIVE WRITER:
BRANCH / BASE / CONTRACT VERSION:
STATUS: WIP | BLOCKED | READY FOR REVIEW
COMPLETED / CHANGED FILES:
TESTS (commands + outcomes or NOT RUN):
KNOWN ISSUES:
NEXT SMALLEST TASK:
DEPENDENCIES / REQUESTS:
```

Takeover: original human pauses their agent, commits/pushes reviewed local work, reports SHA and unpushed changes. Explicitly transfer named paths and active-writer status. Recipient fetches and creates takeover branch at exact agreed SHA in a clean checkout (separate worktree if dirty); do not continue two competing PRs for the same scope. Original writer resumes only after handback. A teammate cannot recover unpushed work from GitHub. Same-branch takeover only after explicit exclusive handoff and clean synchronization.

## 6. Safety and current limits

FastAPI wrapper/dependencies and real local model runs require owner approval. Bind loopback, validate Host/origin/content type, no arbitrary filesystem/command access, validate paths and options, one active run enforced atomically. Keep credentials server-side/terminal-only. Preserve remote data restrictions and local-only demo push guard; no remote CVAT access, unauthorized local copy/preview, or writes without approval. Mock mode banner/watermark and disabled push. No mock represented as real. No repeated whole-repo audit. This document alone does not authorize Git writes, installs, downloads or remote calls; human authorization controls those actions.
