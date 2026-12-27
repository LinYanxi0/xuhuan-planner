"""Create a reproducible source and offline release from explicitly allowed files."""
from __future__ import annotations
from hashlib import sha256
from pathlib import Path
import re
import subprocess
import sys
import zipfile
from versioning import check, latest, LOG

ROOT = Path(__file__).resolve().parents[1]
VERSION = latest(LOG.read_text(encoding="utf-8"))["version"]
NAME = f"xuhuan-planner-{VERSION}"
OUTPUT = ROOT / "release"
PORTABLE = "虚环养成助手.html"
WEB = (
    "index.html plan.html logo.svg site.css engine.js growth.js catalog.js "
    "title-reader.js scan.js strokes.js overview.js training.js player-features.js review.js "
    "daily.js data-ui.js transfer.js site.js _headers"
).split()
SOURCES = [
    "LICENSE", "README.md", "使用说明.txt", "CHANGELOG.md", "NOTICE.md", "CONTRIBUTING.md",
    "SECURITY.md", "PRIVACY.md", "docs/DEPLOY.md", "docs/version.json", ".gitignore", ".gitattributes",
    ".github/ISSUE_TEMPLATE/bug.yml", ".github/ISSUE_TEMPLATE/data.yml",
    ".github/PULL_REQUEST_TEMPLATE.md", "tests/app.test.cjs",
    "scripts/offline.mjs", "scripts/release.py", "scripts/versioning.py",
    "scripts/github_release.py", "tests/release_test.py", ".github/workflows/release.yml",
] + ["web/" + name for name in WEB]

# A guardrail for common mistakes. Review changes manually before every release.
DENY = {
    "absolute user path": re.compile(r"(?i)(?:[a-z]:[\\/](?:Users|Documents and Settings)[\\/]|/(?:Users|home)/)[^\s/\\]+"),
    "deployment identifier": re.compile(r"\bappg(?:ver|dep|prj)_[0-9a-f]{16,}"),
    "private key": re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----"),
    "credential": re.compile(r"\b(?:gh[pousr]_|github_pat_|sk-[a-z]{2,}-)[a-zA-Z0-9_-]{18,}"),
    "captured progress": re.compile(r"#p=[A-Za-z0-9_-]{40,}"),
    "clipboard file": re.compile(r"codex-clipboard-[0-9a-f-]{20,}"),
    "credential in URL": re.compile(r"https?://[^\s/]+:[^\s/]+@"),
}

def clean(path: str) -> bytes:
    f = ROOT / path
    if not f.is_file() or f.is_symlink() or not f.resolve().is_relative_to(ROOT):
        raise ValueError(f"Expected regular project file {path}")
    data = f.read_text(encoding="utf-8-sig")
    for label, regex in DENY.items():
        if regex.search(data):
            raise ValueError(f"Review {path} ({label})")
    if "\x00" in data:
        raise ValueError(f"Unexpected binary content in {path}")
    return data.replace("\r\n", "\n").encode("utf-8")

def build() -> None:
    meta = check()
    if OUTPUT.is_symlink() or not OUTPUT.resolve().is_relative_to(ROOT):
        raise ValueError("Unexpected release folder")
    if {p.name for p in (ROOT / "web").iterdir()} != set(WEB):
        raise ValueError("Review web/ and the publication list before releasing")
    payload = {name: clean(name) for name in SOURCES}
    for name in WEB:
        if name.endswith(".js"):
            subprocess.run(["node", "--check", "web/" + name], cwd=ROOT, check=True)
    subprocess.run(["node", "--test", "tests/app.test.cjs"], cwd=ROOT, check=True)
    subprocess.run([sys.executable, "-B", "tests/release_test.py"], cwd=ROOT, check=True)
    subprocess.run(["node", "scripts/offline.mjs"], cwd=ROOT, check=True)
    payload[PORTABLE] = clean("release/" + PORTABLE)
    archive = OUTPUT / (NAME + ".zip")
    with zipfile.ZipFile(archive, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for name, data in sorted(payload.items()):
            item = zipfile.ZipInfo(f"{NAME}/{name}", (*map(int, meta["date"].split("-")), 0, 0, 0))
            item.create_system = 3
            item.external_attr = 0o100644 << 16
            z.writestr(item, data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
    with zipfile.ZipFile(archive) as z:
        if z.testzip() is not None or len(z.namelist()) != len(payload):
            raise ValueError("Archive validation failed")
        for name, data in payload.items():
            if z.read(f"{NAME}/{name}") != data:
                raise ValueError("Content mismatch")
    digest = sha256(archive.read_bytes()).hexdigest()
    (OUTPUT / "SHA256SUMS.txt").write_text(f"{digest}  {archive.name}\n", encoding="ascii", newline="\n")
    notes = "\n".join("- "+s for s in meta["changes"])
    notes += ("\n\n### 使用与校验\n\n"
              f"下载 `{archive.name}` 并解压，打开根目录的 `虚环养成助手.html`。"
              "GitHub 自动生成的 Source code 压缩包不含单文件版。\n\n"
              "[进入在线排班](https://xuhuan-plan-k78m.meanderingbadge6.chatgpt.site/plan) · "
              "请勿公开带进度的链接、截图或敏感信息。\n\n"
              f"ZIP 的 SHA-256 为 `{digest}`。\n")
    (OUTPUT / "RELEASE.md").write_text(notes, encoding="utf-8", newline="\n")
    print(f"{archive.name}  {len(payload)} files  SHA-256 {digest}")

if __name__ == "__main__":
    build()
