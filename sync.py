"""Refresh the site with the latest build of each app.

    python sync.py                 # all apps
    python sync.py pigeon zochrim  # only these
    python sync.py --push pigeon   # and commit + push

Reads sync-sources.json, copies the newest build into downloads/, copies hosted
web apps into web/<id>/, and writes version / date / size into data/apps.json.
"""
import base64
import glob
import io
import json
import os
import re
import shutil
import subprocess
import sys
import urllib.request
import zipfile
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.abspath(__file__))
SOURCES = os.path.join(ROOT, "sync-sources.json")
CATALOG = os.path.join(ROOT, "data", "apps.json")


def load(path, default):
    if not os.path.exists(path):
        return default
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def github(url):
    headers = {"Accept": "application/vnd.github+json", "User-Agent": "havivons-apps-sync"}
    if os.environ.get("GITHUB_TOKEN"):  # optional: lifts the 60 requests/hour anonymous limit
        headers["Authorization"] = f"Bearer {os.environ['GITHUB_TOKEN']}"
    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def find_aapt():
    sdk = os.path.join(os.environ.get("LOCALAPPDATA", ""), "Android", "Sdk", "build-tools")
    tools = sorted(glob.glob(os.path.join(sdk, "*", "aapt2.exe")) + glob.glob(os.path.join(sdk, "*", "aapt.exe")))
    return tools[-1] if tools else None


def apk_version(apk):
    aapt = find_aapt()
    if not aapt:
        return None
    try:
        out = subprocess.run([aapt, "dump", "badging", apk], capture_output=True, text=True, encoding="utf-8", errors="replace").stdout
    except OSError:
        return None
    m = re.search(r"versionName='([^']*)'", out)
    return m.group(1) if m else None


def gradle_version(path):
    if not os.path.exists(path):
        return None
    m = re.search(r'versionName\s*=?\s*"([^"]+)"', open(path, encoding="utf-8").read())
    return m.group(1) if m else None


def newest_artifact(base, patterns):
    files = []
    for p in patterns:
        files += [f for f in glob.glob(os.path.join(base, p)) if "unsigned" not in os.path.basename(f)]
    return max(files, key=os.path.getmtime) if files else None


def day(ts):
    return datetime.fromtimestamp(ts, tz=timezone.utc).strftime("%Y-%m-%d")


def sync_local(app_id, src, entry):
    base = src["path"]
    art = newest_artifact(base, src.get("artifact", []))
    if not art:
        entry["download"] = None
        if not src.get("host"):
            print(f"  {app_id}: no build found")
    elif src.get("store"):
        # published in a store: the build only gives the version and date, nothing to download here
        entry["download"] = None
        entry["version"] = apk_version(art) if art.endswith(".apk") else None
        if not entry["version"] and src.get("version_file"):
            entry["version"] = gradle_version(os.path.join(base, src["version_file"]))
        entry["updated"] = day(os.path.getmtime(art))
        print(f"  {app_id}: store listing (v{entry['version']}, {entry['updated']})")
    else:
        os.makedirs(os.path.join(ROOT, "downloads"), exist_ok=True)
        ext = os.path.splitext(art)[1].lower()
        if src.get("zip"):
            name = f"{app_id}.zip"
            dest = os.path.join(ROOT, "downloads", name)
            with zipfile.ZipFile(dest, "w", zipfile.ZIP_DEFLATED) as z:
                z.write(art, os.path.basename(art))
        else:
            name = f"{app_id}{ext}"
            dest = os.path.join(ROOT, "downloads", name)
            shutil.copy2(art, dest)
        version = None
        if ext == ".apk":
            version = apk_version(art)
        if not version and src.get("version_file"):
            version = gradle_version(os.path.join(base, src["version_file"]))
        entry["version"] = version
        entry["updated"] = day(os.path.getmtime(art))
        entry["download"] = {"url": f"downloads/{name}", "size": os.path.getsize(dest), "type": ext.lstrip(".") if not src.get("zip") else "zip"}
        print(f"  {app_id}: {os.path.relpath(art, base)} -> downloads/{name} (v{version}, {entry['updated']})")

    # a web tool that also ships as an Android app: a second download next to the main one
    apk = newest_artifact(base, src.get("apk", []))
    if apk:
        os.makedirs(os.path.join(ROOT, "downloads"), exist_ok=True)
        dest = os.path.join(ROOT, "downloads", f"{app_id}.apk")
        shutil.copy2(apk, dest)
        entry["apk"] = {"url": f"downloads/{app_id}.apk", "size": os.path.getsize(dest), "type": "apk"}
        if not entry.get("version"):
            m = re.search(r"(\d+\.\d+(?:\.\d+)*)\.apk$", os.path.basename(apk))
            entry["version"] = apk_version(apk) or (m.group(1) if m else None)
        entry["updated"] = max(entry.get("updated") or "", day(os.path.getmtime(apk)))
        print(f"  {app_id}: {os.path.relpath(apk, base)} -> downloads/{app_id}.apk (v{entry.get('version')})")
    else:
        entry.pop("apk", None)

    host = src.get("host")
    if host and host.get("files"):
        # multi-file web app: copy the listed files/globs into a fresh web/<id>/
        dest_dir = os.path.join(ROOT, host["to"])
        shutil.rmtree(dest_dir, ignore_errors=True)
        newest = 0
        for pattern in host["files"]:
            for f in glob.glob(os.path.join(base, pattern), recursive=True):
                if os.path.isfile(f):
                    out = os.path.join(dest_dir, os.path.relpath(f, base))
                    os.makedirs(os.path.dirname(out), exist_ok=True)
                    shutil.copy2(f, out)
                    newest = max(newest, os.path.getmtime(f))
        entry["open"] = host["to"].replace("\\", "/").rstrip("/") + "/"
        if newest and not art:
            entry["updated"] = day(newest)
        print(f"  {app_id}: hosted at {entry['open']} ({entry.get('updated')})")
    elif host:
        dest = os.path.join(ROOT, host["to"])
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        shutil.copy2(os.path.join(base, host["from"]), dest)
        entry["open"] = os.path.dirname(host["to"]).replace("\\", "/") + "/"


