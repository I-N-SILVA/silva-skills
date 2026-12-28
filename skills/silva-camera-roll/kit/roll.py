#!/usr/bin/env -S uv run -q --script
# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow", "pillow-heif", "numpy"]
# ///
"""roll: a searchable camera roll that turns into posts. Run `roll help`."""
import argparse, base64, collections, csv, datetime, glob, json, os, re, shutil, sqlite3, subprocess, sys, zipfile
KIT = os.path.dirname(os.path.realpath(__file__))
CFG = json.load(open(os.path.expanduser(os.environ.get('ROLL_CONFIG', '~/.camera-roll.json'))))
X = os.path.expanduser
ROOT = X(CFG['root']); LIB = ROOT + '/library'; WORK = ROOT + '/work'; READY = ROOT + '/' + CFG.get('ready', 'READY-TO-POST')
SRC = {k: X(v) for k, v in CFG['sources'].items()}; LANES = CFG['lanes']
SHAPE = {'reel': 9 / 16, 'carousel': 4 / 5}
LOOK = CFG.get('look'); LOOK = dict(LOOK, lut=os.path.join(X(CFG['root']), LOOK['lut'])) if LOOK and LOOK.get('lut') else LOOK
TODAY = datetime.date.today().isoformat()
for d in (LIB, WORK + '/ph', WORK + '/sdr', WORK + '/out'): os.makedirs(d, exist_ok=True)
DB = sqlite3.connect(LIB + '/library.db'); DB.row_factory = sqlite3.Row
DB.executescript('''
create table if not exists asset(id text primary key, source text, file text, kind text, taken text, place text, lat real, lon real, w int, h int, px int,
 seconds real, best_at real, live int, sound int, score real, utility int, faces int, people int, tilt real, tags text, subject text, dup_of text, reel real, carousel real, unique(source,file));
create table if not exists review(id text primary key, ok text, note text);
create table if not exists alias(alias text, kind text, id text, primary key(alias,kind));
create table if not exists post(id integer primary key, lane text, name text, kind text, format text, caption text, made text, posted text, url text,
 views int, likes int, comments int, shares int, saves int, checked text, unique(lane,name,kind));
create table if not exists used(post int, id text, primary key(post,id));
''')
for c in ('posted_at', 'song'):  # added 27 Dec 2026: `roll next` needs the hour, not only the day
    if c not in [r[1] for r in DB.execute('pragma table_info(post)')]: DB.execute(f'alter table post add column {c} text')
def q(s, *a): return DB.execute(s, a).fetchall()
def die(m): sys.exit('STOPPED: ' + m)

# ---------- library ----------
def place(lat, lon):
    if lat is None or (abs(lat) < .01 and abs(lon) < .01): return ''
    for p in CFG['places']:
        a, b, c, d = p['box']
        if a <= lat <= b and c <= lon <= d: return p['name']
    return 'other'
def frame(r, ar):
    """How well a shot survives a crop: (share of the subject kept, crop focus x and y, free space for text)."""
    W, H = r['w'], r['h']; cw, ch = (ar * H / W, 1) if W / H > ar else (1, W / H / ar)
    bs = list(r.get('faces') or []) + ([r['subject']] if r.get('subject') else [])
    if r.get('faces'): bs = r['faces'] + [r['subject']] if r.get('subject') and r['subject'][2] <= cw else r['faces']
    if not bs: return 1, .5, .5, .3
    x0, y0 = min(b[0] for b in bs), min(b[1] for b in bs); x1, y1 = max(b[0] + b[2] for b in bs), max(b[1] + b[3] for b in bs)
    keep = min(1, cw / max(x1 - x0, .01)) * min(1, ch / max(y1 - y0, .01))
    cx = min(max((x0 + x1) / 2, cw / 2), 1 - cw / 2); cy = min(max((y0 + y1) / 2, ch / 2), 1 - ch / 2)
    return keep, cx, cy, max((y0 - (cy - ch / 2)) / ch - .10, ((cy + ch / 2) - y1) / ch - .18, 0)
def rate(r, shape):
    keep, _, _, room = frame(r, SHAPE[shape]); t = abs(r.get('tilt') or 0)
    return round(.6 * (r.get('score') or 0) + .28 * keep + .12 * min(room / .2, 1) - (.08 if 2.5 < t < 15 else 0) - (.15 if (r.get('px') or 2000) < 1500 and r['kind'] == 'photo' else 0), 3)
def aid(source, f):
    d, n = f.split('/')[-2:]; n = os.path.splitext(n)[0]; m = re.match(r'(\d{3})\w+$', d)
    if source.startswith('osmo') and (o := re.match(r'DJI_(\d{14})', n)): return 'o' + o[1]  # DJI names carry the time: o20261004075749
    return (m[1] if m and source == 'backup' else d) + '-' + re.sub(r'^IMG_', '', n).replace('~', 'v')
def index():
    import numpy as np
    rows = []
    for s in SRC:
        p = f'{LIB}/{"scan" if s == "backup" else "scan-" + s}.jsonl'
        if os.path.exists(p): rows += [dict(json.loads(l), source=s) for l in open(p)]
    rows = [r for r in rows if 'error' not in r]; ids = set()
    for r in rows:  # Osmo clips carry no capture date the scanner can read, but the camera writes local time into the name
        if not r.get('taken') and (o := re.search(r'DJI_(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)', r['file'])): r['taken'] = '{}-{}-{} {}:{}:{}'.format(*o.groups())
    for r in rows:
        i = aid(r['source'], r['file']); r['id'] = i if i not in ids else i + os.path.splitext(r['file'])[1].lower(); ids.add(r['id'])
        r['place'] = place(r.get('lat'), r.get('lon')); r['dup'] = None
    # No GPS (videos saved from apps, some edits): borrow the place of the nearest shot within 3 hours.
    T = lambda r: datetime.datetime.fromisoformat(r['taken'])
    ok = sorted((T(r), r['place']) for r in rows if r.get('taken') and r['place'])
    import bisect
    for r in rows:
        if r.get('taken') and not r['place'] and ok:
            t = T(r); i = bisect.bisect(ok, (t, '')); near = min(ok[max(0, i - 1):i + 1], key=lambda o: abs(o[0] - t))
            if abs(near[0] - t).total_seconds() < 10800: r['place'] = near[1]
    # Near-duplicates: same 20 minutes and almost the same picture. The best one speaks for the group.
    rows.sort(key=lambda r: r.get('taken') or ''); V = []
    for r in rows:
        v = np.frombuffer(base64.b64decode(r['print']), dtype=np.float32) if r.get('print') else None
        V.append(None if v is None else v / (np.linalg.norm(v) or 1))
    for s in range(len(rows)):
        a = rows[s]
        if a['dup'] or not a.get('taken') or V[s] is None: continue
        grp = [a]
        for k in range(s + 1, len(rows)):
            b = rows[k]
            if not b.get('taken') or (T(b) - T(a)).total_seconds() > 1200: break
            if b['kind'] == a['kind'] and not b['dup'] and V[k] is not None and V[k].shape == V[s].shape and float(V[s] @ V[k]) > CFG.get('same', .86): grp.append(b)
        if len(grp) > 1:
            best = max(grp, key=lambda r: r.get('score') or -9)
            for r in grp:
                if r is not best: r['dup'] = best['id']
    DB.execute('delete from asset')
    for r in rows:
        DB.execute('insert into asset values(' + ','.join('?' * 25) + ')', (r['id'], r['source'], r['file'], r['kind'], r.get('taken'), r['place'], r.get('lat'), r.get('lon'), r['w'], r['h'], r.get('px'),
            r.get('seconds'), r.get('bestAt'), r.get('live', 0), r.get('sound', 0), r.get('score'), r.get('utility', 0), len(r['faces']), max(len(r['people']), len(r['faces']), r.get('anyPeople', 0), 1 if {'people', 'crowd', 'adult', 'child'} & set(r['tags']) else 0),
            r.get('tilt'), ' '.join(r['tags']), json.dumps([r['faces'], r.get('subject')]), r['dup'], rate(r, 'reel'), rate(r, 'carousel')))
    DB.commit(); print(f"library: {len(rows)} items, {sum(1 for r in rows if r['dup'])} near-duplicates folded away")
