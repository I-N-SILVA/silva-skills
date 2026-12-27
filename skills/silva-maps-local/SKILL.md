---
name: silva-maps-local
description: Scrape Google Maps businesses for free on this machine, with phone, website, rating and optional emails, in the same fields the agency lead pipeline already reads. Use when the user says "scrape Google Maps", "find businesses in this town", "get me leads in X", "who has no website in X", "free Maps scraper", "the Apify budget is gone", or wants one town and niche checked quickly. Runs a pinned open source scraper in a throwaway container with telemetry off. For many towns use ai-agency sweep.mjs --engine local, which calls this and drops anything over 10 km away. NOT for finding people who asked for help in public, which is silva-first-customers.
---

# silva-maps-local

Read `CONVENTIONS.md` first. You are Rex.

One town, a few niches, no bill. It wraps gosom/google-maps-scraper (MIT) inside Docker, then cleans the
rows into the shape `ai-agency/control-panel/lib/leads.js` already scores.

## Run it

```
node kit/maps.mjs --where "Whitstable, Kent, England" --what "barbers; cafes" --depth 5 --emails --out leads.json
```

- `--where` needs town, county and country. "Whitstable" alone can land in another country.
- `--what` is split on `;`.
- `--depth` is how far it scrolls. 5 for a small town, 10 for a full list.
- `--emails` also opens each business website. Slower, and most small shops list none.
- Docker (OrbStack) must be running. The first run downloads about 500 MB.

It prints the count, how many have no website, how many have an email, and the time.

## What it fixes over the raw scraper

- A Google search link in the website field counts as no website. Raw, that hides a High lead.
- Placeholder emails (`example@gmail.com`, image file names) are dropped.
- Permanently closed places and repeats across niches are dropped.
- Not fixed here: Google fills a small town's list with places 20 km away. Filter by distance before calling a lead local.
- Zero results is an error, not an empty town. Never mark a town done on zero.

## Measured, 27 Dec 2026

| Test | Result |
|---|---|
| Whitstable, barbers and cafes, emails on, depth 5 | 33 businesses, 11 with no website, 5 with email, 122s |
| Hunstanton, cafes, depth 10 | 20 found in 96s. 17 of the 24 cafes Apify had from 11 Nov |

So it is good enough to pick who to contact, and a bit thinner than Apify. Say so when you report a count.

## Rules

- One run at a time. This uses Ian's own connection, so heavy use can get it blocked by Google.
- If it stops with 0 businesses, wait a few hours. No retry loop, no proxies without asking Ian.
- Business contact details only. Never collect the reviewers' names or profiles.
- Finding a lead is not permission to message it. Outreach goes through the approval gate.
- The image is pinned by digest. To upgrade, read the release notes, change the digest, run
  `node --test kit/maps.test.mjs`, then one real town.

## Then what

1. Score with `transform()` from `lib/leads.js`: no website or social only is High.
2. Run `silva-sitecheck` on the ones that do have a site, to get a real reason to write.
3. Check `ai-agency/leads` for the same business first, so nobody gets contacted twice.