def mirror_asset(app_id, asset):
    """Copy a release asset into downloads/<id>.apk (needs GITHUB_TOKEN for a private repo)."""
    headers = {"Accept": "application/octet-stream", "User-Agent": "havivons-apps-sync"}
    if os.environ.get("GITHUB_TOKEN"):
        headers["Authorization"] = f"Bearer {os.environ['GITHUB_TOKEN']}"
    rel = f"downloads/{app_id}.apk"
    req = urllib.request.Request(asset["url"], headers=headers)
    with urllib.request.urlopen(req, timeout=300) as r, open(os.path.join(ROOT, rel), "wb") as f:
        shutil.copyfileobj(r, f)
    return rel


def sync_remote(app_id, src, entry):
    r = src["remote"]
    api = f"https://api.github.com/repos/{r['repo']}"
    if r["kind"] == "release":
        # newest release in the list, not /releases/latest: that one skips pre-releases
        rel = github(api + "/releases?per_page=1")[0]
        asset = next(a for a in rel["assets"] if a["name"].endswith(r["asset"]))
        # tags like "latest" / "android-build-18" are not versions; the asset name often is
        m = re.match(r"v?(\d[\w.]*)$", rel["tag_name"]) or re.search(r"(\d+\.\d+(?:\.\d+)?)", asset["name"])
        entry["version"] = m.group(1) if m else None
        if not entry["version"] and r.get("version_file"):
            # a rolling "latest" release has no version in its name: read versionName from the repo
            repo = github(api)
            info = github(f"{api}/contents/{r['version_file']}?ref={repo['default_branch']}")
            text = base64.b64decode(info["content"]).decode("utf-8")
            vm = re.search(r'versionName\s*=?\s*"([^"]+)"', text)
            entry["version"] = vm.group(1) if vm else None
        # a rolling release keeps its first publish date, so the asset's upload date is the real one
        entry["updated"] = max(rel["published_at"], asset["updated_at"])[:10]
        entry["download"] = {"url": asset["browser_download_url"], "size": asset["size"], "type": "apk"}
        if r.get("mirror"):  # private repo: visitors can't reach its releases, so host a copy in downloads/
            entry["download"]["url"] = mirror_asset(app_id, asset)
    elif r["kind"] == "file":
        repo = github(api)
        info = github(f"{api}/contents/{r['file']}?ref={repo['default_branch']}")
        commit = github(f"{api}/commits?path={r['file']}&sha={repo['default_branch']}&per_page=1")[0]
        entry["updated"] = commit["commit"]["committer"]["date"][:10]
        entry["download"] = {"url": f"https://github.com/{r['repo']}/raw/{repo['default_branch']}/{r['file']}", "size": info["size"], "type": os.path.splitext(r["file"])[1].lstrip(".")}
    elif r["kind"] == "commit":
        repo = github(api)
        entry["updated"] = repo["pushed_at"][:10]
        entry.setdefault("download", None)
    if r.get("host"):
        host_repo(app_id, r, entry)
    else:
        entry.pop("site_download", None)
    print(f"  {app_id}: {r['repo']} (v{entry.get('version')}, {entry.get('updated')})")


