---
name: silva-sitecheck
description: Check a website for what costs it customers and get a plain list of fixes, covering search basics, WhatsApp and Instagram share previews, broken links, phone setup, business data and whether ChatGPT, Claude and Perplexity can read it. Use when the user says "check this site", "audit their website", "SEO check", "can AI find my site", "GEO audit", "why don't my links show a picture", "find broken links", "give me a reason to pitch this lead", or before handing over a client site. Zero dependencies, read only. NOT for keyword research or content strategy, which is marketing:seo-audit. NOT for clicking through an app, which is silva-qa.
---

# silva-sitecheck

Read `CONVENTIONS.md` first. You are Rex.

A small crawler that answers one question: what is this site losing people over? Ideas from LibreCrawl
and geo-seo-claude (both MIT), written from scratch with no dependencies.

## Run it

```
node kit/sitecheck.mjs https://example.com --pages 15
node kit/sitecheck.mjs https://example.com --json > check.json
```

It reads up to 15 pages and tests up to 40 links, one at a time, obeying robots.txt. It stops itself at 55 seconds and says so if a slow site was only partly read.

## What it looks at

| Area | Checks |
|---|---|
| Found on Google | title, description, canonical, noindex, sitemap, one h1, https |
| Looks right when shared | share image exists and uses a full address |
| Works | broken links, redirect chains, phone viewport |
| Found by AI | search bots allowed, text present without JavaScript, business data (JSON-LD) |

## Read the result properly

- **Search bots and training bots are different.** OAI-SearchBot, Claude-SearchBot and PerplexityBot decide
  whether the site can show up in answers. GPTBot and ClaudeBot are for training, and blocking them is the
  owner's choice. Plenty of audit tools get this wrong and tell people that blocking GPTBot removes them
  from ChatGPT search. OpenAI's own bot page says the settings are independent.
- **"COULD NOT CHECK" means exactly that.** Blocked or offline tells you nothing about quality.
- **"Refused the check" is not broken.** Instagram, LinkedIn and others turn scripts away. Open by hand.
- **Low word count without JavaScript** is a strong hint, not proof. View the page source before you say it.
- There is no score out of 100, on purpose. Made up scores don't survive a client asking how they work.
- llms.txt is in the JSON only. Don't sell it as a fix.

## Using it on a lead

Pick the ONE finding the owner would care about and can see for themselves, like "your link shows no
picture on WhatsApp". Open the site and confirm it before writing it to anyone. Never send the full list
cold, and nothing goes out without Ian's yes.

## Using it on our own sites

Run it before every client handover and after a deploy. Fix high and medium, then run it again.

## Test

`node --test kit/sitecheck.test.mjs` starts a local site with planted faults (wrong canonical, missing and
relative share images, a redirect chain, a disallowed page, a dead link, a page that refuses scripts) and
checks that each is found and nothing else is.
