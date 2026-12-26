"""Prepare a new release from the last CHANGELOG entry. No credentials required."""
from __future__ import annotations

import argparse
from datetime import date
import hashlib
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
LOG = ROOT / "CHANGELOG.md"
BUILD = ROOT / "web" / "version.js"
SEMVER = r"(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)"
HEADER = re.compile(rf"^## ({SEMVER})(?: - (\d{{4}}-\d{{2}}-\d{{2}}))? *$", re.M)
TITLE = "# 更新记录"


def version_tuple(text):
    if not re.fullmatch(SEMVER, text):
        raise ValueError("Use a three-part release version without a prefix")
    return tuple(map(int, text.split(".")))


def bump(old, level):
    parts = list(version_tuple(old))
    pos = {"major": 0, "minor": 1, "patch": 2}[level]
    parts[pos] += 1
    parts[pos + 1:] = [0] * (2 - pos)
    return ".".join(map(str, parts))


def latest(text):
    headers = list(HEADER.finditer(text))
    versions = [version_tuple(h[1]) for h in headers]
    if not headers or any(a <= b for a, b in zip(versions, versions[1:])):
        raise ValueError("Missing, duplicate or out-of-order CHANGELOG version")
    if len(headers) != len(re.findall(r"^## ", text, re.M)) or text[:headers[0].start()].strip() != TITLE:
        raise ValueError("Malformed CHANGELOG header")
    top = headers[0]
    body = text[top.end():headers[1].start() if len(headers) > 1 else None].strip()
    changes = [s[2:].strip() for s in body.splitlines() if s.startswith("- ")]
    if not changes or not all(changes):
        raise ValueError("Release notes must contain a list of changes")
    if top[2]:
        date.fromisoformat(top[2])
    return {"version": top[1], "date": top[2], "changes": changes}


def make_log(text, old, level, changes, day):
    changes = [v.strip() for v in changes]
    if not changes or any(not s or len(s) > 280 or "\n" in s or "\r" in s for s in changes):
        raise ValueError("Write one short, public change per line")
    prev = latest(text)
    new = bump(old, level)
    if prev["version"] == new and prev["changes"] == changes:
        return text
    if prev["version"] != old:
        raise ValueError("Expected base version differs. Recheck the last published version.")
    if not prev["date"] and old != "1.0.0":
        raise ValueError("Date required for releases after 1.0.0")
    items = "\n".join("- " + s for s in changes)
    block = f"## {new} - {date.fromisoformat(day).isoformat()}\n\n{items}"
    return f"{TITLE}\n\n{block}\n\n{text[len(TITLE):].lstrip()}"


def canonical(path):
    return path.read_text(encoding="utf-8-sig").encode("utf-8")


def asset_digest():
    """Fingerprint the deployed files. The generated stamp and host-specific headers are excluded."""
    assets = sorted(x for x in BUILD.parent.iterdir() if x.name not in ("version.js", "_headers"))
    digest = hashlib.sha256()
    for f in assets:
        if f.is_symlink() or not f.is_file():
            raise ValueError("Unexpected site path")
        digest.update(f.name.encode("utf-8") + b"\0" + hashlib.sha256(canonical(f)).digest())
    return digest.hexdigest()


def stamp(log_text):
    info = latest(log_text)
    info["assetsSha256"] = asset_digest()
    return '"use strict";\nconst XH_BUILD = Object.freeze(' + json.dumps(info, ensure_ascii=False, separators=(",", ":")) + ');\n'


def check():
    log = LOG.read_text(encoding="utf-8")
    meta = latest(log)
    if not meta["date"] or BUILD.read_text(encoding="utf-8") != stamp(log):
        raise ValueError("Run versioning.py with the intended level and public notes. The web stamp differs.")
    return meta


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--from-version", required=True)
    p.add_argument("--level", required=True, choices=["patch","minor","major"])
    p.add_argument("--change", action="append", required=True)
    p.add_argument("--date", default=date.today().isoformat())
    args = p.parse_args()
    log = make_log(LOG.read_text(encoding="utf-8"),args.from_version,args.level,args.change,args.date)
    build = stamp(log)
    LOG.write_text(log, encoding="utf-8", newline="\n")
    BUILD.write_text(build, encoding="utf-8", newline="\n")
    print(json.dumps(check(),ensure_ascii=True))


if __name__ == "__main__":
    main()
