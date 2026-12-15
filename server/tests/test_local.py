import sys
import struct
import tempfile
from pathlib import Path
from types import SimpleNamespace
from unittest import TestCase
from unittest.mock import patch, Mock

from fastapi.testclient import TestClient
import lidar3d
from server import local, main, worker, real
from server.geometry import validate_real


class Local(TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name).resolve()
        self.folder = self.root / "samples" / "LIDAR_TOP"
        self.folder.mkdir(parents=True)
        self.name = "log__LIDAR_TOP__1000000.pcd.bin"
        self.data = struct.pack("<5f", 1, 2, 3, 40, 15)
        (self.folder/self.name).write_bytes(self.data)
        self.config = dict(local.select(self.root), judge=False, model="missing", digest="abc")
        self.job = dict(config=self.config, runId="test", task="lidar3d")

    def test_native(self):
        (self.folder/self.name).write_bytes(self.data+struct.pack("<5f", 3, 4, float("nan"), 30, 1))
        pcd, data = local.read_frame(str(self.folder), self.name)
        self.assertEqual(data, self.data[:16])
        self.assertEqual(lidar3d.read_pcd(pcd).tolist(), [[1, 2, 3, 40]])

    def test_order_and_gap(self):
        for n in (3500000, 2000000, 1500000):
            (self.folder/f"log__LIDAR_TOP__{n}.pcd.bin").write_bytes(self.data)
        self.assertEqual(len(local.select(self.root)["files"]), 3)
        self.assertEqual(len(local.select(self.root, 2)["files"]), 2)
        with self.assertRaises(local.InputError):
            local.select(self.root, start="../x")

    def test_exported_scene_names(self):
        scene = self.root / "scene-0103"
        scene.mkdir()
        names = ["001-1533151603547590.pcd.bin", "002-1533151604048025.pcd.bin"]
        for name in reversed(names):
            (scene/name).write_bytes(self.data)
        self.assertEqual(local.select(scene, 32)["files"], names)

    def test_corrupt(self):
        (self.folder/self.name).write_bytes(b"123")
        with self.assertRaises(local.InputError):
            local.read_frame(str(self.folder), self.name)
        with self.assertRaises(local.InputError):
            local.read_frame(str(self.folder), "../../other.pcd")

    def test_ascii(self):
        p = self.root/"1.pcd"
        header = b"FIELDS x y z\nTYPE F F F\nSIZE 4 4 4\nPOINTS 1\nDATA ascii\n"
        p.write_bytes(header+b"1 2 3\n")
        self.assertEqual(local.read_frame(str(self.root), p.name)[1], struct.pack("<4f",1,2,3,0))
        p.write_bytes(header.replace(b"POINTS 1", b"POINTS 999999999")+b"1 2 3\n")
        with self.assertRaises(local.InputError):
            local.read_frame(str(self.root), p.name)

    def test_missing_and_untrusted(self):
        self.assertEqual(main.launch(self.job)["error"], "INVALID_INPUT")
        with self.assertRaisesRegex(local.InputError, "UNTRUSTED_WEIGHTS"):
            local.weights(self.folder/self.name, False)

    def test_no_mock_fallback(self):
        with patch.object(main, "CONFIG", self.config), patch.dict(main.META, provenance="real"):
            with TestClient(main.app, base_url="http://127.0.0.1:8712") as c:
                self.assertTrue(c.get("/api/tasks").json()["capabilities"]["real"])
                self.assertEqual(c.get("/api/datasets").json()["datasets"][0]["frameCount"], 1)
                r = c.post("/api/runs", json=dict(task="lidar3d", datasetId="mock-pointcloud",
                                                  provenance="mock", mode="dry-run"))
                self.assertEqual(r.status_code, 422)

    def test_adapter_with_stub_detector(self):
        # Exercise actual CLI parser, adapter, tracker and CVAT serializer without torch weights.
        torch = SimpleNamespace(cuda=SimpleNamespace(is_available=lambda: False))
        box = dict(label="car", score=.99, centre=(2.,4.,1.), size=(4.,2.,2.),
                   yaw=.4, velocity=(0.,0.))
        with patch.dict(sys.modules, {"cv2": Mock(), "torch": torch}), \
                patch.object(local, "weights", return_value="abc"), \
                patch.object(lidar3d, "load_model", return_value=object()), \
                patch.object(lidar3d, "detect", return_value=[box]) as detect:
            result = local.infer(self.job, self.root)
            self.assertEqual(result["tracks"][0]["label"], "Car")
            self.assertEqual(validate_real(self.job, result, self.root), [self.data[:16]])
            detect.return_value = []
            empty = local.infer(self.job, self.root)
            self.assertEqual(empty["tracks"], [])
            validate_real(self.job, empty, self.root)
            result["frames"][0]["pointCount"] = 0
            with self.assertRaises(ValueError):
                validate_real(self.job, result, self.root)

    def test_bad_download_never_installed(self):
        with patch.object(real, "ROOT", self.root), patch("urllib.request.urlopen") as url:
            url.return_value.__enter__.return_value.read.return_value = b"bad"
            with self.assertRaisesRegex(local.InputError, "CHECKSUM"):
                real.fetch(lidar3d)
            self.assertFalse((self.root/"models"/lidar3d.WEIGHTS).exists())

    def test_multiple_frames_and_judge(self):
        for n in (1500000, 2000000, 2500000):
            (self.folder/f"log__LIDAR_TOP__{n}.pcd.bin").write_bytes(self.data)
        self.config.update(local.select(self.root), judge=True)
        torch = SimpleNamespace(cuda=SimpleNamespace(is_available=lambda: False))
        with patch.dict(sys.modules, {"cv2": Mock(), "torch": torch}), \
                patch.object(local, "weights", return_value="abc"), \
                patch.object(lidar3d, "load_model", return_value=object()), \
                patch.object(lidar3d, "detect", return_value=[]) as cp, \
                patch.object(local.pointpillars, "load_model", return_value=object()), \
                patch.object(local.pointpillars, "detect", return_value=[]) as pp:
            result = local.infer(self.job, self.root)
            self.assertEqual(len(validate_real(self.job, result, self.root)), 4)
            self.assertEqual((cp.call_count, pp.call_count), (4, 4))
            self.assertTrue(result["model"]["judge"])
