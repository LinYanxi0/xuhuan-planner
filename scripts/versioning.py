"""Record the feature version supplied by development. Never infer a version bump."""
from __future__ import annotations

import argparse
from datetime import date
import hashlib
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
LOG = ROOT / "CHANGELOG.md"
BUILD = ROOT / "docs" / "version.json"
WEB = ROOT / "web"
SEMVER = r"(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)"
HEADER = re.compile(rf"^## ({SEMVER})(?: - (\d{{4}}-\d{{2}}-\d{{2}}))? *$", re.M)
TITLE = "# 更新记录"


def version_tuple(text):
    if not re.fullmatch(SEMVER, text):
        raise ValueError("Use a three-part release version without a prefix")
    return tuple(map(int, text.split(".")))


def feature_version():
    """Both page footers must match the explicit version supplied for publishing."""
    source = (WEB / "site.js").read_text(encoding="utf-8-sig")
    lines = [s for s in source.splitlines() if 'querySelector("footer").innerHTML' in s]
    values = re.findall(rf"v({SEMVER})(?![.0-9])", "\n".join(lines))
    if len(values) != 2 or values[0] != values[1]:
        raise ValueError("Check the feature version on both pages before publishing")
    return values[0]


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


def make_log(text, old, target, changes, day):
    if version_tuple(target) < version_tuple(old):
        raise ValueError("Refuse a downgrade in the release workflow")
    changes = list(dict.fromkeys(v.strip() for v in changes))
    if not changes or any(not s or len(s) > 280 or "\n" in s or "\r" in s for s in changes):
        raise ValueError("Write one short, public change per line")
    prev = latest(text)
    if prev["version"] == target and prev["changes"] == changes:
        return text
    if prev["version"] != old:
        raise ValueError("Expected base version differs. Recheck the last published version.")
    if not prev["date"] and old != "1.0.0":
        raise ValueError("Date required for releases after 1.0.0")
    if target == old:
        extra = [s for s in changes if s not in prev["changes"]]
        if not extra:
            return text
        following = list(HEADER.finditer(text))[1:]
        end = following[0].start() if following else len(text)
        prefix = text[:end].rstrip() + "\n" + "".join("- " + s + "\n" for s in extra)
        return prefix + ("\n" + text[end:] if following else "")
    items = "\n".join("- " + s for s in changes)
    block = f"## {target} - {date.fromisoformat(day).isoformat()}\n\n{items}"
    return f"{TITLE}\n\n{block}\n\n{text[len(TITLE):].lstrip()}"


README = ROOT / "README.md"


def make_readme(text, log):
    """Rebuild only the two marked regions, leaving the usage guide intact."""
    info = latest(log)
    headers = list(HEADER.finditer(log))
    version = info["version"]
    link = f"https://github.com/Tomiko111/xuhuan-planner/releases/download/v{version}/xuhuan-planner-{version}.zip"
    current = f"## 当前版本 v{version}\n\n"
    current += "\n".join("- " + line for line in info["changes"])
    release = f"https://github.com/Tomiko111/xuhuan-planner/releases/tag/v{version}"
    current += f"\n\n[下载 v{version} 当前构建]({release}) · [首发 ZIP]({link}) · [查看历史版本](#历史版本更新)"
    history = []
    for index, header in enumerate(headers[1:], start=1):
        end = headers[index + 1].start() if index + 1 < len(headers) else len(log)
        body = log[header.end():end].strip()
        if not any(line.startswith("- ") and line[2:].strip() for line in body.splitlines()):
            raise ValueError("Empty release history for " + header[1])
        day = "　" + header[2] if header[2] else ""
        history.append(f"<details>\n<summary><strong>v{header[1]}</strong>{day}</summary>\n\n{body}\n\n</details>")

    for key, body in (("current", current), ("history", "\n\n".join(history))):
        start, end = (f"<!-- version-{key}:{part} -->" for part in ("start", "end"))
        if text.count(start) != 1 or text.count(end) != 1 or text.index(start) >= text.index(end):
            raise ValueError("Check README version markers for " + key)
        text = text[:text.index(start) + len(start)] + "\n\n" + body + "\n\n" + text[text.index(end):]
    return text


def canonical(path):
    return path.read_text(encoding="utf-8-sig").encode("utf-8")


def asset_digest():
    """Fingerprint the deployed files, excluding host-specific headers."""
    assets = sorted(x for x in WEB.iterdir() if x.name != "_headers")
    digest = hashlib.sha256()
    for f in assets:
        if f.is_symlink() or not f.is_file():
            raise ValueError("Unexpected site path")
        digest.update(f.name.encode("utf-8") + b"\0" + hashlib.sha256(canonical(f)).digest())
    return digest.hexdigest()


def stamp(log_text):
    info = latest(log_text)
    if info["version"] != feature_version():
        raise ValueError("The requested version must match the feature version in web/site.js")
    return json.dumps({"version": info["version"], "assetsSha256": asset_digest()}, indent=2) + "\n"


def check():
    log = LOG.read_text(encoding="utf-8")
    meta = latest(log)
    if not meta["date"] or BUILD.read_text(encoding="utf-8") != stamp(log):
        raise ValueError("Run versioning.py with the feature version and public notes to refresh docs/version.json")
    readme = README.read_text(encoding="utf-8")
    if readme != make_readme(readme, log):
        raise ValueError("README is out of sync with CHANGELOG")
    return meta


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--from-version", required=True)
    p.add_argument("--version", required=True, help="Exact version from feature development, including unchanged versions")
    p.add_argument("--change", action="append", required=True)
    p.add_argument("--date", default=date.today().isoformat())
    args = p.parse_args()
    log = make_log(LOG.read_text(encoding="utf-8"),args.from_version,args.version,args.change,args.date)
    build = stamp(log)
    readme = make_readme(README.read_text(encoding="utf-8"), log)
    LOG.write_text(log, encoding="utf-8", newline="\n")
    BUILD.write_text(build, encoding="utf-8", newline="\n")
    README.write_text(readme, encoding="utf-8", newline="\n")
    print(json.dumps(check(),ensure_ascii=True))


if __name__ == "__main__":
    main()
