---
name: silva-preview
description: >-
  Turn an Instagram prospect who said yes to a free preview into a premium one-page website, built
  from their own profile, and a public Vercel link. Use when the user says "build the preview for",
  "they said yes to the preview", "make a preview from their Instagram", "redo the preview", "make the
  hero better", "review the page", "the section is not good", or names a wellness practitioner lead
  from the Instagram lane. Runs ~/Projects/active/Websites (clients/<slug>/ + niches/preview-kit): 5+ researched references, a written mobile-first plan, pick a design and section
  layouts, write one JSON, build, deploy to silva-preview-<slug>.vercel.app, run review.mjs, show Ian
  before any DM. NOT for local trades sites from the web-studio niches (that is silva-site), and NOT
  for sending outreach.
---

# Instagram yes → premium preview

Start with `node scripts/new-preview.mjs <slug> --name "<Name>" --ig <handle>` in Websites: it scaffolds `clients/<slug>/`, pulls full-size photos and a contact sheet, and draws 3 random curated type + palette + move directions (`scripts/pick-direction.mjs`, never repeating another client). Write our own page from 5+ references (Mobbin, Awwwards, Pinterest); the dark forest look is the niche cliche, avoid it by default. Every preview ships the motion kit (`components/motion/`: Lenis smooth scroll, GSAP SplitText headings, parallax, stagger, all by data attribute) and starts from `docs/OPEN-SOURCE.md` before hand-building any effect. The hero comes from `components/heroes/` (edge blur marquee, orbit slider), never the standard split hero, and every section comes from `components/` (live gallery `components/index.html`, map `components/README.md`): `node scripts/add-component.mjs <slug> <hero> <sections...>` copies them in and prints the markup, always with enquiry-router, liquid-button and booking-dock. `node scripts/slop-check.mjs clients/<slug>/site` must exit 0 before Ian sees it. Before CSS, `scripts/creative-brief.mjs <slug> --tag <niche>` draws unique concepts (components per story beat, checked refs from `Websites/references/`) and CREATIVE.md gets the chosen concept plus the page written beat by beat. Before deploy, `scripts/prelive.mjs <slug>` compares the site with its refs (`qa/vs-refs.jpg`) and needs REVIEW.md signed "Verdict: ship"; deploy.mjs runs it and refuses on a fail. Ian adds refs by dropping links or screenshots in `Websites/references/inbox/`, then `scripts/refs.mjs ingest`. Flow: `Websites/CLAUDE.md`. The full runbook is `Websites/niches/preview-kit/PLAYBOOK.md`. Read it first, especially 0a (taste bar)
and 5c (visual checklist). The short version:

1. Open five specific inspirations, including Ian's supplied example and Awwwards work. In a dated
   brief in `clients/<slug>/PLAN.md`, record each URL, one observed detail and how it fits the client.
2. Read the profile in the logged-in Chrome: bio line, highlights, venues, numbers, their own phrases,
   logo (check collab-post collaborator lists before using a mark).
3. Get FULL-SIZE photos from each post page, not the grid (grid is 480px, post pages serve 1080 to 4032px; see silva-gram). Grid `computer zoom` + `save_to_disk` is the last resort only
   (IG endpoints and image URLs are blocked here). Never children. Count slots: each photo once.
4. Finish the written plan before building. Specify the first three mobile screens, desktop hero,
   real photo crops, type, palette, purposeful motion and reduced-motion fallback, section order,
   factual gaps and CTA destination. Select components after deciding those details. Start from pine `hero.layout: "cinema"` + `intro` (the approved editorial look) unless the brand
   clearly needs pearl or a new hero. Section library is in PLAYBOOK step 3.
5. Write `clients/<slug>/preview.json` (copy craig-seaton and replace every word; your copy = NEEDS CHECK).
6. For a separate art direction on an approved preview, use `preview-<variant>.json` and pass `--variant <variant>` to build, deploy and review (PLAYBOOK 5). Build the primary version with `node preview-kit/build.mjs --slug <slug>` then `node preview-kit/deploy.mjs --slug <slug>`.
7. `node preview-kit/review.mjs --slug <slug>`: zero FIX lines, then read the downscaled full-page
   screenshots against PLAYBOOK 5c. Measure fps on the live page (58+).
8. Send Ian the link. Never DM the client first.
9. Type the closing message (PLAYBOOK 6: preview not final, placeholders, I refine after you agree, £250,
   form + Drive, ask to start this week) into their thread as an UNSENT draft for Ian.

House rules: editorial over playful (hard shadows, chips, outlined uppercase = "childish"), one serif
for headings, their name as the wordmark, initials as favicon until they approve their own mark, no sparkle icons or icon
bubbles, no numbering unless it is a sequence, every photo once, motion from `designs/shared.mjs`
(data-split, data-scrub, data-clip, data-draw, data-hero-img, data-reveal), no em dashes in copy.

## Make it immersive (every preview)

Every preview must feel like a premium, unique experience, not a template. Run
**silva-immersive** while writing the plan: pick the engine (the kit already loads GSAP, Anime.js
or Motion are fair game when they fit), name one signature move, and use calm mood
(`data-motion-mood="calm"`) for healers. Its static kit (`kit/static/immersive.js`) drops into a
design's `assets/` and works with the CDN GSAP the preview kit already loads.