def scan():
    b = LIB + '/scan'; src = KIT + '/scan.swift'
    if not os.path.exists(b) or os.path.getmtime(b) < os.path.getmtime(src): subprocess.run(['swiftc', '-O', '-suppress-warnings', src, '-o', b], check=True)
    for s, p in SRC.items():
        if os.path.isdir(p + '/DCIM'): subprocess.run([b, p, f'{LIB}/{"scan" if s == "backup" else "scan-" + s}.jsonl'], check=True)
        else: print(f'{s}: not connected, skipped')
    index()
def one(i, kind=None):
    r = q('select * from asset where id=?', i)
    if not r:
        a = q('select id from alias where alias=?' + (' and kind=?' if kind else ''), *([i, kind] if kind else [i]))
        r = q('select * from asset where id=?', a[0]['id']) if a else []
    if not r: die(f'no photo or clip called {i}. IDs come from `roll find`.')
    return r[0]
def path(r):
    if r['kind'] == 'photo' and os.path.exists(c := f"{LIB}/clean/{r['id']}.jpg"): return c
    p = f"{SRC[r['source']]}/{r['file']}"
    if not os.path.exists(p):
        if r['kind'] == 'video' and os.path.exists(c := f"{WORK}/sdr/{r['id']}.mov"): return c  # cached copy: drive can stay in the drawer
        die(f"{r['id']} is on '{r['source']}' ({SRC[r['source']]}), which is not connected. `roll cache` next time it is plugged in.")
    return p
def cache(a):
    """Copy the best unused clips onto the Mac as 1080p SDR, so reels can be made with the drive unplugged."""
    have = {os.path.basename(f)[:-4] for f in glob.glob(WORK + '/sdr/*.mov')}
    on = {s for s, p in SRC.items() if os.path.isdir(p)}
    if not on: die('no source drive connected. Plug in the SanDisk, then run `roll cache`.')
    R = q("select * from asset where kind='video' and dup_of is null and utility=0 and seconds>=1.5 order by reel desc")
    todo = [r for r in R if r['source'] in on and r['id'] not in have][:a.n]
    print(f'{len(have)} clips already cached, caching {len(todo)} more from {", ".join(sorted(on))}')
    for k, r in enumerate(todo, 1):
        if shutil.disk_usage(WORK).free < 8e9: print('  stopped: under 8 GB free on this Mac'); break
        try: get(r['id']); print(f'  {k}/{len(todo)} {r["id"]}')
        except (SystemExit, subprocess.CalledProcessError) as e: print(f'  skip {r["id"]}: {e}')
    print(f'done. {len(glob.glob(WORK + "/sdr/*.mov"))} clips usable offline')

# ---------- look ----------
def img(r, size=600):
    from PIL import Image, ImageOps; import pillow_heif; pillow_heif.register_heif_opener()
    c = f"{LIB}/thumbs/{r['id']}.jpg"
    if not os.path.exists(c):
        os.makedirs(LIB + '/thumbs', exist_ok=True)
        if r['kind'] == 'video': subprocess.run(['ffmpeg', '-y', '-v', 'error', '-ss', str(r['best_at'] or 0), '-i', path(r), '-frames:v', '1', '-vf', 'scale=600:600:force_original_aspect_ratio=decrease', c], check=True)
        else: m = ImageOps.exif_transpose(Image.open(path(r))).convert('RGB'); m.thumbnail((600, 600)); m.save(c, quality=85)
    return Image.open(c).convert('RGB')
def crop(m, r, ar):
    f = json.loads(r['subject']); _, cx, cy, _ = frame(dict(w=r['w'], h=r['h'], faces=f[0], subject=f[1]), ar); W, H = m.size
    cw, ch = (ar * H, H) if W / H > ar else (W, W / ar); x, y = cx * W - cw / 2, cy * H - ch / 2; x, y = min(max(x, 0), W - cw), min(max(y, 0), H - ch)
    return m.crop((round(x), round(y), round(x + cw), round(y + ch)))
