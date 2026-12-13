#!/usr/bin/env python3
"""Copy the iPhone camera roll to an external drive over USB (AFC). Never deletes or writes on the phone.

  python3 pull.py /Volumes/SANDISK/iPhone-Backup-YYYY-MM-DD [--only 109APPLE]

Safe to stop and rerun: files whose size already matches the phone are skipped.
Never overwrites a finished copy. If the phone reuses a name for a different photo, the new one is
saved next to it as NAME~2.EXT. manifest.csv keeps files that have since been deleted from the phone.
Each file is checked by size against the phone. Files over 3.9 GB are split (FAT32):
rejoin with  cat NAME.part-* > NAME
"""
import csv, datetime, json, os, re, shutil, subprocess, sys, tempfile

LIMIT = 3900 * 1024 * 1024
dest = sys.argv[1]
only = sys.argv[sys.argv.index("--only") + 1] if "--only" in sys.argv else None
vol = "/".join(dest.split("/")[:3])


def afc(cmds, timeout):
    return subprocess.run(["afcclient"], input="\n".join(cmds + ["quit", ""]), text=True,
                          errors="replace", capture_output=True, timeout=timeout).stdout


def ls(path):
    r = subprocess.run(["afcclient", "ls", path], text=True, capture_output=True, timeout=60)
    if r.returncode:
        sys.exit(f"STOPPED: cannot list {path}. Is the iPhone plugged in and unlocked? {r.stderr.strip()}")
    return r.stdout.split("\n")


def parts(p):
    d, n = os.path.split(p)
    return sorted(os.path.join(d, f) for f in os.listdir(d) if f.startswith(n + ".part-")) if os.path.isdir(d) else []


def have(p):
    if os.path.exists(p):
        return os.path.getsize(p)
    return sum(os.path.getsize(x) for x in parts(p))


def load_manifest():
    p = f"{dest}/manifest.csv"
    return {r["path"]: r for r in csv.DictReader(open(p))} if os.path.exists(p) else {}


def target(d, n, s, old):
    """Where this phone file belongs. A complete, different file under the same name is left alone."""
    b, e = os.path.splitext(n)
    k = 1
    while True:
        m = n if k == 1 else f"{b}~{k}{e}"
        rel, size = f"DCIM/{d}/{m}", have(f"{dest}/DCIM/{d}/{m}")
        done_before = rel in old and old[rel]["size_ok"] == "True" and int(old[rel]["bytes"]) == size
        if size in (0, s) or not done_before:
            return m
        k += 1


def drive_ok():
    if not os.path.ismount(vol):
        sys.exit(f"STOPPED: {vol} is not mounted. Plug it in and rerun.")


drive_ok()
dirs = [d for d in ls("/DCIM") if re.match(r"^\d{3}\w+$", d)]
if only:
    dirs = [d for d in dirs if d == only]
files = []
for d in sorted(dirs):
    names = [n for n in ls(f"/DCIM/{d}") if n and not n.startswith(".")]
    if not names:
        continue
    blocks = re.findall(r"\{[^{}]*\}", afc([f"info /DCIM/{d}/{n}" for n in names], 300))
    if len(blocks) != len(names):
        sys.exit(f"STOPPED: got {len(blocks)} sizes for {len(names)} files in {d}. Rerun.")
    for n, b in zip(names, blocks):
        j = json.loads(b)
        if j["st_ifmt"] == "S_IFREG":
            files.append((d, n, j["st_size"], j["st_birthtime"] / 1e9))
total = sum(f[2] for f in files)
known = load_manifest()
place = {(d, n): target(d, n, s, known) for d, n, s, _ in files}


def path_of(f):
    return f"{dest}/DCIM/{f[0]}/{place[f[0], f[1]]}"


todo = [f for f in files if have(path_of(f)) != f[2]]
need = sum(f[2] for f in todo)
print(f"on phone: {len(files)} files, {total/1e9:.1f} GB. to copy: {len(todo)}, {need/1e9:.1f} GB", flush=True)
if need + 1e9 > shutil.disk_usage(vol).free:
    sys.exit("STOPPED: not enough space on the drive.")

batch, size, done = [], 0, 0


def flush():
    global batch, size, done
    if not batch:
        return
    drive_ok()
    afc([f"get /DCIM/{d}/{n} {path_of(f)}" for f in batch for d, n in [f[:2]]], 7200)
    drive_ok()
    for d, n, s, t in batch:
        p = path_of((d, n, s, t))
        if have(p) == s:
            os.utime(p, (t, t))
            done += s
    print(f"{datetime.datetime.now():%H:%M:%S} {done/1e9:.1f}/{need/1e9:.1f} GB", flush=True)
    batch, size = [], 0


for f in todo:
    d, n, s, t = f
    os.makedirs(f"{dest}/DCIM/{d}", exist_ok=True)
    # afcclient won't overwrite: clear our own partial copy (on the backup drive) left by an interrupted run
    for old in [path_of(f)] + parts(path_of(f)):
        if os.path.exists(old):
            os.remove(old)
    if s > LIMIT:
        with tempfile.TemporaryDirectory() as tmp:
            afc([f"get /DCIM/{d}/{n} {tmp}/{n}"], 3600)
            if os.path.exists(f"{tmp}/{n}") and os.path.getsize(f"{tmp}/{n}") == s:
                subprocess.run(["split", "-b", str(LIMIT), f"{tmp}/{n}", path_of(f) + ".part-"], check=True)
                done += s
        continue
    batch.append(f)
    size += s
    if size > 1e9 or len(batch) >= 200:
        flush()
flush()

bad = [f for f in files if have(path_of(f)) != f[2]]
if not only:
    for f in files:
        rel = f"DCIM/{f[0]}/{place[f[0], f[1]]}"
        known[rel] = dict(path=rel, bytes=f[2], file_created=datetime.datetime.fromtimestamp(f[3]).isoformat(), size_ok=f not in bad)
    with open(f"{dest}/manifest.csv.new", "w", newline="") as fh:
        w = csv.writer(fh)
        w.writerow(["path", "bytes", "file_created", "size_ok"])
        for r in known.values():
            w.writerow([r["path"], r["bytes"], r["file_created"], r["size_ok"]])
    os.replace(f"{dest}/manifest.csv.new", f"{dest}/manifest.csv")
for f in bad[:20]:
    print("MISSING OR WRONG SIZE", f[0], f[1])
print(f"copied and size-checked {len(files)-len(bad)} of {len(files)}")
print("COPY COMPLETE" if not bad else "COPY INCOMPLETE, rerun")
sys.exit(bool(bad))
