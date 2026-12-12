# LiDAR integration review

Backend a4c9ec4 (main via PR #1) and frontend 6353f85. This note supersedes
the earlier pending API alignment in the two role handoffs.

Local API now uses v0.1 through loopback Vite and recovers the latest run.
The server owns inference settings. The data badge follows actual provenance.
Frontend changes cover Vite, HTTP adapter, types, store, App, inspector,
README and the repeatable smoke test. No engine or registry changes.

Passed on the combined tree with synthetic data

- python -m unittest discover -s server/tests (18)
- npm run typecheck, npm test (8) and npm run build in frontend/
- node smoke-local.mjs with python -m server (4 frames, outside key,
  blocked foreign origin and restored run)

The production JS bundle exceeds the Vite chunk warning threshold. Real
nuScenes inference, Windows launch and visual GPU validation remain unverified.
