---
name: silva-preview
description: >-
  Turn an Instagram prospect who said yes to a free preview into a premium one-page website, built
  from their own profile, with Florita-grade motion, and a public Vercel link. Use when the user says
  "build the preview for", "they said yes to the preview", "make a preview from their Instagram",
  "redo the preview", "make the hero better", or names a wellness practitioner lead from the
  Instagram lane. Runs web-studio/preview-kit: pick a design (pine, pearl, stage), write one JSON,
  build, deploy to silva-preview-<slug>.vercel.app, show Ian before any DM. NOT for local trades
  sites from the web-studio niches (that is silva-site), and NOT for sending outreach.
---

# Instagram yes → premium preview

The full runbook is `~/web-studio/preview-kit/PLAYBOOK.md`. Read it first. The short version:

1. Read the profile in the logged-in Chrome: bio line, highlights, venues, numbers, their own phrases.
2. Capture 5 or 6 photos with `computer zoom` + `save_to_disk` (the IG endpoint and image URLs are
   blocked here). Never photos of children.
3. Pick a design folder in `preview-kit/designs/` (pine = energetic, pearl = gentle, stage = dark stage).
4. Write `clients/<slug>/preview.json` (copy craig-seaton or denver and replace every word).
5. `node preview-kit/build.mjs --slug <slug>` then check 1440px and 390px screenshots.
6. Mobile + fps check on the live site (PLAYBOOK 5b): 390px iframe walk-through, 58+ fps idle and scrolling.
7. `node preview-kit/deploy.mjs --slug <slug>` gives a public link. Send it to Ian. Never DM the client first.
8. Type the closing message (PLAYBOOK 6: preview not final, placeholders, I refine after you agree, £350, form + Drive, ask to start this week) into their thread as an UNSENT draft for Ian.

House rules: their name as the wordmark, initials as favicon, no sparkle icons or icon bubbles, one
memorable hero idea, motion from `designs/shared.mjs` (data-fit, data-split, data-scrub, data-clip,
data-parallax, data-hero-img, data-reveal), no em dashes in copy.
