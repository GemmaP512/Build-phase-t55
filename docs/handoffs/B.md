# Developer B · backend and LiDAR
- Active writer B (owner authorized), feat/backend-integration from main 7792bea0b5e21b0959c83eca7f14fa3c989a3c31. API 0.1 draft.
- WIP M0. Reviewed prior Tranh_Backend_v0.1.zip and Phase 1.1. No existing server or other remote branch. Changes in docs/API_CONTRACT.md and docs/handoffs/B.md only.
- Checked JSON examples and staged whitespace. Runtime NOT RUN. Import annotate blocked by missing cv2. No models, fixtures or GPU found.
- Next adapt prior isolated worker to synthetic LiDAR. A to review routes, geometry and media semantics. Owner approval and local resources required for real run.

## M1 · READY FOR REVIEW

- Active writer B on feat/backend-integration, base 7792bea, contract v0.1 provisional (draft ae49c15). Owner approved backend branch publication.
- Changed server/ (FastAPI, isolated mock worker, geometry, fixtures, launch and tests), docs/API_CONTRACT.md and this handoff. No engine, registry or frontend edits.
- Python 3.12, python -m unittest discover -s server/tests -v passed 9/9. TestClient warns about future httpx deprecation. python -m server + python -m server.smoke passed on loopback with 29696/29696/29696/16400 bytes. Synthetic binary and ASCII PCD parser exercised. No model inference.
- Real CLI setup NOT RUN. cv2 unavailable, no approved real sample, weights or GPU verified. No CVAT calls. Only mock supervisor events are exposed.
- Next for A (frontend checkpoint b9e0ac3) review v0.1 and validate +45° heading, frame 3 outside, mock banner and proxy origin behavior. B to verify CLI options and run a real spike once approved dependencies, local PCD, weights and hardware are available.

## M2 · WIP, target-machine verification required

- B, feat/backend-integration after 5c03778. API 0.1 extension for human review.
- Changed server/local.py, real.py, geometry.py, main.py, worker.py,
  requirements-real.txt, tests/test_local.py, README and both backend docs.
- python -m unittest discover -s server/tests passed 18/18. Tested real CLI
  parsing, generated PCD/bin, adapter, tracking and serialization with stubbed
  detector outputs, missing weights and checksum rejection. No GPU or real
  inference evidence. No Windows execution in this Linux environment.
- Next run server.real --run against owner-local nuScenes and pinned weights.
  Record device, digest, memory, elapsed time, box alignment and track count.
  Coordinate API provenance and dataset ID with A before frontend integration.

## Windows launcher from source

B, feat/backend-integration, after ada3e62. Added server/Start_nuScenes.cmd,
server/Start_nuScenes.py and server/.gitignore, updated server/README.md.
The launcher uses this checkout directly. Python compilation and all 18 tests
passed on Linux. Windows execution and real inference still pending.
