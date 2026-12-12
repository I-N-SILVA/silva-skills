---
name: silva-li-warmup
description: LinkedIn warm-up before Ian posts. Use when he says "warm up LinkedIn", "comment before I post", "li warmup" or presses Warm up LinkedIn in Post Queue. Finds fresh posts from target accounts, drafts real comments, waits for his approval, then posts them spaced out. Never comments without approval.
---

# /li-warmup

Run this 15 to 30 minutes BEFORE Ian publishes a LinkedIn post. Commenting on bigger accounts first
puts Ian in front of their audience and tells LinkedIn he is active, so his own post starts warmer.

Targets and limits: `~/mission-control/config/li-warmup.json` (perRun, maxPostAgeHours, gapMinutes, targets).

## Steps

1. **Read config.** Load li-warmup.json. If Ian named a post he is about to publish, read it from Post Queue
   so comments can sit near the same topic (never mention or link his post in the comments).
2. **Browser.** Claude in Chrome, the browser that holds Ian's LinkedIn login. If LinkedIn shows a login
   page, STOP and tell Ian. Never type a password.
3. **Find fresh posts.** For each target, open `linkedin.com/in/<handle>/recent-activity/all/` and read
   the newest ORIGINAL post (skip reposts, comments, likes). Keep it only if it is younger than
   maxPostAgeHours and Ian has not already commented on it. Stop at perRun posts. Note the post URL.
4. **Draft one comment per post.** Rules:
   - 2 to 4 sentences. Add something: a specific example from Ian's real work (Mission Control, the
     128-DM receipt, John Lewis £487.6k, PLYAZ, released at 16), a counterpoint, or a sharp question.
   - React to a specific line in THEIR post. No "Great post", "Love this", "So true", "Agree".
   - No links, no pitching, no "check out my post", no hashtags, no em dashes, no invented numbers.
   - Sound like Ian: confident, casual, direct. Never health, family or loss as a hook.
5. **Show Ian the batch** as a table: account · their line you're reacting to · your comment.
   WAIT for his OK. He can edit, drop or approve all. Nothing posts without it.
6. **Post approved comments** one at a time: open the post URL, click Comment, type, submit, zoom to
   verify it landed under Ian's name. Wait a random gapMinutes between each.
7. **Log** to `MIND/05-Content/LinkedIn-Growth/Warmup-Log.md`: date, account, post URL, comment, posted
   time. After Ian's own post goes live, remind him: reply to every comment in the first 60 to 90 minutes.

## Hard limits
- Max perRun comments per run, max 2 runs a day.
- Approval every run. A past approval never carries over.
- If LinkedIn shows a warning, a captcha or a "you're commenting too fast" message: stop, tell Ian.
