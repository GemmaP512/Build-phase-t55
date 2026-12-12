"""Loopback only. Run a single Uvicorn process."""
import json
import subprocess
import sys
import tempfile
import threading
import time
import uuid
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, ConfigDict, Field
from starlette.exceptions import HTTPException as StarletteError

from . import fixtures as f
from .geometry import frame_info, validate_real

ROOT = Path(__file__).resolve().parents[1]
META = {"version": "0.1", "provenance": "mock"}
CONFIG = None
HOSTS = {"localhost:8712", "127.0.0.1:8712"}
LIMIT = 8192
app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None, redirect_slashes=False)


def failure(status, code):
    return JSONResponse({**META, "error": {"type": code, "message": code.replace("_"," ").lower()}},
                        status_code=status)


@app.exception_handler(StarletteError)
async def http_error(_, exc):
    return failure(exc.status_code, exc.detail if isinstance(exc, HTTPException) else "HTTP_ERROR")


@app.exception_handler(RequestValidationError)
async def bad_input(_, exc):
    return failure(422, "INVALID_REQUEST")


@app.middleware("http")
async def guard(req: Request, call_next):
    h = req.headers
    host = h.get("host")
    if (len(h.getlist("host")) != 1 or host not in HOSTS or
            h.getlist("origin") not in ([], ["http://" + host]) or
            h.get("sec-fetch-site") == "cross-site"):
        return failure(403, "FORBIDDEN_ORIGIN")
    if req.method == "POST":
        if len(h.getlist("content-type")) != 1 or h["content-type"].split(";")[0].strip().lower() != "application/json":
            return failure(415, "JSON_REQUIRED")
        length = h.get("content-length", "")
        if len(h.getlist("content-length")) != 1 or not length.isdecimal() or "transfer-encoding" in h:
            return failure(411, "LENGTH_REQUIRED")
        if len(length) > 5 or int(length) > LIMIT:
            return failure(413, "BODY_TOO_LARGE")
        body = await req.body()
        if len(body) != int(length):
            return failure(400, "INVALID_JSON")
        try:
            json.loads(body)
        except (ValueError, RecursionError):
            return failure(400, "INVALID_JSON")
    response = await call_next(req)
    response.headers.update({"Cache-Control": "no-store", "X-Content-Type-Options": "nosniff",
                             "X-Provenance": META["provenance"], "X-API-Version": "0.1"})
    return response


