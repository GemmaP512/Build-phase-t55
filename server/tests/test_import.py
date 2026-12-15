from unittest import TestCase

from server.import_bevfusion import close_track


def make_track(frames):
    tid = "run-t1"
    keys = [dict(frame=i, outside=False, geom=dict(
        id=f"{tid}-f{i}", frame=i, label="Car", space="lidar", kind="cuboid3d",
        position=[float(i), 0., 0.], size=[4., 2., 1.5], yaw=.1, outside=False,
        confidence=.7, trackConfidence=.9, sourceKeyframe=i == frames[0],
        fit=dict(position=[float(i), 0., 0.], size=[4.1, 2., 1.5], yaw=.1)))
        for i in frames]
    return dict(id=tid, label="Car", kind="cuboid3d", dense=True, keyframes=keys)


class Import(TestCase):
    def test_outside_marker_after_early_end(self):
        track = close_track(make_track([3, 4, 5]), 32)
        keys = track["keyframes"]
        self.assertEqual([(k["frame"], k["outside"]) for k in keys],
                         [(3, False), (4, False), (5, False), (6, True)])
        last, tail = keys[-2]["geom"], keys[-1]["geom"]
        self.assertEqual((tail["id"], tail["frame"], tail["outside"]), ("run-t1-f6", 6, True))
        self.assertEqual((tail["position"], tail["size"], tail["yaw"]),
                         (last["position"], last["size"], last["yaw"]))
        self.assertEqual(tail["trackConfidence"], .9)
        self.assertNotIn("confidence", tail)
        self.assertNotIn("fit", tail)
        self.assertFalse(last["outside"])
        self.assertTrue(track["dense"])

    def test_no_marker_on_last_frame_or_twice(self):
        track = close_track(make_track([29, 30, 31]), 32)
        self.assertEqual(len(track["keyframes"]), 3)
        track = close_track(close_track(make_track([0, 2]), 32), 32)
        self.assertEqual([(k["frame"], k["outside"]) for k in track["keyframes"]],
                         [(0, False), (2, False), (3, True)])
