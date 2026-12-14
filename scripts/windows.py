#!/usr/bin/env python3
"""Build a portable Windows ZIP from the local web bundle and pinned Electron."""

import argparse
import hashlib
import json
from pathlib import Path
import shutil
import struct
import sys
import tempfile
from typing import NamedTuple
import urllib.request
import zipfile


ROOT = Path(__file__).resolve().parents[1]
NAME = "Miss Minutes"
CHUNK = 1024 * 1024


class Runtime(NamedTuple):
    version: str
    arch: str
    machine: int
    sha256: str


# Electron 43 was the final series with official 32-bit Windows binaries.
RUNTIMES = {
    "x86": Runtime(
        "43.9.2", "ia32", 0x014C,
        "8893ac5631a6cb640e35d69e04898e029512576e8d9d50898bddb56769a18c5a",
    ),
    "x64": Runtime(
        "45.7.0", "x64", 0x8664,
        "911cf1d9f6f0af55971f53a3e316b5c22706eaba6c54095f976446932c3cfd82",
    ),
}

# Keep packaging independent of the contents of the developer's worktree.
PROJECT = {
    "windows/package.json": "resources/app/package.json",
    "windows/main.cjs": "resources/app/main.cjs",
    "windows/monitor.cjs": "resources/app/monitor.cjs",
    "windows/preload.cjs": "resources/app/preload.cjs",
    "web/index.html": "resources/app/web/index.html",
    "assets/icon.png": "resources/app/assets/icon.png",
    "LICENSE": "LICENSE-project",
    "NOTICE.md": "NOTICE.md",
    "README.md": "README.md",
    "BUILD.md": "BUILD.md",
}


def check_digest(path, runtime):
    digest = hashlib.sha256()
    with path.open("rb") as src:
        for data in iter(lambda: src.read(CHUNK), b""):
            digest.update(data)
    if digest.hexdigest() != runtime.sha256:
        raise ValueError(f"Invalid Electron SHA-256 for {path.name}: {digest.hexdigest()}")


def runtime_zip(cache, runtime):
    filename = f"electron-v{runtime.version}-win32-{runtime.arch}.zip"
    target = cache / filename
    if target.is_file():
        check_digest(target, runtime)
        return target

    cache.mkdir(parents=True, exist_ok=True)
    url = f"https://github.com/electron/electron/releases/download/v{runtime.version}/{filename}"
    print(f"Downloading {url}")
    with tempfile.TemporaryDirectory(dir=cache) as tmp:
        pending = Path(tmp) / filename
        with urllib.request.urlopen(url, timeout=120) as response:
            if not response.geturl().startswith("https://"):
                raise ValueError("Expected an HTTPS download")
            with pending.open("wb") as out:
                shutil.copyfileobj(response, out, CHUNK)
        check_digest(pending, runtime)
        pending.replace(target)
    return target


def check_runtime(archive, runtime, prefix="", exe="electron.exe"):
    version = archive.read(prefix + "version").decode("ascii").strip().lstrip("v")
    if version != runtime.version:
        raise ValueError(f"Expected Electron {runtime.version}, found {version}")
    with archive.open(prefix + exe) as src:
        header = src.read(4096)
    if header[:2] != b"MZ" or len(header) < 64:
        raise ValueError("Missing Windows executable header")
    offset, = struct.unpack_from("<I", header, 0x3C)
    if offset + 26 > len(header) or header[offset:offset + 4] != b"PE\0\0":
        raise ValueError("Missing PE signature")
    machine, = struct.unpack_from("<H", header, offset + 4)
    magic, = struct.unpack_from("<H", header, offset + 24)
    expected_magic = 0x10B if runtime.arch == "ia32" else 0x20B
    if machine != runtime.machine or magic != expected_magic:
        raise ValueError(f"Wrong PE architecture for {runtime.arch}")


def add(archive, name, src):
    # Fix timestamps, file modes and ordering for consistent builds.
    info = zipfile.ZipInfo(f"{NAME}/{name}", (1980, 1, 1, 0, 0, 0))
    info.create_system = 3
    info.external_attr = (0o100755 if name.endswith(".exe") else 0o100644) << 16
    info.compress_type = zipfile.ZIP_DEFLATED
    with archive.open(info, "w") as out:
        shutil.copyfileobj(src, out, CHUNK)


def build(arch, cache):
    for path in PROJECT:
        if not (ROOT / path).is_file():
            raise ValueError(f"Missing {path}. Build the web bundle before packaging.")
    manifest = json.loads((ROOT / "windows/package.json").read_text(encoding="utf-8"))
    version = manifest["version"]
    if manifest["main"] != "main.cjs" or not all(s.isdigit() for s in version.split(".")):
        raise ValueError("Check windows/package.json main and version fields")

    runtime = RUNTIMES[arch]
    source = runtime_zip(cache, runtime)
    dist = ROOT / "dist"
    dist.mkdir(exist_ok=True)
    target = dist / f"Miss-Minutes-{version}-Windows-{arch}.zip"
    with tempfile.TemporaryDirectory(dir=dist) as tmp:
        pending = Path(tmp) / target.name
        with zipfile.ZipFile(source) as electron, zipfile.ZipFile(pending, "w") as out:
            check_runtime(electron, runtime)
            for entry in sorted(electron.infolist(), key=lambda item: item.filename):
                if entry.is_dir() or entry.filename == "resources/default_app.asar":
                    continue
                name = f"{NAME}.exe" if entry.filename == "electron.exe" else entry.filename
                with electron.open(entry) as src:
                    add(out, name, src)
            for path, name in sorted(PROJECT.items()):
                with (ROOT / path).open("rb") as src:
                    add(out, name, src)

        with zipfile.ZipFile(pending) as result:
            check_runtime(result, runtime, f"{NAME}/", f"{NAME}.exe")
            for path in (*PROJECT.values(), "LICENSE", "LICENSES.chromium.html", "locales/en-US.pak"):
                if not result.getinfo(f"{NAME}/{path}").file_size:
                    raise ValueError(f"Empty release file: {path}")
            bad = result.testzip()
            if bad:
                raise ValueError(f"ZIP checksum failure: {bad}")
        pending.replace(target)
    print(f"Created {target} with Electron {runtime.version} ({runtime.arch})")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("arch", choices=RUNTIMES)
    parser.add_argument("--cache", type=Path, default=ROOT / "build/cache",
                        help="Directory for verified Electron downloads")
    args = parser.parse_args()
    try:
        build(args.arch, args.cache)
    except (OSError, KeyError, ValueError, zipfile.BadZipFile) as error:
        sys.exit(f"Windows packaging failed: {error}")