class Start(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    task: str
    datasetId: str
    mode: Literal["dry-run"]
    provenance: Literal["mock", "real"]
    options: dict = Field(default_factory=dict, max_length=0)


def launch(job):
    with tempfile.TemporaryDirectory() as tmp:
        dest = Path(tmp)/"result.json"
        proc = subprocess.run([sys.executable, "-B", "-m", "server.worker", str(dest)],
                              input=json.dumps(job).encode(), cwd=ROOT, timeout=1800 if "config" in job else 30,
                              stdout=subprocess.DEVNULL, stderr=None if "config" in job else subprocess.DEVNULL)
        if proc.returncode or not dest.is_file() or dest.stat().st_size > 16 << 20:
            raise ValueError()
        msg = json.loads(dest.read_text(encoding="utf8"))
        if msg["runId"] != job["runId"]:
            raise ValueError()
        if "error" in msg:
            if msg["error"] not in ("ENGINE_EXIT","INVALID_GEOMETRY","MISSING_DEPENDENCY","WORKER_FAILED","INVALID_INPUT"):
                raise ValueError()
        elif "config" in job:
            json.dumps(msg, allow_nan=False)
            msg["media"] = validate_real(job, msg["result"], dest.parent)
        else:
            result = msg["result"]
            if (result["task"] != "lidar3d" or len(result["frames"]) != f.COUNT or
                    result["totals"] != {"tracks": 1} or len(result["tracks"]) != 1):
                raise ValueError()
            track = result["tracks"][0]
            tid = job["runId"] + "-t0"
            if (track["id"] != tid or track["kind"] != "cuboid3d" or
                    not track["dense"] or len(track["keyframes"]) != f.COUNT):
                raise ValueError()
            json.dumps(msg, allow_nan=False)
            media = []
            for i, frame in enumerate(result["frames"]):
                path = dest.parent / f"{i}.bin"
                if not path.is_file() or path.stat().st_size > 2**20:
                    raise ValueError()
                data = path.read_bytes()
                if frame != frame_info(job["runId"], i, data):
                    raise ValueError()
                key = track["keyframes"][i]
                geom = key["geom"]
                if (key["frame"] != i or key["outside"] != (i == f.COUNT-1) or
                        geom["outside"] != key["outside"] or geom["frame"] != i or
                        geom["id"] != f"{tid}-f{i}" or geom["space"] != "lidar" or
                        geom["size"] != [4, 2, 2] or geom["yaw"] != f.YAW or
                        geom["position"] != f.center(min(i, f.COUNT-2))):
                    raise ValueError()
                media.append(data)
            msg["media"] = media
        return msg


def event(line):
    return {"t": int(time.time()*1000), "line": "[" + META["provenance"].upper() + "] " + line}


class Supervisor:
    def __init__(self):
        self.lock = threading.Lock()
        self.status = None
        self.output = None

    def start(self, task):
        with self.lock:
            if self.status and self.status["state"] == "running":
                raise HTTPException(409, "BUSY")
            job = dict(runId=uuid.uuid4().hex, task=task)
            initial = dict(**META, **job, state="running", log=[event("Worker requested")])
            if CONFIG:
                job["config"] = CONFIG
            self.status, self.output = initial, None
            try:
                threading.Thread(target=self.finish, args=(job,)).start()
            except RuntimeError:
                self.fail("START_FAILED")
                raise HTTPException(503, "START_FAILED")
            return initial

    def fail(self, code):
        self.status = dict(self.status, state="error", error=dict(type=code, message=code.lower().replace("_"," ")),
                           log=self.status["log"]+[event(code)])

    def finish(self, job):
        try:
            msg = launch(job)
            code = msg.get("error")
        except subprocess.TimeoutExpired:
            code = "WORKER_TIMEOUT"
        except Exception:
            code = "WORKER_PROTOCOL"
        with self.lock:
            if code:
                print("Worker failed:", code, flush=True)
                self.fail(code)
            else:
                if "config" in job:
                    result = msg["result"]
                    summary = "CenterPoint on %s, %d frames, %d tracks" % (
                        result["model"]["device"], len(result["frames"]), len(result["tracks"]))
                    print(summary, flush=True)
                else:
                    summary = "Validated fixture ready"
                self.output = msg
                self.status = dict(self.status, state="done",
                                   log=self.status["log"]+[event(summary)])

    def read(self, rid=None, key=None):
        with self.lock:
            if not self.status or (rid is not None and self.status["runId"] != rid):
                raise HTTPException(404, "UNKNOWN_RUN")
            if key is None:
                return self.status
            if not self.output:
                raise HTTPException(409, "RESULT_UNAVAILABLE")
            if key == "media":
                return self.output[key]
            return dict(**META, runId=rid, **self.output[key])


runs = Supervisor()


@app.get("/api/tasks")
def tasks():
    item = dict(id="lidar3d", dimension="3d", kind="tracks", options=[])
    return dict(**META, tasks=[item], capabilities=dict(push=False, cancel=False,
                real=bool(CONFIG), progress="indeterminate", sparse=False, cameras=False))


@app.get("/api/datasets")
def datasets():
    if CONFIG:
        return dict(**META, datasets=[dict(id="local-lidar", name="Local LiDAR",
                    modality="pointcloud", frameCount=len(CONFIG["files"]),
                    origin="local", hasCameras=False)])
    return dict(**META, datasets=[dict(id="mock-pointcloud", name="Synthetic pointcloud",
                modality="pointcloud", frameCount=f.COUNT, origin="local", hasCameras=False)])


@app.post("/api/runs", status_code=202)
def start(data: Start):
    if data.task != "lidar3d":
        raise HTTPException(422, "UNKNOWN_TASK")
    if data.provenance != META["provenance"]:
        raise HTTPException(422, "INVALID_REQUEST")
    if data.datasetId != ("local-lidar" if CONFIG else "mock-pointcloud"):
        raise HTTPException(422, "INVALID_DATASET")
    return runs.start(data.task)


@app.get("/api/runs/current")
def current():
    return runs.read()


@app.get("/api/runs/{rid}")
def status(rid: str):
    return runs.read(rid)


@app.get("/api/runs/{rid}/result")
def result(rid: str):
    return runs.read(rid, "result")


@app.get("/api/runs/{rid}/frames/{i}/{media}")
def frame(rid: str, i: str, media: str):
    blobs = runs.read(rid, "media")
    if media != "pointcloud" or i not in {str(j) for j in range(len(blobs))}:
        raise HTTPException(404, "UNKNOWN_MEDIA")
    return Response(blobs[int(i)], media_type="application/octet-stream")


@app.post("/api/runs/{rid}/push")
@app.post("/api/push")
def deny_push():
    raise HTTPException(403, "PUSH_DISABLED")
