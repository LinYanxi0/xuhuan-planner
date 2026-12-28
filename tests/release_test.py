"""Offline checks for the release contract. Never publish anything here."""
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import versioning as ver
from github_release import missing


class ReleaseTests(unittest.TestCase):
    def test_readme_has_current_release_notes(self):
        version = ver.feature_version()
        readme = (ROOT / "README.md").read_text(encoding="utf-8")
        first_section = readme.split("\n## ", 2)[1]
        heading, _, notes = first_section.partition("\n")
        self.assertEqual(heading.strip(), "当前版本 v" + version)
        self.assertTrue(any(s.startswith("- ") and s[2:].strip() for s in notes.splitlines()))
        self.assertIn(f"/releases/download/v{version}/xuhuan-planner-{version}.zip", notes)

    def test_semver(self):
        self.assertEqual(ver.version_tuple("1.3.0"), (1, 3, 0))
        with self.assertRaises(ValueError):
            ver.version_tuple("01.1.0")

    def test_maintenance_keeps_version_and_history(self):
        text = "# 更新记录\n\n## 1.3.0 - 2026-12-26\n\n- 整队导入\n\n## 1.0.0\n\n- 初版\n"
        args = ("1.3.0", "1.3.0", ["构建检查", "构建检查"], "2026-12-27")
        result = ver.make_log(text, *args)
        self.assertEqual(result, text.replace("- 整队导入", "- 整队导入\n- 构建检查"))
        self.assertEqual(ver.make_log(result, *args), result)
        with self.assertRaises(ValueError):
            ver.make_log(result, "1.3.0", "1.2.0", ["内容"], "2026-12-27")

    def test_version_must_match_development(self):
        with self.assertRaises(ValueError):
            ver.stamp("# 更新记录\n\n## 99.10.1 - 2026-12-26\n\n- 错误版本\n")

    def test_repeat_and_conflict(self):
        original = "# 更新记录\n\n## 1.0.0\n\n- 初版\n"
        args = ("1.0.0", "1.3.0", ["新增整队导入"], "2026-12-26")
        new = ver.make_log(original, *args)
        self.assertEqual(ver.latest(new)["version"], "1.3.0")
        self.assertEqual(ver.make_log(new, *args), new)
        with self.assertRaises(ValueError):
            ver.make_log(new, "1.0.0", "1.3.0", ["冲突"], "2026-12-26")
        with self.assertRaises(ValueError):
            ver.latest(new + "\n## 1.0.0\n\n- 重复版本")

    def test_stamp_matches(self):
        meta = ver.check()
        self.assertTrue(meta["changes"])
        for page in ("index.html", "plan.html"):
            self.assertIn('src="site.js"', (ROOT / "web" / page).read_text(encoding="utf-8"))
        self.assertEqual(ver.feature_version(), meta["version"])

    def test_missing_only(self):
        want = {"zip": "hash-A", "sum": "hash-B"}
        existing = [{"name": "zip", "state": "uploaded", "digest": "hash-A"}]
        self.assertEqual(missing(existing, want), ["sum"])
        with self.assertRaises(ValueError):
            missing(existing, {"zip": "different"})


if __name__ == "__main__":
    unittest.main()
