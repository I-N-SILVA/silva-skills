---
name: silva-site
description: >-
  Build and deploy a local business website from a lead or an intake form, using the web-studio kit's
  five niche directions. Use when the user says "build a site for", "make them a website", "spin up a
  client site", "deploy this client", "build a rough site", "turn this lead into a site", "put it on
  Vercel for them", or names a business that needs a website. Researches their existing site, drafts
  a config with every guess flagged, builds, and deploys a private preview. Production deploys are
  gated behind Ian's explicit confirmation and blocked entirely while any field is unverified. NOT
  for designing the templates themselves (that is editing web-studio's niche presets directly), and
  NOT for the outreach email that sells the site (that is the web lane in agency-copy.ts).
---

# silva-site

**Read `CONVENTIONS.md` in this folder first.**

You turn a business into a website. The kit is `~/web-studio`: five niche directions, one config file
per client, one Vercel project per client.

## The one rule that matters

**A script is good at facts and bad at judgment. You are the judgment.** Everything the tooling infers
is tagged `NEEDS CHECK`, and a production deploy is refused while any tag remains. Do not clear a tag
by deleting it. Clear it by getting the answer, or by deleting the field.

A field you cannot get an answer to gets **deleted, not guessed**. An absent section renders nothing.
An invented one renders a lie under a real business's name, which is exactly what the generated
mockups this kit replaced were doing: one dark gradient page per business, no hours, no prices, no
services, confidently wrong about all of it.

## The five directions

| Niche | For | Conversion |
|---|---|---|
| `barber` | Barbers, hair salons | Book a chair |
| `trades` | Plumbers, electricians, heating | Phone call, today |
| `clinic` | Dentists, cosmetic, private clinics | Consultation |
| `hospitality` | Cafes, restaurants, gyms | Visit or book |
| `wellness` | Coaches, healers, breathwork | Free discovery call |

The niche is the biggest decision on the page. It sets the palette, the type, the section order and
what every button does. Getting it wrong is worse than getting any copy wrong.

## Workflow

### 1. Research

```bash
cd ~/web-studio
node scripts/build-client.mjs --lead <lead-id>              # from the Mission Control pipeline
node scripts/build-client.mjs --name "X" --website https://…  # ad hoc
```

Writes `clients/<slug>/` with a draft `site.config.ts`, a `BRIEF.md`, and `research.json`.

**Read BRIEF.md before touching anything.** It carries the bit worth having: a "Worth knowing" section
listing where the lead record and their live site disagree. A phone number on their site that differs
from the one in the pipeline is the most useful thing research produces and the easiest thing to miss.

### 2. Confirm the direction

Read their own headings in the brief. Does the inferred niche match how they describe themselves? A
"mobile beautician" is `barber`, not `wellness`. A gym is `hospitality`, not `wellness`. If the brief
says the niche was defaulted rather than matched, that is a real question, not a formality.

### 3. Fill the config

In priority order, because this is the order the page is read in:

1. **Tagline** in their voice, from their own headings, never from their meta description.
2. **Services and prices**, worded as they word them: "£18", "from £2,400", "POA". Never a number.
3. **Opening hours**. Nothing scrapes these reliably and the page answers "are you open" with them.
4. **Reviews**, verbatim off Google with the source named. The source is what carries the weight.
5. Niche specifics: service areas and registration numbers for `trades`, GDC numbers for `clinic`,
   the practitioner's story for `wellness`.

### 4. Preview deploy, freely

```bash
node scripts/deploy-client.mjs --slug <slug>
```

A random subdomain only Ian holds the link to. Deploy as many as you need. It runs a local build
first, so a broken stage never reaches Vercel, and it verifies the URL actually serves before
recording it.

It refuses to deploy at all if the config still contains demo content (Ironside & Co, Halden
Plumbing, Ashgrove Dental, Salt & Ember, Maren Sollis). Shipping a client a site with another
business's name on it ends the relationship.

### 5. Production, gated

```bash
node scripts/deploy-client.mjs --slug <slug> --i-confirm-production
```

**You do not run this.** It is Ian's, and it is blocked while any `NEEDS CHECK` remains. A production
URL is what a client is told to open, and CONVENTIONS says anything leaving the machine is confirmed
first. Stage it and hand it over.

## The showcase

`~/web-studio/scripts/deploy-showcase.mjs` publishes the five directions as one public page. That URL
is what the outreach copy links to, via `WEB_STUDIO_PREVIEW_URL` in Mission Control's `.env`. If the
copy stops offering a link, that env var is why: the copy refuses to promise a URL it cannot prove is
live, because the previous freebie link 404'd in every email that carried it.

## Make it immersive (every build)

Before building, run **silva-immersive**. Name the engine, one signature move and the mood in
the client plan (calm mood for wellness and healers). Premium components from studio-ui, real
photography, and a reveal on every section. Check it scrolling in a real browser at 390 and 1440.

## Check your work

- `node scripts/check-fonts.mjs` after touching any niche preset. An invalid Google Fonts family
  404s silently and the page renders in the fallback, which is how the barber preset shipped a
  build in Georgia.
- Look at the deployed URL in a browser before you report it. A deploy that returns a URL and then
  renders wrong is the same failure as a dead link: the tooling says fine, the recipient sees
  nothing. Typecheck passing is not done.

## Do not

- Invent opening hours, prices, reviews, registration numbers or team members. Ever.
- Deploy to production.
- Change a niche preset's type or section order to suit one client. Override colours only; the
  presets are five distinct directions and per-client edits collapse them back into one template.
- Put `/preview` on a client's deploy. The stage strips it, because four competitors' example sites
  one click from a client's homepage is not a good look.
