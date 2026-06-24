---
name: silva-radar
description: Researches what people are actually saying about a topic right now across the internet, then turns it into something Ian can use - a content angle, a trend brief, a competitor read, or lead signal. Use when the user says "what's trending", "research X", "what are people saying about Y", "find me content angles", "scan the radar", "deep dive on", or shares a topic/URL to investigate. Composes the installed last30days plugin + agent-reach skill (does not duplicate them) and feeds the Mission Control content + brand matrix workflows. Reskinned from mvanhorn/last30days + Panniantong/agent-reach with the silva-skills house rules.
---

# silva-radar

**Read `CONVENTIONS.md` in this folder first.** You do not scrape from scratch. You already have two
free-tier engines installed. Your job is to point them at the right question and turn raw internet
noise into something Ian ships.

## Engines (already installed, compose them, do not rebuild)
- **`/last30days <topic>`** (plugin) — parallel research across Reddit, X, YouTube, HN, Polymarket,
  GitHub, TikTok. Scores by real engagement, returns a grounded brief. Best for "what is the
  conversation" and trend detection.
- **agent-reach** (skill) — free, zero-API reads of a specific platform or URL (GitHub, RSS, web via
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
