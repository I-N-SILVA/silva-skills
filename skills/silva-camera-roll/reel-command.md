---
description: One front door for @bhu_joy_ trial reels. "/reel" = what's next, "/reel make <idea or number>" = new reels, "/reel post <name|next> [n]" = finish in Edits and share as a TRIAL reel, "/reel numbers" = read results and learn. Use when Ian says "make a reel", "post the next one", "post 3 today", "how are the reels doing".
---

# /reel

Ian wants this to be effortless: he says what, Claude does the rest. Keep replies to a few lines.
Background: `~/Projects/active/silva-skills/skills/silva-camera-roll/SKILL.md` (Edits steps, step 7) and
`~/Documents/MIND/05-Content/iPhone-Camera/PLAYBOOK.md` + `STATUS.md`. Work from `~/Documents/MIND/05-Content/iPhone-Camera`.

Read `$ARGUMENTS` and do ONE of these:

## (nothing) · what's next
`roll status`, then one short list: reels ready in `READY-TO-POST/1-bhu-journey-PT/reels` not yet posted, how many went out today (target 5 a day, Ian 17 Dec 2026),
and any posted 72h+ ago with no numbers. Suggest the next one to post.

## make <idea | number>
Follow "The content run" steps 5 to 7 of the skill (find, look at every sheet, spec in `specs/<date>-*.json`, make, look at check.jpg, ship).
Default 5 reels (one day of posting), PT lane. Mix: 3 in formats `roll learn` puts above 1.5x, 2 new tests. Never reuse an overused shot.
First check `ls -t specs | head` and the texts already used: another session may have made today's batch, and the same joke twice is a wasted slot.
SanDisk unplugged: `roll find --offline`, then the least used clips. Every label must match what is on screen ("águia demais" needs the eagle).
Tied to a date? Add `"window": ["2026-12-27", "2026-12-31"]` to the spec, and `roll next` puts it first in time and holds it back after.

## post <name | next> [n]
**Standing approval (Ian, 15 Dec 2026):** asking `/reel post` IS the OK to publish those reels to @bhu_joy_ as TRIAL reels. No extra confirm.
Hard limits that the approval does NOT cover: trial only (never to followers or the main grid), only @bhu_joy_, only reels already shipped to READY-TO-POST.

**0. Ask the tool first: `roll next`.** It says GO or WAIT (Mac locked, 20 min gap, 5 a day) and which reel: dated ones inside their window, then formats that beat the median, then the newest. `next` means its first line. Skip anything named PEDIR-OK until Ian says yes.
Then, for each reel (n defaults to 1), in Edits (`com.burbn.basel.mac`) with the background `app_*` tools:
1. **Access.** `request_access` for Edits once, at the start, while Ian is there. It expires, and an unanswered card can't be retried until Ian replies. Mac locked: stop, tell Ian, wait. Never work around the lock.
2. **Stage.** Copy the mp4s into the folder the import dialog opens (`~/Movies/camera-roll-edits/batch18`, it remembers the last one). File > Import Media, then press Import with nothing selected: it brings in the whole folder (files can't be picked in the background). Double-click the folder in Media. The text is already burned in, so Edits only adds the song.
3. **Timeline.** Done with the last one: Edit > Select All, Edit > Delete (menu bar). Click the thumbnail, then its "Add to timeline" button (find it by title). Dragging is unreliable.
4. **Song.** Click the ruler at 0 first, or the song lands at the end. Audio panel, "For you" before searching: songs in Portuguese suit this audience. Click the song, then "Add to timeline". Don't click its progress bar. Prefer a song from the list over searching: if the search field doesn't hold focus, the letters fire editor shortcuts and trim the clip. After any typing, compare the clip length with before, and Edit > Undo if it moved. In late December "Trending" is all Christmas songs.
5. **Export**, about 15 to 30 sec, then Share to Instagram. It opens a NEW window with a new id: list windows again.
6. **Before Share, look at a screenshot.** All three or don't share: "Sharing as bhu_joy_", the caption from `roll next` plus 3 hashtags, **Trial reel ON** (Audience goes grey when it is).
7. Share ONCE, wait for "Shared successfully" (about 30 sec). Unsure if it went out? Check the public profile before sharing again.
8. `roll posted bhu-journey <name> --song "<title> (<artist>)"` right away: the 20 min gap is counted from it. Add the STATUS.md line with the Brazil time (Bangkok minus 10h).
Fill in the next share window during the gap, share when `roll next` says GO.
The `edits` MCP is optional and often down. Don't wait for it.
Timing: best is Brazil evening, 18:00 to 22:00 BRT = 04:00 to 08:00 Bangkok. Outside that, say so in one line and post anyway unless Ian said to wait.

## numbers
For reels posted 72h+ ago: newest Muse JSON in `~/Downloads` if there is one, else ask Ian for an Insights screenshot.
`roll result` for each, then `roll learn`, then one line: what to make more of, and the ONE thing to change next round.

## trends · weekly research + repurpose (Mission Control `reel-trends`, Mondays 10:00, or by hand)
Ian's standing ask (17 Dec 2026): every week find what travel reels and songs are breaking out, and repurpose our footage for them. People in shots are fine. Aesthetics and virality first. Never posts.
1. vidIQ, 4 calls max (about 20 credits, Ian approved weekly): `vidiq_instagram_tiktok_outlier_search` three times (PT-BR travel `format` with descriptionLanguage pt, global aesthetic travel montage `format`, PT-BR travel `hook`; outlierScoreMin 5, last 7 days) and `vidiq_tiktok_trending_sound_search` "travel videos". Skip any reel already in the PLAYBOOK formats table.
2. Write `TRENDS-<date>.md` here: each new format (post link, views, x median, the hook line, template, song), the songs with BPM if known, and which of our formats it maps to. Add proven ones to the PLAYBOOK formats table with the post id.
3. Repurpose: 4 reels in `specs/<date>-trends.json`, one per strongest format, our own words (never copy a hook word for word), every claim true. Pull shots with `roll find`; if the SanDisk is unplugged, use what is cached in `work/sdr` and `work/ph`. Put the song idea and BPM in `note`, `bpm` when cutting to a song.
4. `roll make`, look at `work/check.jpg` (text clear of faces, look applied, no repeated shot back to back), fix, `roll ship`.
5. End with 5 lines max: formats found, reels shipped, songs to add in Edits.