TRACKING = [  # Google Analytics + AdSense snippets; they have no use on a copy outside the original domain
    r'<script[^>]*googletagmanager\.com[^>]*>\s*</script>\s*',
    r'<script>\s*window\.dataLayer[\s\S]*?</script>\s*',
    r'<script[^>]*adsbygoogle[^>]*>\s*</script>\s*',
    r'<ins class="adsbygoogle"[\s\S]*?</ins>\s*',
    r'<script>\s*\(adsbygoogle[\s\S]*?</script>\s*',
]


def host_repo(app_id, r, entry):
    """Copy a site repo's default branch (or its host["dir"] folder) into web/<id>/ and zip that copy for download."""
    host = r["host"]
    branch = github(f"https://api.github.com/repos/{r['repo']}")["default_branch"]
    req = urllib.request.Request(f"https://github.com/{r['repo']}/archive/refs/heads/{branch}.zip", headers={"User-Agent": "havivons-apps-sync"})
    with urllib.request.urlopen(req, timeout=60) as resp:
        archive = zipfile.ZipFile(io.BytesIO(resp.read()))
    dest_dir = os.path.join(ROOT, host["to"])
    shutil.rmtree(dest_dir, ignore_errors=True)
    for info in archive.infolist():
        rel = info.filename.split("/", 1)[1] if "/" in info.filename else ""
        if host.get("dir"):  # host only one folder of the repo (e.g. the web build next to Android sources)
            sub = host["dir"].strip("/") + "/"
            if not rel.startswith(sub):
                continue
            rel = rel[len(sub):]
        if info.is_dir() or not rel or rel in host.get("drop", []):
            continue
        data = archive.read(info)
        if os.path.splitext(rel)[1] in (".html", ".xml", ".txt", ".js", ".css"):
            text = data.decode("utf-8")
            for old, new in host.get("rewrite", {}).items():
                text = text.replace(old, new)
            if host.get("strip_tracking"):
                for pattern in TRACKING:
                    text = re.sub(pattern, "", text)
            if host.get("relative_links") and rel.endswith(".html"):
                # "/blog.html" only works at a domain root; make it relative to this file
                prefix = "../" * rel.count("/") or "./"
                text = re.sub(r"""((?:href|src|action)=["'])/(?=["'])""", lambda m: m.group(1) + prefix + "index.html", text)  # opened from disk, "./" is a folder listing
                text = re.sub(r"""((?:href|src|action)=["'])/(?!/)""", lambda m: m.group(1) + prefix, text)
            data = text.encode("utf-8")
        out = os.path.join(dest_dir, rel)
        os.makedirs(os.path.dirname(out), exist_ok=True)
        with open(out, "wb") as f:
            f.write(data)
    entry["open"] = host["to"].rstrip("/") + "/"
    if host.get("zip"):
        # fixed timestamps, so an unchanged site gives a byte-identical zip and no commit
        zip_path = os.path.join(ROOT, "downloads", host["zip"])
        os.makedirs(os.path.dirname(zip_path), exist_ok=True)
        with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as z:
            for base, _, files in sorted(os.walk(dest_dir)):
                for name in sorted(files):
                    path = os.path.join(base, name)
                    z.writestr(zipfile.ZipInfo(os.path.relpath(path, dest_dir).replace(os.sep, "/"), (2000, 1, 1, 0, 0, 0)),
                               open(path, "rb").read(), zipfile.ZIP_DEFLATED)
        entry["site_download"] = {"url": f"downloads/{host['zip']}", "size": os.path.getsize(zip_path), "type": "zip"}
    else:
        entry.pop("site_download", None)


