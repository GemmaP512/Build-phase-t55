# LiDAR Studio API v0.1

PROPOSED wire format for A's review under V3. A owns TypeScript and rendering.
The earlier multi-task mock draft remains in Tranh_Backend_v0.1.zip. This slice exposes lidar3d only.

## Local HTTP

One process, one user, http://127.0.0.1:8712. Allow Host 127.0.0.1:8712 or localhost:8712 and matching HTTP Origin if present. For Vite use a same-origin /api proxy that validates the browser origin before forwarding with backend Host and matching Origin. No wildcard CORS. POST requires application/json with Content-Length up to 8192 bytes. No paths, credentials, model flags or arbitrary options. Display persistent MOCK DATA and watermark on mock runs. Render log lines as text.

GET /api/tasks → 200

```json
{"version":"0.1","provenance":"mock","tasks":[{"id":"lidar3d","kind":"tracks","dimension":"3d","options":[]}],"capabilities":{"real":false,"push":false,"cancel":false,"progress":"indeterminate","sparse":false,"cameras":false}}
```

GET /api/datasets → 200

```json
{"version":"0.1","provenance":"mock","datasets":[{"id":"mock-pointcloud","name":"Synthetic pointcloud","modality":"pointcloud","frameCount":4,"origin":"local","hasCameras":false}]}
```

Only IDs listed by this server are accepted. Synthetic data is the sole enabled source. A future real deployment requires a server-side allowlist of approved immutable local directories, explicit real provenance and a verified worker. Never fall back to mock.

POST /api/runs → 202. Only options may be omitted.

```json
{"task":"lidar3d","datasetId":"mock-pointcloud","mode":"dry-run","provenance":"mock","options":{}}
```

Poll GET /api/runs/{runId} every 500 ms. GET /api/runs/current restores latest status. Both return 200 with the same schema as 202. Example with shortened opaque ID

```json
{"version":"0.1","provenance":"mock","task":"lidar3d","runId":"abc","state":"running","log":[{"t":1700000000000,"line":"[MOCK] Worker requested"}]}
```

running → done or error. Latest 100 events, t in Unix milliseconds, no percent. On error add error as below. One active run, no queue or cancel. New admission expires previous ID, result and URLs. Restart clears everything. Discard stale polls and release old object URLs. Fetch only after done. No-store media with X-API-Version and X-Provenance.

GET /api/runs/abc/result → 200. Illustrative one-frame result (the enabled fixture has four frames).

```json
{"version":"0.1","provenance":"mock","runId":"abc","task":"lidar3d","frames":[{"index":0,"number":0,"name":"mock-0","unit":"m","cameras":[],"calibration":null,"pointCloudUrl":"/api/runs/abc/frames/0/pointcloud","format":"f32-xyzi-le","fields":["x","y","z","intensity"],"pointCount":2,"byteLength":32,"bounds":{"min":[0,4,0],"max":[1,6,2]}}],"tracks":[{"id":"abc-t0","label":"mock-car","kind":"cuboid3d","dense":true,"keyframes":[{"frame":0,"outside":false,"geom":{"id":"abc-t0-f0","frame":0,"label":"mock-car","space":"lidar","kind":"cuboid3d","position":[0,5,1],"size":[4,2,2],"yaw":0.7853981633974483,"occluded":false,"outside":false}}]}],"totals":{"tracks":1}}
```

GET /api/runs/abc/frames/0/pointcloud → 200 application/octet-stream. Headerless interleaved little-endian float32 XYZI. The example above encodes [0,4,0,0,1,6,2,1]. DERIVED byteLength = 16 × pointCount, bounds over finite XYZ, null for empty. No decimation.

## Geometry and evidence

VERIFIED in Phase 1.1 §§1–4 at 7792bea. Frame index is zero-based in URLs and keyframes. number is the source frame number, defaulting to index offline. lidar3d.read_pcd handles ASCII and binary, absent intensity as zero and drops nonfinite rows. No binary_compressed. Raw CVAT cuboid has centre XYZ, rotation XYZ, full LWH and seven zeros. Only yaw-only cuboids accepted. Never send raw arrays as projected corners.

DERIVED track ID uses run ID plus track ordinal, stable within the immutable result. Dense means consecutive keys within the track lifetime. Draw only explicit keys with outside=false. Hide before first key, at outside and after last key. Reject sparse gaps, never interpolate. The final synthetic frame closes the track. Sweep axes right, forward, up. Yaw in radians CCW about +Z from +X along length. Metres explicit for mock, inferred for nuScenes and to be confirmed per real source. Suggested Three.js mapping (x,z,-y), heading (cos yaw,0,-sin yaw). At +45° heading points right and forward. Top uses XY, side YZ, front XZ with view direction agreed by A.

UNAVAILABLE real inference, confidence, calibrated projection, remote CVAT, writes, cancellation, sparse BEVFusion. Optional future camera reference would be {name,imageUrl,calibration:null} with run-scoped URL. Offline cameras are empty. No camera endpoint now.

## Failures

Example HTTP 409

```json
{"version":"0.1","provenance":"mock","error":{"type":"BUSY","message":"busy"}}
```

403 FORBIDDEN_ORIGIN or PUSH_DISABLED, 400 INVALID_JSON, 411 LENGTH_REQUIRED, 413 BODY_TOO_LARGE, 415 JSON_REQUIRED, 422 INVALID_REQUEST / UNKNOWN_TASK / INVALID_DATASET, 404 UNKNOWN_RUN / UNKNOWN_MEDIA, 409 BUSY / RESULT_UNAVAILABLE, 503 START_FAILED. A failed worker returns HTTP 200 status with state error and error.type ENGINE_EXIT, INVALID_GEOMETRY, MISSING_DEPENDENCY, WORKER_FAILED, WORKER_TIMEOUT or WORKER_PROTOCOL. Treat message as display text.

## M1 mock implementation

Implemented locally in server/ for review. The live mock frames 0–2 each have
1856 points and position [index, 5, 1] for mock-car. Frame 3 has 1025 points
and only an outside marker retaining the last geometry. All frames use
number = index. The examples above are abbreviated. See server/README.md
for the smoke test. The contract remains provisional pending frontend review.

## M2 local mode · proposed additive extension

Start with python -m server.real using the operator-selected directory. Same
routes and geometry as v0.1. For this process provenance and X-Provenance
are real, capabilities.real is true and the sole dataset is local-lidar.
The dataset is fixed on startup and cannot be changed via HTTP. Request body

```json
{"task":"lidar3d","datasetId":"local-lidar","mode":"dry-run","provenance":"real","options":{}}
```

Here dry-run means inference with no CVAT write. The server rejects a mismatch
of dataset or provenance. Frame name is the local basename and number is
the zero-based offline index. Varying frame counts, zero tracks and variable
track lengths are valid. The additional result.model object provides name
(CenterPoint), sha256, judge (boolean) and device (cpu or cuda). Never assume
the synthetic closing frame in real data. INVALID_INPUT denotes a rejected
file, changed checkpoint or local file access error. The real mode has no mock
fallback. Validate on target hardware before claiming real inference results.
