# Local LiDAR API · MOCK DATA

Run from repository root in a separate Python 3.12 virtual environment.

```sh
python -m pip install -r server/requirements.txt
python -m unittest discover -s server/tests -v
python -m server
```

In a second terminal with the same environment run `python -m server.smoke`.
This starts a new synthetic job, expiring any previous result. Expect three
1856-point sweeps with a moving box and a 1025-point ground-only sweep.
Stop with Ctrl+C. Use a single process on 127.0.0.1:8712.

See [wire examples](../docs/API_CONTRACT.md) before configuring a local proxy.
There is no UI on /. Use GET /api/tasks to check connectivity.
The API stores only the latest job in memory. The child process reads generated
binary PCD with lidar3d and constructs known tracks with cvatkit. No inference,
user files, model downloads, remote access, CVAT writes or cancel endpoint.
Status logs contain supervisor events only. Worker output uses a private temporary
directory and a 1 MiB limit per file. The mock validation checks the specific
fixture and must be replaced with real-data validation before enabling inference.
