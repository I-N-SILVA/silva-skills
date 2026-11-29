---
name: silva-preview
description: >-
  Turn an Instagram prospect who said yes to a free preview into a premium one-page website, built
  from their own profile, and a public Vercel link. Use when the user says "build the preview for",
  "they said yes to the preview", "make a preview from their Instagram", "redo the preview", "make the
  hero better", "review the page", "the section is not good", or names a wellness practitioner lead
  from the Instagram lane. Runs web-studio/preview-kit: 5+ references, pick a design and section
  layouts, write one JSON, build, deploy to silva-preview-<slug>.vercel.app, run review.mjs, show Ian
  before any DM. NOT for local trades sites from the web-studio niches (that is silva-site), and NOT
  for sending outreach.
---

# Instagram yes → premium preview

The full runbook is `~/web-studio/preview-kit/PLAYBOOK.md`. Read it first, especially 0a (taste bar)
and 5c (visual checklist). The short version:

1. **References first, every time, at least 5:** Superdesign library, awwwards.com/websites,
   siteinspire.com (browse category pages, search is stale), Mobbin MCP `search_sections`. Name them in
   the template comment and in the reply to Ian.
2. Read the profile in the logged-in Chrome: bio line, highlights, venues, numbers, their own phrases,
   logo (check collab-post collaborator lists before using a mark).
3. Scroll the WHOLE grid and capture enough photos for every slot: `computer zoom` + `save_to_disk`
   (IG endpoints and image URLs are blocked here). Never children. Count slots: each photo once.
4. Start from pine `hero.layout: "cinema"` + `intro` (the approved editorial look) unless the brand
   clearly needs pearl or a new hero. Section library is in PLAYBOOK step 3.
5. Write `clients/<slug>/preview.json` (copy craig-seaton and replace every word; your copy = NEEDS CHECK).
6. `node preview-kit/build.mjs --slug <slug>` then `node preview-kit/deploy.mjs --slug <slug>`.
7. `node preview-kit/review.mjs --slug <slug>`: zero FIX lines, then read the downscaled full-page
   screenshots against PLAYBOOK 5c. Measure fps on the live page (58+).
8. Send Ian the link. Never DM the client first.
9. Type the closing message (PLAYBOOK 6: preview not final, placeholders, I refine after you agree, £350,
   form + Drive, ask to start this week) into their thread as an UNSENT draft for Ian.

House rules: editorial over playful (hard shadows, chips, outlined uppercase = "childish"), one serif
for headings, their name as the wordmark, their mark or initials as favicon, no sparkle icons or icon
bubbles, no numbering unless it is a sequence, every photo once, motion from `designs/shared.mjs`
(data-split, data-scrub, data-clip, data-draw, data-hero-img, data-reveal), no em dashes in copy.