# The anonymous visit counter (assets/stats.js, shown on visits.html). It goes only into the hosted copies: the
# downloads stay without it, and the host check keeps a copy opened from disk from loading anything.
COUNTER = ("<script>if(location.hostname==='havivon.github.io'){var hv=document.createElement('script');hv.async=true;"
           "hv.dataset.app='%s';hv.src='https://havivon.github.io/Havivons-apps/assets/stats.js';document.head.appendChild(hv)}</script>")
OWN_COUNTER = ("chkobba", "chkobba-preview")  # reports by itself; visits.html reads those numbers too


def add_counter():
    """Put the counter into every page under web/<id>/ that lacks it (a fresh copy or build has none)."""
    for page in glob.glob(os.path.join(ROOT, "web", "**", "*.html"), recursive=True):
        app_id = os.path.relpath(page, os.path.join(ROOT, "web")).split(os.sep)[0]
        with open(page, "rb") as f:
            html = f.read()
        if app_id in OWN_COUNTER or b"Havivons-apps/assets/stats.js" in html:
            continue
        # right after the first <meta charset>, which every page has in its head
        done, n = re.subn(rb"<meta charset[^>]*>", lambda m: m.group(0) + (COUNTER % app_id).encode(), html, count=1, flags=re.I)
        if not n:
            print(f"  {app_id}: no <meta charset> in {os.path.basename(page)}, visits are not counted there")
            continue
        with open(page, "wb") as f:
            f.write(done)


def main(argv):
    push = "--push" in argv
    only = [a for a in argv if not a.startswith("--")]
    sources = load(SOURCES, {})["apps"]
    catalog = {a["id"]: a for a in load(CATALOG, {"apps": []})["apps"]}
    unknown = [a for a in only if a not in sources]
    if unknown:
        sys.exit(f"Unknown app id(s): {', '.join(unknown)}. Known: {', '.join(sources)}")

    hidden = [i for i, s in sources.items() if s.get("hidden")]
    for app_id in hidden:  # "hidden": "<reason>" keeps an app off the site
        catalog.pop(app_id, None)
        print(f"  {app_id}: hidden ({sources[app_id]['hidden']})")
    sources = {i: s for i, s in sources.items() if i not in hidden}

    for app_id, src in sources.items():
        entry = catalog.setdefault(app_id, {"id": app_id})
        entry["category"] = src["category"]
        entry["order"] = src["order"]
        if src.get("open"):
            entry["open"] = src["open"]
        if src.get("store"):
            entry["store"] = src["store"]
        else:
            entry.pop("store", None)
        if src.get("repo"):
            entry["repo"] = f"https://github.com/{src['repo']}"
        else:  # no top-level "repo": no "source code" button on the site
            entry.pop("repo", None)
        if only and app_id not in only:
            continue
        try:
            (sync_remote if "remote" in src else sync_local)(app_id, src, entry)
        except Exception as e:  # keep going; one broken source should not block the rest
            print(f"  {app_id}: FAILED ({e})")

    add_counter()
    apps = sorted((catalog[i] for i in sources), key=lambda a: a["order"])
    previous = load(CATALOG, {})
    # keep the old date when nothing changed, so a scheduled run makes no empty commit
    generated = previous.get("generated") if previous.get("apps") == apps else datetime.now(timezone.utc).strftime("%Y-%m-%d")
    os.makedirs(os.path.dirname(CATALOG), exist_ok=True)
    with open(CATALOG, "w", encoding="utf-8") as f:
        json.dump({"generated": generated, "apps": apps}, f, ensure_ascii=False, indent=2)
        f.write("\n")

    if push:
        names = ", ".join(only) if only else "all apps"
        subprocess.run(["git", "-C", ROOT, "add", "-A"], check=True)
        if subprocess.run(["git", "-C", ROOT, "diff", "--cached", "--quiet"]).returncode == 0:
            print("Nothing changed.")
            return
        subprocess.run(["git", "-C", ROOT, "commit", "-m", f"Update {names}"], check=True)
        subprocess.run(["git", "-C", ROOT, "push"], check=True)


if __name__ == "__main__":
    main(sys.argv[1:])
