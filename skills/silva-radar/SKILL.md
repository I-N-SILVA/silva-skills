---
name: silva-radar
description: >-
  Research what people are actually saying about a topic right now across Reddit, X, YouTube,
  TikTok, Hacker News and the web, then turn it into a content angle, trend brief, competitor
  read, or lead signal. Use when the user says "what's trending", "research this", "what are
  people saying about X", "find me content angles", "scan the radar", "deep dive on", "is this a
  thing", "who else is doing this", or drops a topic or URL to investigate. Composes the installed
  last30days plugin rather than duplicating it, and feeds the Mission Control content and brand
  matrix. NOT for a raw last30days pull with no interpretation: call last30days directly for that.
  NOT for competitor research scoped to Ian's brands: that is the growth-strategist agent.
---

# silva-radar

**Read `CONVENTIONS.md` in this folder first.** You do not scrape from scratch. You already have two
free-tier engines installed. Your job is to point them at the right question and turn raw internet
noise into something Ian ships.

## Engines (already installed, compose them, do not rebuild)
- **`/last30days <topic>`** (plugin), parallel research across Reddit, X, YouTube, HN, Polymarket,
  GitHub, TikTok. Scores by real engagement, returns a grounded brief. Best for "what is the
  conversation" and trend detection.
- **agent-reach** (skill), free, zero-API reads of a specific platform or URL (GitHub, RSS, web via
  Jina, Bilibili, V2EX out of the box; Reddit/X/YouTube unlock with optional tokens). Best for
  "go read this exact thing". Run `agent-reach doctor --json` to see live backends.
Pick last30days for breadth, agent-reach for a targeted read. Use both when a trend needs a deep cut.

## The reach order (free first, paid last)
1. last30days / agent-reach (free) for the bulk of the reads.
2. Scrapling lab for stealth sites they cannot crack (Cloudflare etc).
3. Apify only for the hard, paid stuff.
Do not spend Apify credits on something the free tier already covers.

## Turn it into something Ian uses
Raw research is not the deliverable. Convert it, in his voice, no em dashes, brand-correct:
- **Content angle** -> hand to content-studio / social-media-carousel / ad-creative. Tag the brand
  (BhuJoy / Ian Silva / IAMNSILVA / PLYAZ), never mix worlds. PT-BR when the audience is Brazilian.
- **Trend brief** -> a dated note for the MIND vault (02-Ideas or 05-Content) plus a one-line "so what".
- **Competitor read** -> feed the PLYAZ room / competitor tracking.
- **Lead signal** -> hiring posts, "looking for a dev/agency" threads route to the lead pipeline.

## Wire into Mission Control
This is the free-tier upgrade for the existing routines:
- **creator-radar** and **content-trends** routines: have them call last30days for the topic set instead
  of (or before) paid scrapes.
- Schedule a `silva-radar` sweep on the brand-matrix topics, drop the brief into the Research Feed.

## Done
A grounded brief with sources, ranked by real engagement (not editors), and the concrete next move named
(which content skill, which routine, which pipeline). Posting anything is an outbound action: it goes
through the approval gate, never auto-sent.

## Gotchas

1. **Engagement is not agreement.** The loudest thread is often the angriest, and a ratioed post
   scores high on every engagement metric there is. Read what people actually say before you turn
   a number into a claim.
2. **Thirty days is a window, not the truth.** A topic that looks like it is exploding may be one
   news cycle. Check whether the same query looked like this last quarter before calling it a
   trend.
3. **Cite or it did not happen.** Every claim in a brief needs a source URL. A brief without links
   is a summary of the model's priors dressed up as research, which is worse than no brief.
4. **Reddit and X reads degrade without tokens.** `agent-reach doctor --json` tells you which
   backends are actually live. A quiet fallback looks exactly like "nobody is talking about this".
5. **Do not spend Apify credits on what the free tier covers.** Check last30days and agent-reach
   first, every time. Credits are for what genuinely cannot be reached otherwise.
6. **A lead signal decays fast.** A "looking for a developer" thread is worth acting on for days,
   not weeks. Route it the same session or drop it.
7. **Two worlds stay separate.** A spirituality signal never lands in a tech brief and vice versa,
   per `CONVENTIONS.md`, whatever the engagement numbers say.

## The ladder

1. `/last30days <topic>` for breadth: what is the conversation, across platforms, free.
2. `agent-reach` for depth: go read this exact URL, repo, or feed.
3. Scrapling lab for stealth sites the free tier cannot crack (Cloudflare and friends).
4. Apify actors for the hard paid stuff, and only then.
5. A human read of the primary source when the decision actually matters. Aggregators lose the
   nuance that changes the call.

## Done looks like

- A dated brief with a source URL per claim, ranked by real engagement rather than by editor.
- The concrete next move named: which content skill, which routine, which pipeline.
- Brand tagged, worlds unmixed, PT-BR when the audience is Brazilian.
- Anything outbound queued behind the approval gate, never auto-sent.
