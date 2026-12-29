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
        log = ver.LOG.read_text(encoding="utf-8")
        self.assertEqual(readme, ver.make_readme(readme, log))
        current = readme.split("<!-- version-current:start -->")[1].split("<!-- version-current:end -->")[0]
        self.assertIn("## 当前版本 v" + version, current)
        self.assertIn(f"/releases/download/v{version}/xuhuan-planner-{version}.zip", current)
        for change in ver.latest(log)["changes"]:
            self.assertIn("- " + change, current)
        history = readme.split("<!-- version-history:start -->")[1].split("<!-- version-history:end -->")[0]
        headers = list(ver.HEADER.finditer(log))
        self.assertEqual(history.count("<details>"), len(headers) - 1)
        for i, header in enumerate(headers[1:], start=1):
            end = headers[i + 1].start() if i + 1 < len(headers) else len(log)
            self.assertEqual(history.count(f"<strong>v{header[1]}</strong>"), 1)
            self.assertIn(log[header.end():end].strip(), history)

    def test_readme_moves_old_notes_into_history_once(self):
        doc = ("Intro\n<!-- version-current:start -->\n<!-- version-current:end -->\nKeep this guide\n"
               "<!-- version-history:start -->\n<!-- version-history:end -->\nEnd")
        log = "# 更新记录\n\n## 1.0.0\n\n- 首版\n"
        new_log = ver.make_log(log, "1.0.0", "1.0.1", ["新版"], "2026-12-29")
        out = ver.make_readme(ver.make_readme(doc, log), new_log)
        self.assertEqual(out, ver.make_readme(out, new_log))
        self.assertEqual(out.count("- 首版"), 1)
        self.assertLess(out.index("- 新版"), out.index("Keep this guide"))
        self.assertLess(out.index("Keep this guide"), out.index("- 首版"))
        self.assertTrue(out.endswith("End"))
        with self.assertRaises(ValueError):
            ver.make_readme("Missing markers", new_log)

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
