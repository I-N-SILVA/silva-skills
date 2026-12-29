---
name: silva-scrape
description: The one front door for Ian's scraping, free and on this Mac, replacing Apify. Routes to Google Maps leads, the town by town sweep, contact details from one website, and the Scrapling lab, and has a health check that says what is broken. Use when the user says "scrape this", "get me leads", "run the next towns", "find the email on this site", "is the scraper working", "which scraper do we use", "check the scrapers", or "without Apify". NOT for one town's Maps options in detail (silva-maps-local), scoring a website (silva-sitecheck), or finding people asking for help in public (silva-first-customers).
---

# silva-scrape

Read `CONVENTIONS.md` first. You are Rex.

```
node kit/scrape.mjs check            # start here. --live also does one real Maps search
node kit/scrape.mjs maps --where "Whitstable, Kent, England" --what "barbers; cafes" --emails
node kit/scrape.mjs town --limit 5   # next England towns. --market us for America
node kit/scrape.mjs site shop.co.uk
node kit/scrape.mjs lab              # lists the Scrapling lab scrapers
```

## Which one

| You want | Use |
|---|---|
| businesses in one place | `maps` |
| the long lead list to grow | `town` (Mission Control also does this at 01:00 every night) |
| the email or phone for one business | `site` |
| football squads, Pinterest, trend pages | `lab` |
| data with a free public API (Hacker News, GitHub, weather) | plain fetch in Mission Control, no scraper |

## Where things live

`~/Projects/active/scraping/README.md` is the map. Leads always land in `~/ai-agency/leads`, whose README says what each file is.

## Rules

- Free only. The old Apify way still exists as `sweep.mjs --engine apify`, about $0.50 a town. Ask Ian first.
- One Maps job at a time. It is his own connection. If it returns 0, stop for a few hours.
- When a site says no (403, 429), stop. No workarounds.
- A lead is not permission to message anyone. Outreach goes through the approval gate.
- Run `node --test kit/scrape.test.mjs` after changing the kit.
