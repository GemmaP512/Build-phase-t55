import math
import struct
import subprocess
import threading
import time
import unittest
from unittest.mock import patch

import lidar3d
from fastapi.testclient import TestClient

from server import main, worker
from server.geometry import dense_track, frame_info

BASE = "http://127.0.0.1:8712"
START = dict(task="lidar3d", datasetId="mock-pointcloud", mode="dry-run", provenance="mock")


class Api(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(main.app, base_url=BASE)
        self.addCleanup(self.client.close)
        main.runs = main.Supervisor()

    def start(self):
        response = self.client.post("/api/runs", json=START)
        self.assertEqual(response.status_code, 202, response.text)
        self.assertEqual(response.json()["state"], "running")
        return "/api/runs/" + response.json()["runId"]

    def wait(self, path):
        deadline = time.monotonic() + 10
        while time.monotonic() < deadline:
            status = self.client.get(path).json()
            if status["state"] != "running":
                return status
            time.sleep(.03)
        self.fail("worker stalled")

    def test_discovery(self):
        self.assertEqual(self.client.get("/api/runs/current").status_code, 404)
        tasks = self.client.get("/api/tasks").json()
        self.assertEqual([t["id"] for t in tasks["tasks"]], ["lidar3d"])
        self.assertFalse(tasks["capabilities"]["real"])
        self.assertEqual(self.client.get("/api/datasets").json()["datasets"][0]["frameCount"], 4)

    def test_roundtrip(self):
        path = self.start()
        status = self.wait(path)
        self.assertEqual(status["state"], "done", status)
        self.assertEqual(status, self.client.get("/api/runs/current").json())
        result = self.client.get(path+"/result").json()
        self.assertEqual(result["provenance"], "mock")
        keys = result["tracks"][0]["keyframes"]
        self.assertEqual([k["outside"] for k in keys], [False]*3 + [True])
        self.assertEqual(keys[1]["geom"]["size"], [4, 2, 2])
        self.assertAlmostEqual(keys[1]["geom"]["yaw"], math.pi/4)
        self.assertEqual(len(result["frames"]), 4)
        for frame in result["frames"]:
            r = self.client.get(frame["pointCloudUrl"])
            self.assertEqual(r.headers["content-type"], "application/octet-stream")
            self.assertEqual(r.headers["x-provenance"], "mock")
            self.assertEqual(r.headers["cache-control"], "no-store")
            self.assertEqual(len(r.content), frame["byteLength"])
            rows = list(struct.iter_unpack("<4f", r.content))
            self.assertEqual(len(rows), frame["pointCount"])
            for axis in range(3):
                values = [p[axis] for p in rows]
                self.assertEqual(frame["bounds"]["min"][axis], min(values))
                self.assertEqual(frame["bounds"]["max"][axis], max(values))
        for suffix in ["-1/pointcloud", "4/pointcloud", "0/image"]:
            self.assertEqual(self.client.get(path+"/frames/"+suffix).status_code, 404)
        with patch.object(main, "launch", return_value={"error": "ENGINE_EXIT"}):
            self.assertEqual(self.wait(self.start())["state"], "error")
        self.assertEqual(self.client.get(frame["pointCloudUrl"]).status_code, 404)
        self.assertEqual(self.client.get(path+"/result").status_code, 404)

    def test_busy(self):
        gate = threading.Event()

        def hold(job):
            gate.wait(5)
            return {"error": "WORKER_FAILED"}

        with patch.object(main, "launch", hold):
            path = self.start()
            try:
                self.assertEqual(self.client.get(path+"/result").status_code, 409)
                r = self.client.post("/api/runs", json=START)
                self.assertEqual(r.json()["error"]["type"], "BUSY")
            finally:
                gate.set()
            self.assertEqual(self.wait(path)["state"], "error")

    def test_protocol(self):
        for error, code in [(ValueError(), "WORKER_PROTOCOL"),
                            (subprocess.TimeoutExpired("test", 30), "WORKER_TIMEOUT")]:
            with patch.object(main, "launch", side_effect=error):
                self.assertEqual(self.wait(self.start())["error"]["type"], code)

    def test_guard(self):
        for h in [{"origin": "https://other.test"}, {"host": "other.test"},
                  {"sec-fetch-site": "cross-site"}]:
            self.assertEqual(self.client.get("/api/tasks", headers=h).status_code, 403)
        for body, code in [("{", 400), (" "*8193, 413)]:
            r = self.client.post("/api/runs", content=body, headers={"content-type": "application/json"})
            self.assertEqual(r.status_code, code)
        self.assertEqual(self.client.post("/api/runs", content="{}").status_code, 415)
        self.assertEqual(self.client.post("/api/push", json={}).status_code, 403)

    def test_allowlist(self):
        for extra in [dict(task="other"), dict(datasetId="../x"), dict(mode="push"),
                      dict(provenance="real"), dict(path="x"), dict(options={"weights": "x"})]:
            self.assertEqual(self.client.post("/api/runs", json=START | extra).status_code, 422)
        self.assertIsNone(main.runs.status)


class Geometry(unittest.TestCase):
    def test_ascii(self):
        blob = b"FIELDS x y z\nSIZE 4 4 4\nTYPE F F F\nPOINTS 2\nDATA ascii\n1 2 3\nnan 4 5\n"
        self.assertEqual(lidar3d.read_pcd(blob).tolist(), [[1, 2, 3, 0]])
        self.assertIsNone(frame_info("a", 0, b"")["bounds"])

    def test_invalid(self):
        shape = dict(type="cuboid", frame=0, points=[0]*6+[4, 2, 2]+[0]*7,
                     outside=False, occluded=False)
        with self.assertRaises(ValueError):
            dense_track("a", "car", [shape, dict(shape, frame=2)], 3)
        for index, value in [(3, .2), (6, 0), (5, math.nan)]:
            p = shape["points"].copy()
            p[index] = value
            with self.assertRaises(ValueError):
                dense_track("a", "car", [dict(shape, points=p)], 3)

    def test_errors(self):
        for exc, code in [(SystemExit(2), "ENGINE_EXIT"), (ValueError(), "INVALID_GEOMETRY"),
                          (ImportError(), "MISSING_DEPENDENCY"), (RuntimeError(), "WORKER_FAILED")]:
            def fail(*args):
                raise exc
            self.assertEqual(worker.execute({"runId": "x"}, None, fail)["error"], code)
