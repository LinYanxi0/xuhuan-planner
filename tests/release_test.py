"""Offline checks for the release contract. Never publish anything here."""
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import versioning as ver
from github_release import missing


class ReleaseTests(unittest.TestCase):
    def test_semver(self):
        self.assertEqual(ver.bump("1.1.1", "patch"), "1.1.2")
        self.assertEqual(ver.bump("1.1.1", "minor"), "1.2.0")
        self.assertEqual(ver.bump("1.1.1", "major"), "2.0.0")
        with self.assertRaises(ValueError):
            ver.bump("01.1.0", "patch")

    def test_repeat_and_conflict(self):
        original = "# 更新记录\n\n## 1.0.0\n\n- 初版\n"
        args = ("1.0.0", "minor", ["新增清空队伍"], "2026-12-26")
        new = ver.make_log(original, *args)
        self.assertEqual(ver.make_log(new, *args), new)
        with self.assertRaises(ValueError):
            ver.make_log(new, "1.0.0", "minor", ["冲突"], "2026-12-26")
        with self.assertRaises(ValueError):
            ver.latest(new + "\n## 1.0.0\n\n- 重复版本")

    def test_stamp_matches(self):
        meta = ver.check()
        self.assertTrue(meta["changes"])
        for page in ("index.html", "plan.html"):
            self.assertIn('src="version.js"', (ROOT / "web" / page).read_text(encoding="utf-8"))
        self.assertIn("XH_BUILD", (ROOT / "web/site.js").read_text(encoding="utf-8"))

    def test_missing_only(self):
        want = {"zip": "hash-A", "sum": "hash-B"}
        existing = [{"name": "zip", "state": "uploaded", "digest": "hash-A"}]
        self.assertEqual(missing(existing, want), ["sum"])
        with self.assertRaises(ValueError):
            missing(existing, {"zip": "different"})


if __name__ == "__main__":
    unittest.main()
