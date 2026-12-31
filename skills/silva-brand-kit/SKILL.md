---
name: silva-brand-kit
description: Run a logo or brand identity job for a client from brief to handover, and make every file, including outlined SVG, PDF, EPS, PNG and JPG logos, web icons, share image, Instagram set, business card, email signature and a web guide. Use when the user says "make a logo", "brand kit", "brand identity for this client", "logo design", "logo references", "upsell branding", "Instagram templates to match the site", "brand guidelines" or "send the client their logo files". NOT for building a design system for a product (that is silva-frontendmaster) and NOT for PLYAZ work (plyaz-design).
---

# silva-brand-kit

Read `references/BRAND-WORKFLOW.md` first: brief, rival board, direction in words, drawing, eight checks, two written approvals, handover, words for the agreement.
Keep `references/BRANDS.md` open while drawing: how small businesses got memorable marks, and where to look.

1. In the Websites repo, write `clients/<slug>/brand.json` (see `scripts/brand.example.json`). Use their own words for the posts. Add `remember`, `voice`, `photosYes`, `photosNo`, `fontNote` and `contact` for the guide.
2. Draw the `mark` as inline SVG. It must come from something true about the client, never a generic lotus, leaf or sparkle.
   Use `currentColor` for the shape and `var(--knock)` for the holes.
3. `node scripts/brand-kit.mjs <slug>` makes everything into `clients/<slug>/brand/`. `--logo` makes only the logo package.
4. Look at `brand/checks/size-test.png` first. If the mark is unclear at 24 pixels, simplify it. Then `brand/index.html` at 1440 and 390. Fix anything it reports as "too big".
5. Show Ian first. Nothing goes to a client without a yes.
6. Balance paid: run it again with `--handover` for the numbered folder and zip.

Needs Playwright with Chrome, `pdftocairo` and `pdftops` (poppler), ImageMagick and `zip`. Logos are outlined, so they open without the font. No CMYK is made, and the read me says so.
Prices and messages live in MIND, `06-Business/Sales-System/Upsells-2027.md`. Ask Ian before quoting.
