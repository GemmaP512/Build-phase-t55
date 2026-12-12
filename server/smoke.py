"""Smoke-test a fresh, single-process server on loopback."""
import json
import time
from http.client import HTTPConnection


def request(path, body=None):
    conn = HTTPConnection("127.0.0.1", 8712, timeout=5)
    try:
        if body is None:
            conn.request("GET", path)
        else:
            conn.request("POST", path, json.dumps(body), {"Content-Type": "application/json"})
        response = conn.getresponse()
        data = response.read()
        if response.status != (202 if body else 200) or response.getheader("X-Provenance") != "mock":
            raise RuntimeError(f"Unexpected response {response.status} at {path}")
        return data if path.endswith("/pointcloud") else json.loads(data)
    finally:
        conn.close()


def main():
    if request("/api/tasks")["capabilities"]["real"]:
        raise RuntimeError("Requires mock backend")
    job = request("/api/runs", dict(task="lidar3d", datasetId="mock-pointcloud",
                                    mode="dry-run", provenance="mock", options={}))
    path = "/api/runs/" + job["runId"]
    end = time.monotonic() + 35
    while job["state"] == "running" and time.monotonic() < end:
        time.sleep(.2)
        job = request(path)
    if job["state"] != "done":
        raise RuntimeError(job)
    result = request(path + "/result")
    if len(result["frames"]) != 4 or not result["tracks"][0]["keyframes"][-1]["outside"]:
        raise RuntimeError("Unexpected fixture")
    for frame in result["frames"]:
        data = request(frame["pointCloudUrl"])
        if len(data) != frame["byteLength"] or len(data) != frame["pointCount"] * 16:
            raise RuntimeError("Unexpected XYZI length")
        print("MOCK", frame["index"], frame["pointCount"], "points", len(data), "bytes")


if __name__ == "__main__":
    main()
