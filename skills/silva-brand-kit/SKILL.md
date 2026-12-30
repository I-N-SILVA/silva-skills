---
name: silva-brand-kit
description: Make a client's logo and brand kit from the look of the website we built them, including outlined SVG, PDF and PNG logos, a profile picture, Instagram posts, stories and highlight covers, a business card and a one page brand sheet. Use when the user says "make a logo", "brand kit", "brand identity for this client", "logo design", "upsell branding", "Instagram templates to match the site", or "make the brand sheet". NOT for building a design system for a product (that is silva-frontendmaster) and NOT for PLYAZ work (plyaz-design).
---

# silva-brand-kit

The upsell after a website. The site already decided the colours and fonts, so the kit starts from there.

1. In the Websites repo, write `clients/<slug>/brand.json` (see `scripts/brand.example.json`). Use their own words for the posts.
2. Draw the `mark` as inline SVG. It must come from something true about the client, never a generic lotus, leaf or sparkle.
   Use `currentColor` for the shape and `var(--knock)` for the holes.
3. `node scripts/brand-kit.mjs <slug>` makes everything into `clients/<slug>/brand/`. `--logo` makes only the logo package.
4. Look at `brand/index.html` at 1440 and 390, and at the profile picture at 40px. Fix anything it reports as "too big".
5. Show Ian first. Nothing goes to a client without a yes.

Needs Playwright with Chrome and `pdftocairo` (poppler). Logos are outlined, so they open without the font.
Prices and messages live in MIND, `06-Business/Sales-System/Upsells-2027.md`.
