#!/usr/bin/env python3
"""Fetch pinned GitHub skill sources, without installing or running their code."""
import argparse
import json
from pathlib import Path, PurePosixPath
import re
import subprocess
import tempfile


def git(directory, *arguments):
    return subprocess.run(["git", "-c", "core.hooksPath=/dev/null", "-c", "protocol.file.allow=never",
                           "-C", str(directory), *arguments], check=True, capture_output=True, text=True).stdout.strip()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("project", type=Path)
    parser.add_argument("--only", help="One repository id from sources.lock.json")
    args = parser.parse_args()
    skill = Path(__file__).resolve().parents[1]
    lock = json.loads((skill / "references/sources.lock.json").read_text())
    sources = [s for s in lock["sources"] if not args.only or s["id"] == args.only]
    if not sources:
        parser.error("Unknown source id.")
    root = args.project.expanduser().resolve() / "upstream"
    if root.is_symlink():
        parser.error("Refusing a symlinked upstream directory.")
    # Validate the complete plan before network access or writes.
    for source in sources:
        if not re.fullmatch(r"[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+", source["repo"]):
            parser.error("Invalid repository name.")
        if not re.fullmatch(r"[a-f0-9]{40}", source["commit"]):
            parser.error("Expected a pinned 40-character commit.")
        if source["checkout"] != source["repo"].replace("/", "--"):
            parser.error("Invalid checkout directory.")
        for path in source["skillPaths"]:
            if PurePosixPath(path).is_absolute() or ".." in PurePosixPath(path).parts:
                parser.error("Invalid sparse path.")
        destination = root / source["checkout"]
        if destination.is_symlink():
            parser.error("Refusing symlink checkout: " + str(destination))
        if destination.exists():
            if git(destination, "rev-parse", "HEAD") != source["commit"]:
                parser.error("Existing checkout has another commit; left untouched: " + str(destination))
            if git(destination, "status", "--porcelain"):
                parser.error("Existing checkout has edits; left untouched: " + str(destination))
            remote = git(destination, "remote", "get-url", "origin")
            expected = "https://github.com/" + source["repo"]
            if remote.removesuffix(".git").lower() != expected.lower():
                parser.error("Unexpected origin; left untouched: " + str(destination))
    root.mkdir(parents=True, exist_ok=True)
    for source in sources:
        destination = root / source["checkout"]
        if not destination.exists():
            staging = tempfile.TemporaryDirectory(prefix=".webcraft-fetch-", dir=root)
            pending = Path(staging.name) / source["checkout"]
            git(root, "clone", "--filter=blob:none", "--no-checkout", "--depth", "1",
                "https://github.com/" + source["repo"] + ".git", str(pending))
            git(pending, "fetch", "--filter=blob:none", "--depth", "1", "origin", source["commit"])
            git(pending, "sparse-checkout", "init", "--no-cone")
            git(pending, "sparse-checkout", "set", "--no-cone", "README*", "LICENSE*", "NOTICE*", *source["skillPaths"])
            git(pending, "checkout", "--detach", source["commit"])
            pending.rename(destination)
            staging.cleanup()
        else:
            git(destination, "sparse-checkout", "add", "README*", "LICENSE*", "NOTICE*", *source["skillPaths"])
        print(source["repo"] + " @ " + source["commit"][:12] + " downloaded; not activated", flush=True)
    print("No packages, hooks, paid generations or third-party scripts were run.")


if __name__ == "__main__":
    raise SystemExit(main())
