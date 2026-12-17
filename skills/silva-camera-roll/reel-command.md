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
Default 5 reels (one day of posting), PT lane, formats from the PLAYBOOK table, preferring ones with no numbers yet. Never reuse an overused shot.

## post <name | next> [n]
**Standing approval (Ian, 15 Dec 2026):** asking `/reel post` IS the OK to publish those reels to @bhu_joy_ as TRIAL reels. No extra confirm.
Hard limits that the approval does NOT cover: trial only (never to followers or the main grid), only @bhu_joy_, only reels already shipped to READY-TO-POST.
For each reel (n defaults to 1, `next` = lowest number not posted):
1. Instagram Edits open, `edits` MCP connected. If macOS app access has expired, stop and tell Ian in one line: only he can re-approve it.
2. Skill step 7: new project, copy `work/sdr` clips to `~/Movies/camera-roll-edits/<name>/`, addMedia, trim, the reel's text (SF Pro Display bold, outline, size 19 to 20, y 0.17),
   a trending song that fits the mood (`listMusicTracks tab=trending`), frameSheet, look at it, saveProject.
   Or, if the rendered mp4 already has the text, import it and only add the song.
3. Post by computer use: Export, Share to Instagram, check "Sharing as" says bhu_joy_, caption from `CAPTIONS.md`, **Trial reel ON**, Share once, wait for "Shared successfully".
4. `roll posted bhu-journey <name>`, add a line to STATUS.md with the song and the time in Brazil.
Timing: best is Brazil evening, 18:00 to 22:00 BRT = 04:00 to 08:00 Bangkok. If it's outside that, say so in one line and post anyway unless Ian said to wait.
Space posts at least 20 minutes apart. 5 a day = the 18:00 to 22:00 BRT window at 45 min gaps when the session is up then, else spread across the day. Skip anything named PEDIR-OK until Ian says yes.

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