def sheet(rows, out, shape=None, cols=8):
    from PIL import Image, ImageDraw
    w, h = 285, (507 if shape == 'reel' else 356 if shape == 'carousel' else 285); S = Image.new('RGB', (cols * (w + 5), -(-len(rows) // cols) * (h + 34)), '#111'); D = ImageDraw.Draw(S)
    for i, r in enumerate(rows):
        x, y = i % cols * (w + 5), i // cols * (h + 34)
        try:
            m = img(r); m = crop(m, r, SHAPE[shape]) if shape else m; m.thumbnail((w, h)); S.paste(m, (x, y))
        except (Exception, SystemExit) as e: print('could not draw', r['id'], e)  # die() on an unplugged drive: blank tile, not a crash
        D.text((x + 4, y + h + 3), f"{r['id']}" + (f" {r['seconds']:.0f}s" if r['seconds'] else ' live' if r['live'] else '') + f"  {(r['taken'] or '')[5:10]}", fill='white', font_size=19)
    S.save(out, quality=86); print(out)
def find(a):
    w, v = ['utility=0', 'dup_of is null', "coalesce(ok,'')<>'no'"], []
    for t in a.tags: w.append("(' '||tags||' ') like ?"); v.append(f'% {t}%')
    if a.place: w.append('place like ?'); v.append(a.place + '%')
    if a.since: w.append('taken>=?'); v.append(a.since)
    if a.until: w.append('taken<?'); v.append(a.until)
    if a.kind == 'live': w.append("live=1 and kind='photo'")
    elif a.kind: w.append('kind=?'); v.append(a.kind)
    if a.solo: w.append('faces=1')
    if a.no_people: w.append('people=0')
    if a.sound: w.append('sound=1')
    if not a.used: w.append('coalesce(dup_of,asset.id) not in (select coalesce(dup_of,asset.id) from used join asset on asset.id=used.id)')
    by = a.shape or 'reel'
    def usable(r):  # can it be rendered right now, drive or no drive
        if os.path.exists(f"{SRC[r['source']]}/{r['file']}"): return True
        if r['kind'] == 'video': return os.path.exists(f"{WORK}/sdr/{r['id']}.mov")
        if a.kind == 'live': return os.path.exists(f"{WORK}/sdr/{r['id']}L.mov")
        return os.path.exists(f"{LIB}/clean/{r['id']}.jpg") or bool(glob.glob(f"{WORK}/ph/{r['id']}.*jpg"))
    R = q(f"select asset.* from asset left join review on review.id=asset.id where {' and '.join(w)} order by {'taken' if a.by_date else by + ' desc'}", *v)
    if a.offline: R = [r for r in R if usable(r)]
    n = len(R); seen = collections.Counter(); P = []
    for r in R:  # spread: no more than --per-hour from the same hour
        k = (r['taken'] or r['id'])[:13]
        if seen[k] < a.per_hour: seen[k] += 1; P.append(r)
    P = P[a.skip:a.skip + a.n]; print(f'{n} match, showing {len(P)}')
    if P: sheet(P, f'{LIB}/find.jpg', a.shape); print(' '.join(r['id'] for r in P))
def review(a):
    for i in a.ids: DB.execute('insert or replace into review values(?,?,?)', (one(i)['id'], a.ok, a.note))
    DB.commit(); print(len(a.ids), 'marked', a.ok)

def strip(a):
    """Nine frames of each clip with their times, to pick where a shot should start and to see who walks in."""
    from PIL import Image, ImageDraw; from concurrent.futures import ThreadPoolExecutor; w, h = 212, 380; S = Image.new('RGB', (9 * (w + 3), len(a.ids) * (h + 5)), '#111'); D = ImageDraw.Draw(S)
    for y, i in enumerate(a.ids):
        r = one(i)
        if not r['seconds']: print(i, 'is not a video, skipped'); continue
        def grab(x):
            t = r['seconds'] * (x + .3) / 9; f = f"{WORK}/out/.s-{r['id']}-{x}.jpg"
            subprocess.run(['ffmpeg', '-y', '-v', 'error', '-hwaccel', 'videotoolbox', '-ss', f'{t:.2f}', '-i', path(r), '-frames:v', '1', '-vf', f'scale={w * 2}:-2', f], check=True)
            m = Image.open(f); m.thumbnail((w, h)); os.remove(f); return x, t, m
        with ThreadPoolExecutor(4) as ex:  # four frames at a time: the drive is the slow part
            for x, t, m in ex.map(grab, range(9)):
                S.paste(m, (x * (w + 3), y * (h + 5))); D.text((x * (w + 3) + 5, y * (h + 5) + 4), f"{r['id']} {t:.1f}", fill='yellow', font_size=18, stroke_width=2, stroke_fill='black')
    S.save(LIB + '/strip.jpg', quality=86); print(LIB + '/strip.jpg')

# ---------- make ----------
def get(i, shape='reel', live=False, polish=True):
    """Full-size copy ready to edit. Photos come out already cropped around the subject. Returns the work name."""
    from PIL import Image, ImageOps; import pillow_heif; pillow_heif.register_heif_opener()
    r = one(i)
    if r['kind'] == 'video' or live:
        n = r['id'] + ('L' if live else ''); o = f'{WORK}/sdr/{n}.mov'
        if os.path.exists(o): return n  # already converted: works with the drive unplugged
        s = path(r)
        if live:
            if not r['live']: die(f"{r['id']} is not a Live Photo")
            s = next(p for e in ('.MOV', '.mov', '.MP4', '.mp4') if os.path.exists(p := os.path.splitext(s)[0] + e))
        if not os.path.exists(o):
            if r['source'].startswith('osmo'):  # 4K SDR already: keep enough pixels for a 9:16 crop of a landscape clip
                subprocess.run(['ffmpeg', '-y', '-v', 'error', '-hwaccel', 'videotoolbox', '-i', s, '-vf', "scale='if(gt(iw,ih),-2,1080)':'if(gt(iw,ih),1920,-2)',fps=30", '-c:v', 'h264_videotoolbox', '-b:v', '24M', '-c:a', 'aac', o + '.part.mov'], check=True); os.replace(o + '.part.mov', o)
            else: subprocess.run(['avconvert', '--preset', 'Preset1920x1080', '--source', s, '--output', o], check=True, capture_output=True)
        return n
    lk = LOOK if polish else None; o = f"{WORK}/ph/{r['id']}.{shape}{'p' if lk else ''}.jpg"
    if not os.path.exists(o):
        c = f'{WORK}/ph/{i}.jpg'  # full-size copy cached under its alias: works with the drive unplugged
        src = c if os.path.exists(c) and not os.path.exists(f"{SRC[r['source']]}/{r['file']}") else path(r)
        t = o + '.part.jpg'; crop(ImageOps.exif_transpose(Image.open(src)).convert('RGB'), r, SHAPE[shape]).save(t, quality=95)
        if lk: look_photo(t, lk, shape == 'carousel')
        os.replace(t, o)
    return os.path.basename(o)[:-4]
def look_photo(o, lk, lut):
    """House look on a photo: Apple's auto-enhance, then (carousels only, reels get it on the whole video) the film LUT."""
    b = KIT + '/.bin/polish'
    if not os.path.exists(b): subprocess.run(['swiftc', '-O', KIT + '/polish.swift', '-o', b], check=True)
    if lk.get('auto'): subprocess.run([b, o, o, str(lk['auto'])], check=True)
    if lut and lk.get('lut'):
        t = o + '.t.jpg'; subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', o, '-filter_complex', lut_filter('0', 'mid', lk) + ';[mid]format=yuvj444p[out]', '-map', '[out]', '-q:v', '2', t], check=True); os.replace(t, o)
def lut_filter(i, o, lk):
    return f"[{i}]split[la{o}][lb{o}];[lb{o}]lut3d=file='{lk['lut']}':interp=tetrahedral[lc{o}];[la{o}][lc{o}]blend=all_mode=normal:all_opacity={lk.get('strength', .5)}[{o}]"
def ids_in(p):
    """Every library item a spec uses: reels use shots + sound, carousels use slides."""
    return [re.split(r'[@~]', s[0] if isinstance(s, list) else s)[0] for s in p.get('shots', [])] + [s['ph'] for s in p.get('slides', [])] + ([p['sound']] if p.get('sound') else [])
def beats(p):
    """"bpm": cuts land on the beat. A shot without its own length gets the cut rounded to whole beats (one beat, or two when one
    beat is under 0.45s); a shot with a length keeps the nearest whole number of beats. Ends are placed on the 30fps grid from the start,
    so 0.5s at 117 BPM doesn't drift a frame per cut."""
    b = 60 / float(p['bpm']); n = max(1, round(p.get('cut', .7) / b)) if p.get('cut') else (1 if b >= .45 else 2); t = 0; out = []
    for s in p['shots']:
        k = max(1, round(s[1] / b)) if isinstance(s, list) and len(s) > 1 else n
        e = t + k * b; out.append((round(e * 30) - round(t * 30)) / 30); t = e
    return out
def make(a):
    P = json.load(open(a.spec)); out = f'{WORK}/out'; R = []; C = {}
    for p in P:
        for k in ('lane', 'name', 'format', 'caption'):
            if not p.get(k): die(f"{p.get('name', '?')}: '{k}' is missing")
        if p['lane'] not in LANES: die(f"unknown lane {p['lane']}. Lanes: {', '.join(LANES)}")
        if chr(8212) in json.dumps(p, ensure_ascii=False): die(f"{p['name']}: em dash in the text")
        for i in ids_in(p):
            r = one(i); v = q('select ok from review where id=?', r['id'])
            if not CFG.get('people_gate', True): continue  # owner's call: people in shots are fine
            if r['people'] and not (v and v[0]['ok'] == 'yes'): die(f"{r['id']} has people in it and nobody has checked it. Look at it, then `roll review yes {r['id']}`.")
            if v and v[0]['ok'] == 'no': die(f"{r['id']} was rejected in review.")
        pl = p.get('look', True) is not False
        if p.get('shots'):
            S = []; BD = beats(p) if p.get('bpm') else None
            for k, s in enumerate(p['shots']):
                nm, rest = (s[0], s[1:]) if isinstance(s, list) else (s, []); i, mv = (nm.split('~') + [None])[:2]
                if BD: rest = [BD[k]]
                if '@' in i: c, t = i.split('@'); z = f'{get(c)}@{t}'
                elif mv == 'live': z = get(i, live=True) + '@0.2'; mv = None
                elif one(i)['kind'] == 'video': z = f"{get(i)}@{max(0, (one(i)['best_at'] or 0) - .4):.2f}"
                else: z = get(i, polish=pl) + '.jpg'
                d = (rest or [p.get('cut', .7)])[0]
                if '@' in z and (r := one(i.split('@')[0]))['kind'] == 'video' and float(z.split('@')[1]) + d > r['seconds'] + .02: die(f"{p['name']}: {r['id']} is {r['seconds']:.1f}s long, can't play {d}s from {z.split('@')[1]}")
                S.append([z + (f'~{mv}' if mv else ''), d])
            R.append(dict(p, look=LOOK if pl else None, shots=S, cut=p.get('cut', .7), text=p.get('text', []), **({'sound': get(p['sound'])} if p.get('sound') else {})))
        else: C[p['name']] = [dict(s, ph=get(s['ph'], 'carousel', polish=pl)) for s in p['slides']]
    if R: json.dump(R, open(WORK + '/reels.json', 'w'), ensure_ascii=False); subprocess.run([sys.executable, KIT + '/viral.py', WORK + '/reels.json', WORK, out], check=True)
    if C: json.dump(C, open(WORK + '/car.json', 'w'), ensure_ascii=False); subprocess.run([sys.executable, KIT + '/carousel.py', WORK + '/car.json', WORK, out], check=True)
    check([p['name'] for p in P]); print('LOOK at the sheet above before you ship. Then: roll ship', a.spec)
def check(names):
    from PIL import Image; rows = []; bad = 0
    for n in names:
        v, d = f'{WORK}/out/{n}.mp4', f'{WORK}/out/{n}'
        if os.path.exists(v) and not os.path.isdir(d):
            j = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-show_streams', '-show_format', '-of', 'json', v], capture_output=True, text=True).stdout); s = j['streams'][0]; D = float(j['format']['duration'])
            e = subprocess.run(['ffmpeg', '-v', 'error', '-i', v, '-f', 'null', '-'], capture_output=True, text=True).stderr; loc = [k for k in j['format'].get('tags', {}) if 'location' in k.lower()]
            ok = (s['width'], s['height']) == (1080, 1920) and 3 <= D <= 90 and not e and not loc; bad += not ok; print('ok ' if ok else 'BAD', n, f'{D:.1f}s'); F = []
            for i in range(9):
                t = f'{WORK}/out/.f.jpg'; subprocess.run(['ffmpeg', '-y', '-v', 'error', '-ss', f'{D * (i + .5) / 9:.2f}', '-i', v, '-frames:v', '1', '-vf', 'scale=270:-2', t], check=True); F.append(Image.open(t).copy())
        else: F = [Image.open(f) for f in sorted(glob.glob(d + '/*.jpg'))]; ok = len(F) and all(m.size == (1080, 1350) for m in F); bad += not ok; print('ok ' if ok else 'BAD', n, len(F), 'slides')
        for m in F: m.thumbnail((270, 480))
        rows.append(F)
    S = Image.new('RGB', (max(len(f) for f in rows) * 275, sum(max(m.height for m in f) + 8 for f in rows)), '#111'); y = 0
    for f in rows:
        for i, m in enumerate(f): S.paste(m, (i * 275, y))
        y += max(m.height for m in f) + 8
    S.save(WORK + '/check.jpg', quality=88); print(WORK + '/check.jpg'); bad and die(f'{bad} failed the check')
    json.dump({**passed(), **{n: stamp(n) for n in names}}, open(WORK + '/passed.json', 'w'))
def stamp(n): return max([os.path.getmtime(f) for f in [f'{WORK}/out/{n}.mp4', *glob.glob(f'{WORK}/out/{n}/*.jpg')] if os.path.exists(f)] or [0])
def passed(): return json.load(open(WORK + '/passed.json')) if os.path.exists(WORK + '/passed.json') else {}
def ship(a):
    for p in json.load(open(a.spec)):
        if a.only and p['name'] not in a.only: continue
        if not stamp(p['name']) or passed().get(p['name']) != stamp(p['name']): die(f"{p['name']} has not passed the check. Run `roll make` again and look at the sheet.")
        kind = 'reels' if p.get('shots') else 'carousels'; L = f"{READY}/{LANES[p['lane']]['folder']}"; os.makedirs(f'{L}/{kind}', exist_ok=True); os.makedirs(L + '/_posted', exist_ok=True)
        if q('select 1 from post where lane=? and name=? and kind=?', p['lane'], p['name'], kind): die(f"{p['name']} is already in {p['lane']}")
        n = max([int(m[1]) for f in os.listdir(f'{L}/{kind}') + os.listdir(L + '/_posted') if (m := re.match(r'(\d{2,3})-', f))] or [0]) + 1; b = f"{n:02d}-{p['name']}"; o = f"{WORK}/out/{p['name']}"
        if kind == 'reels': shutil.copy(o + '.mp4', f'{L}/{kind}/{b}.mp4')
        else:
            shutil.copytree(o, f'{L}/{kind}/{b}')
            if LANES[p['lane']].get('pdf'):
                from PIL import Image; I = [Image.open(f).convert('RGB') for f in sorted(glob.glob(o + '/*.jpg'))]; I[0].save(f'{L}/{kind}/{b}.pdf', save_all=True, append_images=I[1:], resolution=150, quality=92)
        open(L + '/CAPTIONS.md', 'a').write(f"\n**{kind}/{b}**" + (f" ({p['note']})" if p.get('note') else '') + f"\n{p['caption']}\n")
        c = DB.execute('insert into post(lane,name,kind,format,caption,made) values(?,?,?,?,?,?)', (p['lane'], p['name'], kind, p['format'], p['caption'], TODAY)).lastrowid
        for i in set(ids_in(p)): DB.execute('insert or ignore into used values(?,?)', (c, one(i)['id']))
        DB.commit(); print('ready:', f'{L}/{kind}/{b}')

def adopt(a):
    """Bring a finished video made elsewhere (a YouTube Short, an episode cut) into an account's ready folder, logged like any post.
    Shows 12 frames first: nothing goes in until someone has looked (--looked after you have)."""
    from PIL import Image
    v = X(a.video); D = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', v], capture_output=True, text=True, check=True).stdout)
    if not a.looked:
        F = []; t = f'{WORK}/out/.a.jpg'
        for k in range(12):
            subprocess.run(['ffmpeg', '-y', '-v', 'error', '-ss', f'{D * (k + .5) / 12:.2f}', '-i', v, '-frames:v', '1', '-vf', 'scale=240:-2', t], check=True); F.append(Image.open(t).copy())
        S = Image.new('RGB', (240 * 12, max(f.height for f in F)), '#111')
        for k, f in enumerate(F): S.paste(f, (240 * k, 0))
        S.save(f'{WORK}/adopt.jpg', quality=85); print(f'{WORK}/adopt.jpg  {D:.0f}s. Look for the people rule, then run again with --looked.'); return
    cap = a.caption or (json.load(open(X(a.meta))).get('ig', '') if a.meta else '') or die('a caption is needed: --caption or --meta')
    L = f"{READY}/{LANES[a.lane]['folder']}"; os.makedirs(L + '/reels', exist_ok=True); os.makedirs(L + '/_posted', exist_ok=True)
    if q('select 1 from post where lane=? and name=? and kind=?', a.lane, a.name, 'reels'): die(f'{a.name} is already in {a.lane}')
    n = max([int(m[1]) for f in os.listdir(L + '/reels') + os.listdir(L + '/_posted') if (m := re.match(r'(\d{2,3})-', f))] or [0]) + 1; b = f'{n:02d}-{a.name}'
    shutil.copy(v, f'{L}/reels/{b}.mp4'); open(L + '/CAPTIONS.md', 'a').write(f"\n**reels/{b}** (from {os.path.basename(v)}, {D:.0f}s)\n{cap}\n")
    DB.execute('insert into post(lane,name,kind,format,caption,made) values(?,?,?,?,?,?)', (a.lane, a.name, 'reels', a.format, cap, TODAY)); DB.commit(); print('ready:', f'{L}/reels/{b}.mp4')

# ---------- post and learn ----------
def key(f): return re.sub(r'^\d{2,3}-', '', re.sub(r'\.(mp4|pdf)$', '', f)), 'reels' if f.endswith('.mp4') else 'carousels'
def lane_files(l):
    L = f"{READY}/{LANES[l]['folder']}"; g = lambda d: {key(f): f for f in (sorted(os.listdir(L + '/' + d)) if os.path.isdir(L + '/' + d) else []) if f[0] not in '._' and not f.endswith('.pdf')}
    return {**g('reels'), **g('carousels')}, g('_posted')
def post(lane, name):
    n = re.sub(r'^\d{2,3}-', '', name.rstrip('/').split('/')[-1]); k, kind = key(n); R = q('select * from post where lane=? and name=?', lane, k)
    if len(R) > 1: R = [r for r in R if r['kind'] == (kind if name.endswith('.mp4') or 'carousels' in name else 'x')] or die(f'{k} is both a reel and a carousel: say reels/{k}.mp4 or carousels/{k}')
    return R[0] if R else die(f'no post called {k} in {lane}')
def sync():
    """Dragging a file into _posted is how a post gets logged."""
    for l in LANES:
        live, done = lane_files(l)
        for n, k in done:
            if DB.execute('update post set posted=? where lane=? and name=? and kind=? and posted is null', (TODAY, l, n, k)).rowcount: print('logged as posted today:', l, n)
    DB.commit()
def posted(a):
    live, _ = lane_files(a.lane); r = post(a.lane, a.name); n = (r['name'], r['kind'])
    if n in live:
        L = f"{READY}/{LANES[a.lane]['folder']}"
        for f in glob.glob(f"{L}/{r['kind']}/{glob.escape(re.sub(r'.mp4$', '', live[n]))}*"):
            shutil.move(f, L + '/_posted/')
    DB.execute('update post set posted=coalesce(?,posted,?), url=coalesce(?,url) where id=?', (a.date, TODAY, a.url, r['id']))
    if not a.date: DB.execute('update post set posted_at=coalesce(posted_at,?) where id=?', (datetime.datetime.now().astimezone().isoformat(timespec='seconds'), r['id']))
    if a.song: DB.execute('update post set song=? where id=?', (a.song, r['id']))
    DB.commit(); print('posted:', a.lane, *n)
def windows():
    """Posting windows from the specs: {name: (first day, last day)} for posts that only make sense around a date."""
    W = {}
    for f in sorted(glob.glob(os.path.dirname(os.path.realpath(X(os.environ.get('ROLL_CONFIG', '~/.camera-roll.json')))) + '/specs/*.json')):
        for p in json.load(open(f)):
            if isinstance(p, dict) and p.get('window'): W[(p.get('lane'), p['name'])] = tuple(p['window'])
    return W
def rank(R, multiple, W, lane, today):
    """Order what to post: dated posts inside their window first, then formats that beat the median, then the newest. Outside the window = held back."""
    ok = [r for r in R if (w := W.get((lane, r['name']))) is None or w[0] <= today <= w[1]]
    return sorted(ok, key=lambda r: ((lane, r['name']) not in W, -multiple.get(r['format'], 1), -r['id']))
def next_(a):
    """One answer before posting: GO or WAIT, and exactly which file, caption and song idea."""
    import statistics as st
    sync(); live, _ = lane_files(a.lane); now = datetime.datetime.now().astimezone()
    N = q('select format,views from post where lane=? and views is not null', a.lane); med = st.median(r['views'] for r in N) or 1 if len(N) >= 3 else None; F = collections.defaultdict(list)
    for r in N: F[r['format']].append(r['views'])
    mult = {f: st.median(v) / med for f, v in F.items()} if med else {}
    R = [r for r in q("select * from post where lane=? and kind='reels' and posted is null", a.lane) if (r['name'], 'reels') in live and 'PEDIR-OK' not in live[(r['name'], 'reels')]]
    L = f"{READY}/{LANES[a.lane]['folder']}/reels/"; P = rank(R, mult, windows(), a.lane, TODAY)[:a.n]
    last = q('select name,posted_at from post where lane=? and posted_at is not null order by posted_at desc limit 1', a.lane); today = q('select count(*) n from post where lane=? and posted=?', a.lane, TODAY)[0]['n']
    gap = (now - datetime.datetime.fromisoformat(last[0]['posted_at'])).total_seconds() / 60 if last else 9999
    locked = b'"CGSSessionScreenIsLocked"=Yes' in subprocess.run(['ioreg', '-n', 'Root', '-d1'], capture_output=True).stdout
    why = [m for m in ('the Mac is locked: Edits cannot be driven, ask the owner to unlock it' if locked else '', f'{a.gap - gap:.0f} min left of the {a.gap} min gap after {last[0]["name"]}' if gap < a.gap else '', f'{today} already posted today, the cap is {a.cap}' if today >= a.cap else '') if m]
    print(('WAIT: ' + '; '.join(why)) if why else 'GO'); print(f'posted today: {today} of {a.cap}')
    for r in P: print(f"\n{live[(r['name'], 'reels')]}   [{r['format']}, {mult.get(r['format'], 0):.1f}x median]" .replace('0.0x median', 'no numbers yet') + f"\n  file:    {L}{live[(r['name'], 'reels')]}\n  caption: {r['caption']}")
def result(a):
    DB.execute('update post set views=coalesce(?,views),likes=coalesce(?,likes),comments=coalesce(?,comments),shares=coalesce(?,shares),saves=coalesce(?,saves),checked=? where id=?', (a.views, a.likes, a.comments, a.shares, a.saves, TODAY, post(a.lane, a.name)['id']))
    DB.commit(); print('saved')
def ingest(a):
    """Numbers from an Instagram insights export (Muse's weekly JSON, or any JSON/CSV with caption + date + counts).
    Matches each row to a logged post by URL, else by caption within 3 days of the posted date. Never invents a match."""
    for c in ('follows', 'reach'):
        if c not in [r[1] for r in DB.execute('pragma table_info(post)')]: DB.execute(f'alter table post add column {c} int')
    p = X(a.file); raw = json.load(open(p)) if p.endswith('.json') else list(csv.DictReader(open(p)))
    rows = raw.get('items') or raw.get('media') or raw.get('data') or [] if isinstance(raw, dict) else raw
    pick = lambda d, *k: next((d[x] for x in k if d.get(x) not in (None, '')), None)
    num = lambda v: int(float(v)) if v not in (None, '') else None
    words = lambda s: set(re.findall(r'\w{3,}', (s or '').lower()))
    P = q('select * from post where posted is not null'); hit = miss = 0
    for d in rows:
        cap = pick(d, 'caption', 'text'); url = pick(d, 'permalink', 'url', 'link'); day = str(pick(d, 'timestamp', 'date', 'posted', 'taken_at') or '')[:10]
        best = next((r for r in P if url and r['url'] and r['url'].rstrip('/') == url.rstrip('/')), None)
        if not best and day:
            near = [r for r in P if abs((datetime.date.fromisoformat(r['posted'][:10]) - datetime.date.fromisoformat(day)).days) <= 3]
            sc = sorted(((len(words(cap) & words(r['caption'])) / max(1, len(words(r['caption']))), r) for r in near), key=lambda t: -t[0])
            if sc and sc[0][0] >= .5: best = sc[0][1]
        if not best: miss += 1; print(f'  no match: {day} {(cap or "")[:50]!r}'); continue
        v = dict(views=num(pick(d, 'views', 'plays', 'video_views', 'ig_reels_aggregated_all_plays_count')), likes=num(pick(d, 'likes', 'like_count')),
                 comments=num(pick(d, 'comments', 'comments_count')), shares=num(pick(d, 'shares')), saves=num(pick(d, 'saves', 'saved')),
                 reach=num(pick(d, 'reach')), follows=num(pick(d, 'follows', 'follows_count')))
        DB.execute('update post set ' + ','.join(f'{k}=coalesce(?,{k})' for k in v) + ', checked=?, url=coalesce(url,?) where id=?', (*v.values(), TODAY, url, best['id']))
        hit += 1; print(f"  {best['name']}: {v['views']} views, {v['shares']} shares, {v['saves']} saves, {v['follows']} follows")
    DB.commit(); print(f'{hit} matched, {miss} not in the post log'); learn()
def learn(a=None):
    import statistics as st; any_ = 0
    for l in LANES:
        R = q('select * from post where lane=? and views is not null order by views desc', l)
        if len(R) < 3: print(f'{l}: {len(R)} posts with numbers, need 3 before this means anything'); continue
        any_ = 1; med = st.median(r['views'] for r in R) or 1; F = collections.defaultdict(list); print(f'\n{l}: median {med:.0f} views')
        for r in R: F[r['format']].append(r)
        for f, x in sorted(F.items(), key=lambda kv: -st.median(r['views'] for r in kv[1])):
            m = st.median(r['views'] for r in x) / med; s = sum((r['saves'] or 0) + (r['shares'] or 0) for r in x) / max(1, sum(r['views'] for r in x)) * 100
            print(f"  {f}: {m:.1f}x median, {s:.1f}% saved or shared, {len(x)} posts -> " + ('make more' if m >= 1.5 and len(x) > 1 else 'one hit, repeat to confirm' if m >= 1.5 else 'rest it' if m < .6 and len(x) > 2 else 'keep testing'))
    return any_
def status(a):
    sync(); out = dict(lanes={}, library={}, todo=[])
    for l, c in LANES.items():
        live, _ = lane_files(l); last = q('select max(posted) d from post where lane=?', l)[0]['d']; need = c.get('per_week', 3); out['lanes'][l] = dict(ready=len(live), last=last, weeks=round(len(live) / need, 1), next=min(live.values()) if live else None)
        if len(live) < need: out['todo'].append(f'{l}: only {len(live)} ready, wants {need} a week')
        old = [r['name'] for r in q("select name from post where lane=? and posted is not null and views is null and posted<=date('now','-3 day')", l)]
        if old: out['todo'].append(f"{l}: add numbers for {', '.join(old[:4])}")
    t = q("select count(*) n, sum(kind='video') v, sum(live) lv, max(taken) last from asset where taken<=datetime('now','+1 day')")[0]; u = q('select count(distinct id) n from used')[0]['n']
    f = q("select count(*) n from asset left join review on review.id=asset.id where utility=0 and dup_of is null and coalesce(ok,'')<>'no' and score>=.5 and coalesce(dup_of,asset.id) not in (select coalesce(dup_of,asset.id) from used join asset on asset.id=used.id)")[0]['n']
    out['library'] = dict(items=t['n'], videos=t['v'], live_photos=t['lv'], newest=t['last'], used=u, strong_unused=f)
    out['connected'] = {s: os.path.isdir(p + '/DCIM') for s, p in SRC.items()}
    if t['last'] and (datetime.date.today() - datetime.date.fromisoformat(t['last'][:10])).days > CFG.get('import_every_days', 7): out['todo'].append(f"newest photo in the library is {t['last'][:10]}: import new ones")
    if a.json: return print(json.dumps(out))
    for l, x in out['lanes'].items(): print(f"{l:16} {x['ready']:3} ready ({x['weeks']} weeks)   last posted {x['last'] or 'never'}   next: {x['next']}")
    print(f"\nlibrary: {t['n']} items ({t['v']} videos, {t['lv']} Live Photos), {u} used, {f} strong shots never used. newest {t['last']}"); print('\n'.join('TODO ' + x for x in out['todo']))

# ---------- new photos in ----------
def clean(a):
    """Erase people from photos where they are small (strangers in the background). It erases EVERY person, the owner too: only run it on shots where nobody should stay. The cleaned file replaces the original in every
    later render. It still needs eyes: `roll review yes` after looking. A person bigger than --max of the frame is skipped. Proven 15 Dec: works for one figure on water, sky or sand; a big figure on foliage turns into a smear and a crowd leaves tiny people behind, so look at every pair."""
    from PIL import Image, ImageOps; import pillow_heif; pillow_heif.register_heif_opener()
    d = f'{LIB}/clean'; t = f'{WORK}/clean'; os.makedirs(d, exist_ok=True); os.makedirs(t, exist_ok=True); B = KIT + '/.bin/personmask'; done = []
    if not os.path.exists(B): subprocess.run(['swiftc', '-O', KIT + '/personmask.swift', '-o', B], check=True)
    for i in a.ids:
        r = one(i)
        if r['kind'] != 'photo': print(f"{r['id']}: only photos, skipped"); continue
        if os.path.exists(f"{d}/{r['id']}.jpg") and not a.redo: print(f"{r['id']}: already clean"); done.append(r); continue
        m = ImageOps.exif_transpose(Image.open(f"{SRC[r['source']]}/{r['file']}")).convert('RGB'); m.thumbnail((3000, 3000)); src = f"{t}/{r['id']}.jpg"; m.save(src, quality=95)
        cov = float(subprocess.run([B, src, f"{t}/{r['id']}.png", str(a.grow)], capture_output=True, text=True, check=True).stdout.strip() or 0)
        if cov == 0: print(f"{r['id']}: no person found"); continue
        if cov > a.max: print(f"{r['id']}: person is {cov:.0%} of the frame, that is the photo, skipped"); continue
        subprocess.run(['iopaint', 'run', '--model=lama', '--device=mps', '--image', src, '--mask', f"{t}/{r['id']}.png", '--output', f"{t}/out"], check=True, capture_output=True); subprocess.run(['sips', '-s', 'format', 'jpeg', '-s', 'formatOptions', '95', f"{t}/out/{r['id']}.png", '--out', f"{d}/{r['id']}.jpg"], check=True, capture_output=True); shutil.rmtree(f"{t}/out")
        left = float(subprocess.run([B, f"{d}/{r['id']}.jpg", f"{t}/{r['id']}.left.png", '0'], capture_output=True, text=True, check=True).stdout.strip() or 0)
        if left > .002: os.remove(f"{d}/{r['id']}.jpg"); print(f"{r['id']}: a person is still visible after erasing ({left:.1%}), thrown away"); continue
        for c in [f"{LIB}/thumbs/{r['id']}.jpg", *glob.glob(f"{WORK}/ph/{r['id']}.*")]:
            if os.path.exists(c): os.remove(c)
        print(f"{r['id']}: cleaned ({cov:.1%} of the frame)"); done.append(r)
    if done:
        S = [Image.open(f"{t}/{r['id']}.jpg") if os.path.exists(f"{t}/{r['id']}.jpg") else img(r) for r in done]
        rows = [x for r, b in zip(done, S) for x in (b, Image.open(f"{d}/{r['id']}.jpg"))]; w = 300
        sh = Image.new('RGB', (w * 2 * min(4, len(done)), w * 2 * ((len(done) + 3) // 4)), '#111')
        for k, x in enumerate(rows): x = x.copy(); x.thumbnail((w, w * 2)); sh.paste(x, ((k % 8) * w, (k // 8) * w * 2))
        sh.save(f'{LIB}/clean.jpg', quality=85); print(f'{LIB}/clean.jpg  (before | after pairs). Look, then `roll review yes <ids>` for the ones that pass.')
def import_(a):
    """Google Photos download (zip or folder) into the local source. Skips anything already in the library."""
    import hashlib; base = f"{SRC['google']}/DCIM"; os.makedirs(base, exist_ok=True); n = 1
    while os.path.exists(d := f"{base}/G{TODAY[2:].replace('-', '')}{chr(96 + n)}"): n += 1
    tmp = d + '.part'; shutil.rmtree(tmp, ignore_errors=True); os.makedirs(tmp); EXT = ('.heic', '.heif', '.jpg', '.jpeg', '.dng', '.mov', '.mp4')
    for p in a.paths:
        p = X(p)
        if p.lower().endswith('.zip'):
            with zipfile.ZipFile(p) as z:
                for m in z.infolist():
                    b = os.path.basename(m.filename)
                    if m.is_dir() or b.startswith('.') or not b.lower().endswith(EXT): continue
                    put(z.open(m), tmp, b, datetime.datetime(*m.date_time).timestamp())
        else:
            for f in ([p] if os.path.isfile(p) else [x for x in glob.glob(p + '/**/*', recursive=True) if os.path.isfile(x)]):
                if f.lower().endswith(EXT): put(open(f, 'rb'), tmp, os.path.basename(f), os.path.getmtime(f))
    sha = lambda f: hashlib.file_digest(open(f, 'rb'), 'sha1').hexdigest(); known = collections.defaultdict(list)
    for s, p in SRC.items():
        m = p + '/manifest.csv'
        if os.path.exists(m):
            for r in csv.DictReader(open(m)): known[int(r['bytes'])].append(f"{p}/{r['path']}")
        elif os.path.isdir(p + '/DCIM'):
            for f in glob.glob(p + '/DCIM/*/*'):
                if not f.startswith(tmp): known[os.path.getsize(f)].append(f)
    dup = 0
    for f in sorted(glob.glob(tmp + '/*')):
        if any(os.path.exists(k) and sha(k) == sha(f) for k in known[os.path.getsize(f)]): os.remove(f); dup += 1
    left = len(os.listdir(tmp)); print(f'{left} new, {dup} already in the library')
    if left: os.rename(tmp, d); scan()
    else: os.rmdir(tmp)
def put(src, d, b, t):
    n, e = os.path.splitext(b); o = f'{d}/{b}'; k = 2
    while os.path.exists(o): o = f'{d}/{n}~{k}{e}'; k += 1
    with src, open(o, 'wb') as f: shutil.copyfileobj(src, f)
    os.utime(o, (t, t))
def backup(a):
    d = SRC['backup']; vol = '/'.join(d.split('/')[:3])
    if not os.path.ismount(vol): die(f'{vol} is not connected')
    if not subprocess.run(['idevice_id', '-l'], capture_output=True, text=True).stdout.strip(): die('iPhone not found. Plug it in and unlock it.')
    r = subprocess.run(['caffeinate', '-ims', sys.executable, KIT + '/pull.py', d]).returncode
    if r: die('copy did not finish. Run it again, it carries on where it stopped.')
    scan()
def alias(a):
    for r in csv.reader(open(a.csv)):
        b = q('select id from asset where source=? and file=?', 'backup', r[2])
        if b: DB.execute('insert or replace into alias values(?,?,?)', (r[0], r[1], b[0]['id']))
    DB.commit(); print(q('select count(*) n from alias')[0]['n'], 'old names linked')

A = argparse.ArgumentParser(prog='roll', description=__doc__); s = A.add_subparsers(dest='c', metavar='command')
def cmd(n, f, h): p = s.add_parser(n, help=h); p.set_defaults(f=f); return p
p = cmd('status', status, 'what is ready per account, what to do next'); p.add_argument('--json', action='store_true')
p = cmd('find', find, 'best shots that fit, as a contact sheet'); p.add_argument('tags', nargs='*'); p.add_argument('--shape', choices=SHAPE); p.add_argument('--place'); p.add_argument('--since'); p.add_argument('--until'); p.add_argument('--kind', choices=['photo', 'video', 'live'])
for o in ('solo', 'no-people', 'sound', 'used', 'by-date', 'offline'): p.add_argument('--' + o, action='store_true')
p.add_argument('-n', type=int, default=40); p.add_argument('--skip', type=int, default=0); p.add_argument('--per-hour', type=int, default=2)
p = cmd('review', review, 'mark shots yes or no after looking at them'); p.add_argument('ok', choices=['yes', 'no']); p.add_argument('ids', nargs='+'); p.add_argument('--note', default='')
p = cmd('strip', strip, 'nine frames of each clip with times'); p.add_argument('ids', nargs='+')
p = cmd('clean', clean, 'erase small background people from photos (IOPaint)'); p.add_argument('ids', nargs='+'); p.add_argument('--max', type=float, default=.06); p.add_argument('--grow', type=float, default=18); p.add_argument('--redo', action='store_true')
p = cmd('make', make, 'render a spec and check it'); p.add_argument('spec')
p = cmd('ship', ship, 'move rendered posts into the account folder'); p.add_argument('spec'); p.add_argument('--only', nargs='*')
p = cmd('adopt', adopt, 'bring a finished video (a Short) into a ready folder'); p.add_argument('lane', choices=LANES); p.add_argument('video'); p.add_argument('name'); p.add_argument('--format', default='story'); p.add_argument('--caption'); p.add_argument('--meta'); p.add_argument('--looked', action='store_true')
p = cmd('posted', posted, 'log a post (or drag the file into _posted)'); p.add_argument('lane', choices=LANES); p.add_argument('name'); p.add_argument('--url'); p.add_argument('--date'); p.add_argument('--song')
p = cmd('next', next_, 'GO or WAIT, and which reel to post now'); p.add_argument('lane', nargs='?', choices=LANES, default=next(iter(LANES))); p.add_argument('-n', type=int, default=3); p.add_argument('--gap', type=int, default=20); p.add_argument('--cap', type=int, default=5)
p = cmd('result', result, 'save the numbers of a post'); p.add_argument('lane', choices=LANES); p.add_argument('name')
for o in ('views', 'likes', 'comments', 'shares', 'saves'): p.add_argument('--' + o, type=int)
cmd('learn', learn, 'which formats beat your own median')
p = cmd('ingest', ingest, 'load post numbers from an insights export (Muse JSON or CSV)'); p.add_argument('file')
p = cmd('import', import_, 'add a Google Photos download (zip or folder)'); p.add_argument('paths', nargs='+')
cmd('backup', backup, 'copy new files from the iPhone by cable')
p = cmd('cache', cache, 'copy the best clips onto the Mac so the drive can stay unplugged'); p.add_argument('-n', type=int, default=400)
cmd('scan', lambda a: scan(), 'look at new files and rebuild the library'); cmd('index', lambda a: index(), 'rebuild the library from existing scans')
p = cmd('alias', alias, 'link old names: csv of name,photo|video,file'); p.add_argument('csv')
cmd('help', lambda a: A.print_help(), 'this list')
if __name__ == '__main__':
    a = A.parse_args(); a.f(a) if a.c else A.print_help()
