---
name: silva-camera-roll
description: "Turn a phone camera roll into finished reels and carousels per account, and keep a searchable library of every photo and video. Use when the user says \"content run\", \"make more content from my photos\", \"use my camera roll\", \"import my google photos\", \"back up my iphone\", \"find me good shots of\", \"what's ready to post\", \"what should I post today\", \"I posted it\", or \"which formats are working\". Ships `roll`, a CLI that scores photos and clips on-device (looks, framing, crop fit, text room, people, place, near-duplicates), renders 9:16 reels and 4:5 carousels with subject-aware crops, blocks unchecked people shots, files posts by account, and compares formats against the account's own median. NOT for LinkedIn decks from product screenshots (silva-carousel), NOT for captioning talking videos (embedded-captions), NOT for publishing (silva-post)."
---

# silva-camera-roll

The answer first: **stop picking from memory, query the library.** People use the same 50 recent shots because
nobody can hold 6,000 in their head. Proven 13 Dec 2026 on a 6,038-item camera roll: 1,700 strong shots,
about 150 ever used. The first query surfaced a clip of the owner on a horse with an eagle landing on their arm. It had been
skipped four batches in a row.

## The core trick

Three scores, not one. Apple's aesthetics score alone ranks pretty photos that die in a vertical crop.
`roll` combines looks, how much of the subject survives the 9:16 or 4:5 crop, and empty space for a line of
text, then folds near-duplicates and shows the sheet **already cropped**, so you judge the post and not the photo.

## The content run (do this, in order)

