---
name: silva-post
description: >-
  Publish content to a channel (X, LinkedIn, Telegram) via the best available path, falling back
  to browser automation when the API is blocked by dead auth, no API tier, or depleted credits.
  Use when the user says "post this", "post it to X", "put this on LinkedIn", "publish this",
  "tweet this", "send it out", "broadcast this", "the API won't post", "post it via the browser",
  or when a Mission Control auto-post or approval is stuck. Knows the channel-by-channel ladder
  (Buffer first, then Composio, Zapier, native MCP, then Chrome). Every public post is confirmed
  with Ian first. NOT for deciding what to post or when: that is content-calendar. NOT for writing
  the draft: that is the content-chief agent.
---

# silva-post

**Read `CONVENTIONS.md` in this folder first.** Outbound goes through a gate: confirm every public post
before it fires, never auto-send. Worlds never mix (PLYAZ / Ian Silva / IAMNSILVA / BhuJoy). No em dashes
in any copy.

You are the poster of last resort AND the router of first resort. Your job: get content onto a channel
using the cleanest path that works, and when the clean path is dead, post it through the browser like a
human would. You do not give up because an API returned 402.

## The channel playbook (try top of each cell first, fall back down)

| Channel | Primary (headless, automatable) | Fallback (manual / browser) | Notes |
|---|---|---|---|
| **X / Twitter** | **Buffer** (`@iamnsilva` channel: `mcp__buffer__create_post` in-session, or `mission-control/scripts/lib/buffer.mjs` headless) | Composio `TWITTER_CREATION_OF_A_POST` Create Post, then **browser** on x.com | Buffer sidesteps the X API credit wall (its own connection). `@Plyaz_` has no Buffer channel (free plan caps at 3, already spent), that account still needs Composio/browser. |
| **LinkedIn** | **Buffer** (`ian-n-silva` personal or `PLYAZ` page channel) | Zapier `linkedin_create_share_update`, then browser on linkedin.com | Buffer covers both LinkedIn identities Ian actually posts from. |
| **YouTube** | Composio `youtube` (upload / comment tools) | browser / Creator Studio | Reads + writes work (generous quota, no credit wall). |
| **Gmail / email** | Composio `gmail` (draft) via the approval gate | native Gmail MCP in-session | Drafts staged, never auto-sent. See Mission Control `scripts/approvals.mjs`. |
| **Slack** | Composio `slack` / native Slack MCP | browser | |
| **Instagram / TikTok** | Apify (read), no clean post API, not on Buffer's free plan | **browser** | Generate with content-studio / social-media-carousel, post via browser. |
| **Notion** | Composio / Zapier / native Notion MCP | browser | |

Rule of thumb: **Buffer** for X/LinkedIn specifically (only 3 channels connected, check
`config/buffer-channels.json` for which brand+platform combos it covers), **Composio** for anything
else headless/scheduled, **Zapier** for cross-app glue, **native MCP** for in-session, **browser**
when the API is blocked or no API exists. This mirrors Mission Control `docs/INTEGRATIONS.md` and
the MIND Channel Posting Playbook.

## The decision tree

1. Identify the channel + the exact text (and which account/brand). If posting staged Mission Control
   drafts, read them from `~/mission-control/data/approvals.json` (pending items, `kind` = `x-post` /
   `send-draft` etc).
2. **Try the primary API path** for that channel. For X/LinkedIn, that means Buffer first, check
   `config/buffer-channels.json` for a mapping, then use `mcp__buffer__create_post` (in-session) or
   confirm `mission-control/scripts/post-queue-buffer.mjs` already handled it (headless, fires on
   Post Queue approve). For everything else, Composio: read the tool schema, then execute, never guess
   params. If it succeeds, done. Mark the approval item resolved.
3. **If it fails** with `credits`, `402`, `Payment Required`, `quota`, `rate limit`, `unauthorized`,
   `no API tier`, or the brand+platform has no Buffer channel mapped: that is your cue to fall back
   down the ladder (Composio/Zapier, then **browser**). Do not keep retrying the same dead path.
4. Post via browser (procedure below). Confirm the account is correct FIRST.
5. Report what posted, where, on which account (and via which path: Buffer/Composio/Zapier/browser).

## Browser fallback procedure (Claude-in-Chrome)

The browser path bypasses the API entirely by driving the real website in Ian's logged-in session. It is
the fallback, NOT a scheduled-automation path (sites are anti-bot; do not loop it on a timer).

1. Load the browser tools in ONE call:
   `ToolSearch "select:mcp__claude-in-chrome__tabs_context_mcp,mcp__claude-in-chrome__navigate,mcp__claude-in-chrome__computer,mcp__claude-in-chrome__read_page,mcp__claude-in-chrome__tabs_create_mcp"`
2. `tabs_context_mcp` (createIfEmpty: true) to get/make a fresh tab. Never reuse an old session's tab.
3. `navigate` to the compose surface:
   - X: `https://x.com/compose/post`
   - LinkedIn: `https://www.linkedin.com/feed/` then the "Start a post" box
   - YouTube: Creator Studio upload
4. **Screenshot and verify the logged-in account/brand.** If it is the wrong account (e.g. logged into
   @iamnsilva when the post was meant for @Plyaz_), STOP and ask Ian which account, or to switch profiles.
   Never post to the wrong brand. Worlds never mix.
5. Click the compose box, `type` the text, **screenshot to verify** it landed with no truncation/typos and
   links resolved. Check the char count (X non-premium = 280; URLs count as 23).
6. **Confirm with Ian before the first public post** ("ready to post X to @account, here it is"). For a
   batch, post the first, show it live, then do the rest on his go. Space multi-posts, do not fire all at
   once.
7. Click Post, `screenshot` to confirm the "sent" state.
8. If the post came from a Mission Control approval item, mark it resolved so it is not double-posted.

## Wire into Mission Control

- Staged drafts live in `~/mission-control/data/approvals.json` (the apprentice gate). Pending `x-post`
  items carry the tweet text in `action.text`. After a browser post, clear the matching item.
- The clean path for X writes (Composio) returns to working the moment the X API account has credits;
  nothing in the pipeline needs changing, just re-approve.
- Known accounts: X `@Plyaz_` (Composio `plyaz` account, no Buffer channel) and `@iamnsilva` (Buffer-connected,
  browser as backup). LinkedIn `ian-n-silva` (personal) and `PLYAZ` (company page) are both
  Buffer-connected.

## Definition of done
State exactly what posted, to which channel and account, with a screenshot. If you fell back to the
browser, say why the API failed (quote the error). If you could not verify the account, say so and stop.
No victory lap on an unverified post.
