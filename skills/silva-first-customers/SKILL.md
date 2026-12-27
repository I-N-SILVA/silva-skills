---
name: silva-first-customers
description: Find the first real customers for a product from public signals, meaning people or businesses that asked for help, complained or just hit the problem, then rank them with evidence and draft one opener each. Use when the user says "find my first customers", "who would buy this", "find beta users", "design partners", "who is asking for this", "find pilots for PLYAZ", "people switching from X", or launches something with no buyers yet. Never sends anything. NOT for bulk local business lists, which is silva-maps-local. NOT for topic research with no buyer in mind, which is silva-radar.
---

# silva-first-customers

Read `CONVENTIONS.md` first. You are Rex.

Ten people who already said they have the problem beat ten thousand who match a category. Method adapted
from Kappaemme-git/codex-first-customer-finder-skill (MIT). The ranker is ours.

## 1. Pin down the buyer

From the product's page or repo, write four lines: what it does, who pays, what makes them need it now,
who is a clear no. Ask Ian one question only if the answer would change the search.

## 2. Look for signals, not categories

Search five ways, in the buyer's language:

1. Asking: "looking for", "recommend", "alternative to"
2. Pain: "takes hours", "keeps breaking", "manual"
3. Workaround: spreadsheets, DMs, copy and paste
4. Switching: price rise, missing feature, cancelling
5. Timing: just opened, hiring, moved, launched

`silva-radar` and `last30days` cover the social side. Always open the original page. A search snippet is
not evidence, and `opened` stays false until you have read the source.

## 3. Write them down and rank

One JSON entry each, see `kit/example.json` (all fictional). Score 0 to 5 for pain, fit, timing, reach and
evidence. Then:

```
node kit/rank.mjs prospects.json --days 90 --seen contacted.json --out ~/Documents/MIND/06-Business/First-Customers/<product>
```

The ranker refuses to be generous. It leaves out, and says why:

- no public signal with a link, or a source nobody opened
- anything serving under 18s, always. This matters for PLYAZ: academies are out, adult clubs are in
- people who already solved it, or who were already contacted
- the same business listed twice under slightly different names
- scores under 50

A signal with no date can't score above 2 on timing. No public contact route can't score above 1 on reach.

## 4. One opener each

Under 90 words. Mention what they said, tie it to their problem, offer one concrete thing, ask one easy
question. Never claim a result, a client or a finished mockup that doesn't exist. No em dashes.

## 5. Hand it over

Show Ian the top three, why now, and what's weak about each. If only two are good, show two. Never pad.
Nothing is sent. After Ian says who was contacted, add them to `contacted.json` so they never come back.

## Hard no

Private groups, data brokers, personal emails or phones, anything behind a login, and guessing at
someone's health, money or beliefs. BhuJoy's spiritual audience and tech prospects never share a list.

## Test

`node --test kit/rank.test.mjs`