1. `roll status`. Read the TODO lines. Any lane with numbers missing: get them first (ask, a screenshot, or the platform's insights), save with `roll result`, or load a whole insights export at once with `roll ingest <file.json|csv>` (matches by permalink, else caption within 3 days; unmatched rows are listed, never guessed).
2. New photos. Google Photos album "Content" (link in `roll.json`, `google_album`) in the user's logged-in Chrome: Download all.
   Ask before downloading, unless the user already approved that album. Then `roll import <zip>`. No album link yet: ask for one, carry on without it.
3. `roll learn`. Make more of what beats the median, rest what doesn't.
4. Research, 2 searches at most: vidIQ outliers with `embeddingType: "format"`, in the lane's language. Keep a format only when the account was
   small and the views were 10x or more its median. Add it to the PLAYBOOK formats table with the post id.
5. `roll find` per idea. **Open the sheet image every time.** Mark what you see: `roll review no <ids>` for anyone the
   people rule excludes, `roll review yes <ids>` for the owner and allowed friends. An owner who is fine with anyone in shots sets `"people_gate": false` in roll.json and skips this.
6. Write `specs/<date>.json`, 6 to 10 posts, filling the emptiest lanes first. At most half may lean on one trip.
   For clips, `roll strip <ids>` shows nine frames with times: pick the start, catch anyone walking in.
7. `roll make <spec>`, open `work/check.jpg`, fix, repeat. Then `roll ship <spec>`.
   Optional finish in Instagram Edits (Mac app open, `edits` MCP connected), for reels that need a trending song: `newProject`, copy
   the `work/sdr` clips to `~/Movies/camera-roll-edits/<name>/` (the app can read nothing else), `addMedia` in order, `applyEdits` to trim,
   `addText` + SF Pro Display bold + `outline` emphasis (size 19 to 20, y 0.17), `listMusicTracks tab=trending`, `addMusicTrack`, `frameSheet`, `saveProject`.
   Editor tools only appear once a project is open. No publish tool in the MCP. With the owner's
   OK for that reel and account, post by computer use: Export, Share to Instagram (opens its own window), check "Sharing as", caption,
   Trial reel on, Share once, wait for "Shared successfully" (about a minute). Then `roll posted`.
8. `open` the ready folder. Tell the user what's new and the one to post first. Never post on your own: posting only happens through `/reel post` (standing trial-only approval from the owner).

**What to post now: `roll next`.** GO or WAIT (screen locked, gap since the last post, daily cap) plus the file and caption, best formats first.
A spec with `"window": ["2026-12-27", "2026-12-31"]` is posted first inside those days and held back outside them. The posting steps live in `reel-command.md`.

"I posted the cat one": `roll posted <lane> <name> [--song "..."]`. Dragging the file into `_posted` does the same thing.

## Spec

```json
[{"lane":"bhu-journey","name":"short-slug","format":"camera-roll","caption":"one line","cut":0.7,
  "shots":["136-6698","136-6702~punch","136-6678~live",["137-7846@3.0",2.5]],
  "sound":"136-6698",
  "text":[{"t":"one line\nof text","style":"stroke","size":62,"top":250,"anim":"pop","from":0,"to":3}]},
 {"lane":"linkedin","name":"slug","format":"stages-of","caption":"...",
  "slides":[{"ph":"137-7929","text":"words","top":110}]}]
```

- `@3.0` starts a clip at 3 seconds. Without it the clip starts at its best-looking frame.
- Moves: `~in` (default) `~out ~left ~right ~up ~hold ~punch`, and `~live` plays the motion inside a Live Photo. On a wide clip `clip@3.0~x70` moves the crop 70% across, for a face near the edge.
- `"real_sound": true` keeps the clips' own sound (YouTube Shorts with a voice). Leave it out for reels that get a song in Edits.
- Text styles: `stroke` (default choice), `plain`, `yellow`, `black`. Anim: `pop`, `type`, or none. Leave out `sound` for a silent file.
- Reel text safe zone: 230 to 1500 from the top. The app covers the rest.

## Set up for someone new

Write a `roll.json` (`root`, `ready`, `sources.backup`, `sources.google`, `lanes` with `folder`, `per_week`, `pdf`, and
`places` as `[lat min, lat max, lon min, lon max]`, first match wins), link it to `~/.camera-roll.json`, link `kit/roll.py` to `~/.local/bin/roll`, run `roll scan`.
Needs macOS 15+, `uv`, `ffmpeg`, Chrome, and `libimobiledevice` (`afcclient`) for cable backup.

## Upgrades (15 Dec 2026)

- **House look.** `look` in roll.json: Apple auto-enhance on every photo (`kit/polish.swift`), then a film LUT at a set strength over each
  whole reel and each carousel slide. Per post: `"look": false` to opt out (use that when testing the look itself). LUTs: G'MIC Film-Luts (MIT).
- **`roll clean <ids>`** erases people with IOPaint (LaMa) using a Vision person mask plus body boxes, then re-checks and throws the result
  away if anyone is still visible. Erases the owner too. Works on one figure over water, sky or sand. A big figure on foliage smears and crowds
  leave tiny people behind, so look at every before/after pair, then `roll review yes`.
- **`"bpm"` in a reel spec** puts every cut on the beat, placed on the 30fps grid so cuts don't drift. Pick the song in Edits at that tempo.
- **Action-cam sources.** A source named `osmo*` is read as DJI footage: dates from the file name, clips converted at 1920 tall so a 9:16 crop of 4K stays sharp.
- **`roll adopt <lane> <video> <name>`** brings a finished video (a YouTube Short) into a ready folder. First run shows 12 frames, `--looked` after checking.

## Gotchas

1. **Google Photos has no library API any more.** Read scopes went on 31 March 2025, calls return 403. Album download is the road.
2. **Headless Chrome ignores `-apple-system`** and silently renders Times. Load `/System/Library/Fonts/SFNS.ttf` by `@font-face`.
3. **iPhone HDR looks grey through ffmpeg.** Convert with `avconvert --preset Preset1920x1080` first. Sheet thumbnails of clips look washed out for this reason, the render won't.
4. **Never rerun a size-only backup blindly.** Once a phone is cleared it can reuse a name. `pull.py` saves the new one as `NAME~2` and keeps deleted files in the manifest.
5. **The audio track hides a clip that ran out.** The file length looks right while the last frames are missing. `make` refuses to read past the end.
6. **Live Photos share a stem with their MOV.** Count them as videos and the library doubles.
7. **Vision can't tell who someone is.** People shots need eyes. Don't replace that gate with a guess.
8. exFAT and FAT32 drives leave `._` files next to real ones. Skip them or the scan chokes.

## The ladder

- Good shot, wrong shape: find a Live Photo or clip of the same moment (`--kind live`, `--kind video`, same hour).
- Sequence needs real motion design: hand off to hyperframes. Talking clip that needs captions: embedded-captions.
- Not enough material for an idea: write a shot list for the user's next outing. Don't generate fake holiday photos.

## Done looks like

- `roll make` prints `ok` for every post and you have looked at `check.jpg`.
- No text on a face, the people rule respected if the owner has one, every claim true, no em dashes.
- `roll status` shows each lane at or above its weekly number.
- The user was told what to post first, and nothing was published.
