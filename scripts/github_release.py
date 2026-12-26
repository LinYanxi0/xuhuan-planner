"""Publish the tag from GitHub Actions. Never clobber an existing asset."""
from __future__ import annotations

import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import time

from versioning import ROOT, check


def gh(*args):
    return subprocess.run(["gh", *args], cwd=ROOT, check=True,
                          stdout=subprocess.PIPE, encoding="utf-8").stdout.strip()


def asset_hash(path):
    return "sha256:" + hashlib.sha256(path.read_bytes()).hexdigest()


def missing(assets, expected):
    index = {a["name"]: a for a in assets}
    for name, digest in expected.items():
        if name in index and (index[name].get("state") != "uploaded"
                              or index[name].get("digest") != digest):
            raise ValueError(f"Existing attachment does not match: {name}")
    return [name for name in expected if name not in index]


def release(repo, tag):
    # Include drafts and use the asset digest from the Releases API.
    data = json.loads(gh("api", f"repos/{repo}/releases?per_page=100"))
    result = next((item for item in data if item["tag_name"] == tag), None)
    return result


def main():
    meta = check()
    version = meta["version"]
    tag = "v" + version
    repo = os.environ["GITHUB_REPOSITORY"]
    if (os.getenv("GITHUB_EVENT_NAME") != "push" or os.getenv("GITHUB_REF") != "refs/tags/" + tag
            or not re.fullmatch(r"[\w.-]+/[\w.-]+", repo)):
        raise ValueError("Ref must be the version tag in CHANGELOG.md")
    head = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip()
    if gh("api", f"repos/{repo}/commits/{tag}", "--jq", ".sha") != head:
        raise ValueError("Unexpected tag target")
    folder = ROOT / "release"
    filename = "xuhuan-planner-" + version + ".zip"
    paths = [folder / filename, folder / "SHA256SUMS.txt"]
    expected = {item.name: asset_hash(item) for item in paths}
    if paths[1].read_text(encoding="ascii").strip() != expected[filename][7:] + "  " + filename:
        raise ValueError("Invalid checksum file")
    item = release(repo, tag)
    if not item:
        if gh("api", f"repos/{repo}/commits/main", "--jq", ".sha") != head:
            raise ValueError("Only release the current main revision")
        gh("release", "create", tag, "--repo", repo, "--verify-tag", "--draft",
           "--title", "虚环养成助手 " + tag, "--notes-file", str(folder / "RELEASE.md"))
    else:
        if item.get("prerelease"):
            raise ValueError("Unexpected prerelease")
        saved = re.search(r"\b[0-9a-f]{64}\b", item.get("body") or "")
        if saved and saved[0] != expected[filename][7:]:
            raise ValueError("Recorded release digest differs from this build")
    for attempt in range(5):
        item = release(repo, tag)
        if item:
            break
        time.sleep(2)
    if not item:
        raise ValueError("Release was not found after creation")
    todo = missing(item["assets"], expected)
    if todo:
        gh("release", "upload", tag, "--repo", repo, *(str(folder / f) for f in todo))
    item = release(repo, tag)
    if not item or missing(item["assets"], expected):
        raise ValueError("GitHub did not confirm both assets")
    if item["draft"]:
        gh("release", "edit", tag, "--repo", repo, "--draft=false")
    item = release(repo, tag)
    if not item or item["draft"] or missing(item["assets"], expected):
        raise ValueError("Not published")
    print(item["html_url"])


if __name__ == "__main__":
    main()
