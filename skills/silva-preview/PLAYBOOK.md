# Instagram yes → preview site (playbook)

How a prospect who says "yes, send me a preview" gets a site that makes them want to pay.
Target: about 60 to 90 minutes per preview once you've done one.

## 0. The rules that make it convert

- Open directly on the practitioner’s website. Lead with an image of their work or a phrase from their own profile. Keep the preview explanation in the DM.
- Give each page one identifiable idea. Choose a photo-led, type-led or place-led opening after looking at the actual assets.
- Put motion where it explains something. An opening panel can reveal the practitioner's hands at work. Keep the offer and primary action visible from the first frame. Give phones and reduced-motion visitors a complete still composition.
- **No slop.** No sparkle icons, no icon bubbles above features, no glass cards for decoration,
  no gradient blobs as filler, no ALL-CAPS labels over every heading, no "→" on every link.
  Icons only where they do a job (menu, arrow on a button, FAQ plus, map pin).
- **Logo = their name as a wordmark. Favicon = their initials.** Until they send a real logo.
- **Mobile first.** They open the link on their phone from an Instagram DM. Check 390px before
  anything else.
- **Their words beat ours.** Use their bio line, a caption, a quote. Mark everything you wrote as
  NEEDS CHECK in `_status`.

## 0a. The taste bar (what Ian approves and rejects)

Approved (Craig, 29 Nov, after four rounds): **editorial, restrained, cinematic.** Inset dark photo frame,
one thin serif for every heading (Instrument Serif), quiet sans for body, the client's own mark as
hairline line art, facts on hairline dividers, one accent colour taken from their brand.

Rejected, never again:
- "Low effort": a template with their name dropped in, generic hero, stock layout.
- "AI slop": sparkle icons, icon bubbles, glass cards, gradient blobs.
- "Childish": SaaS tropes on a wellness brand. Hard offset shadows, floating chips, outlined uppercase
  headline, status pills, dotted grids (Lumina-style). References give structure and polish, not toys.
- "Images in the middle of nowhere": photos that don't belong to a section or a sentence.
- "Laggy": filters, blur, smooth-scroll libraries on the hero.

The fastest route to approval: start from pine `hero.layout: "cinema"` + `intro`, then change palette,
photo and mark for the client. Invent a new hero only when their brand clearly needs it.

## 0b. References first (every time, at least 5)

1. Gather five specific designs before deciding a layout or writing CSS. Start with any reference Ian supplies. Include Awwwards work and a real business serving a similar visitor. Pinterest, Superdesign, SiteInspire and Mobbin can help discover examples. Follow the original source when available.
2. Open each example. Save the deep link, name the actual detail observed, and describe the change it suggests for this person. Cite the exact recognition when mentioning an award. A homepage directory or a list of brand names is insufficient.
3. Write the plan in `clients/<slug>/PLAN.md` (BRIEF.md + DESIGN.md from the template). Record the person, service, city, visitor's decision, available image files, strongest line from their Instagram, and facts that need confirmation. Specify the first three mobile screens, the desktop hero, fonts, palette, image crops, section order, the CTA destination and a reduced-motion fallback. Give each reference a job. A shared board for two prospects needs a distinct plan for each.
4. Choose components after the plan. For an approved preview, use a separately named variant and Vercel link when testing a new direction. See the worked example at `~/web-studio/preview-kit/plans/2026-11-29-craig-denver.md`.

## The pipeline at a glance

Find (IG search, no real site) → DM (comment first, 8/day) → they say yes → read profile → photos →
five linked references → written mobile-first plan → pick design → preview.json → build → deploy → review.mjs + look → fps check → link to Ian → draft closing
message in their thread → Ian sends → form + Drive → refine → go live.

## 1. Read the profile (10 min)

From the logged-in Chrome (@bhu_joy_):
- Bio, link in bio (open it), highlights (often have prices, testimonials, "how to book").
- Their own phrases worth reusing: bio line, a caption that sounds like them.
- Venues, cities, credentials, numbers ("500 people", "132 five-star reviews", "15 years").
- Never use photos of children, or anything health-related they post about themselves.

## 2. Get the photos (10 min)

The free silva-gram endpoint is blocked from this machine and the Chrome tool blocks image URLs,
so: open each good post, then `computer zoom` on the media region with `save_to_disk: true`
(scale 1), and crop out Instagram UI with ffmpeg. Save to `clients/<slug>/photos/`.
Pick: 1 hero (a person in their element beats scenery), 3 or 4 for sessions, 1 for about.
Low-res is fine for a preview; the follow-up asks them for originals.

**Photo budget: every photo appears once.** Count slots before writing config: hero 1, intro 1, one per
session card, about 1, closing 1. Craig had 5 photos for 8 slots and the review caught three repeats.
If the grid can't fill the slots: fewer session cards (move the rest into About creds), text-only About
(`about.photo: ""`), photo-free closing panel with their mark (`final.photo: ""`). Never repeat, never
stretch a 700px photo full-bleed without a heavy overlay.


Photo picking (learned on Craig, 29 Nov): scroll their WHOLE grid, not just the top 12. Pro shots often sit
in collab posts (e.g. Breath of Life School shoots). Best hero = the person in their element with warm,
cinematic light and no text overlay (Craig's sauna reel frame beat the crowd shot). Reels: open the post and
zoom-capture a clean frame, then crop off captions. Use the practitioner's name as the wordmark and initials for the favicon until they supply or approve their own mark. A collaboration credit identifies the people in a post. Confirm who owns the artwork separately.

## 3. Pick a design (2 min)

Each design is a folder in `designs/` with `template.mjs` + `style.css`. Motion comes from
`designs/shared.mjs`.

| Design | Feel | Type | Good for |
|---|---|---|---|
| `pine` | Light birch, pine-green bands, ember accents. Full-bleed photo hero, name edge to edge. Stacked session cards. | Archivo wide 800/900 | Energetic, people-facing, events: breathwork, sauna/cold, movement, men |
| `pearl` | Cool pearl + ink, dreamy full-bleed photo, one giant italic word, breathing rings, arched photos. | Bodoni Moda + Manrope | Gentle, quiet work: reiki, kinesiology, sound, women's circles |
| `stage` | Dark, cinematic, spotlight. (Older, Craig v3.) | Big Shoulders + Geist | Performers, big-room events |

Need a new feel? Copy the closest folder, change the palette and the one hero idea. Never add
if-branches to `build.mjs`.

### Pine section library (switch with config, no code)

| Section | Config | What it is |
|---|---|---|
| Hero, cinema (default) | `hero.layout: "cinema"`, `hero.lines[]`, `hero.facts[[a,b]]`, `mark: true` | Inset dark photo frame, serif headline bottom left, copy + CTAs bottom right, hairline symbol, fact row. Turns every heading on the page serif. |
| Hero, mark | `hero.layout: "mark"`, `titleL`, `titleR` | Their symbol is the layout, portrait in the centre circle. |
| Hero, bold | `hero.layout: "bold"` | Lumina-style. Rejected as childish for wellness. Keep for loud brands only. |
| Hero, split (fallback) | no layout | Copy left, arched portrait right. |
| Intro | `intro{photo, role, offers[[title,"",line]], rooms[], roomsLabel}` | Portrait + serif statement that lights up on scroll + "who it's for" on hairlines. Replaces the heavy statement + marquee. Don't repeat the sessions here. |
| Sessions | `sessions.items[]` | Stacked sticky cards (desktop), serif titles. 3 is plenty. |
| About | `about{photo or "", paras, creds}` | Photo + story, or text-only two columns when no photo is left. |
| Steps, venues, FAQ | `steps`, `venues`, `faq` | Hairline editorial versions under the cinema hero. |
| Closing | `final{photo or ""}` | Inset panel; with no photo it shows their mark on pine. |

Use the name and initials for preview identity. Reserve the optional pine mark treatment for artwork the client confirms as their own.

## 4. Write the config (20 min)

`clients/<slug>/preview.json`. Copy Craig's (pine) or Denver's (pearl) and replace every word.
Key fields: `design`, `name`, `favicon`, `hero`, `statement` (continuous readable text),
`sessions`, `about`, `steps`, `faq`, `final`, `bookingUrl` (empty until they give one).

## 5. Build, check, deploy (15 min)

```bash
node preview-kit/build.mjs --slug <slug>          # local build into preview-kit/dist/<slug>
node preview-kit/deploy.mjs --slug <slug>         # public link: https://silva-preview-<slug>.vercel.app
```

```bash
node preview-kit/review.mjs --slug <slug>         # quality gate, writes clients/<slug>/review/
```

`review.mjs` opens the live page in system Chrome at 1440 and 390 (reduced motion, lazy images
loaded), saves full-page + per-section screenshots and REPORT.md. It flags: repeated photos, soft
(upscaled) photos, sideways scroll, more than 2 to 3 type families, missing og:image, dead links, small
tap targets. **Zero FIX lines before Ian sees the link.** Then look at every screenshot (5c).

For a second direction on an existing preview, keep its config in `clients/<slug>/preview-<variant>.json`. Pass `--variant <variant>` to build, deploy and review. The kit writes separate build, deployment and review files and uses the public preview alias `silva-preview-<slug>-<variant>.vercel.app`.

Open the live first frame at 320, 375, 390, 768 and 1440 px. Check a cold mobile load, reduced motion, menu, keyboard focus and every CTA destination. Record the device or browser used and any in-app check still outstanding. Label an action that opens Instagram as an enquiry. Use “Book” when it leads to a real booking route.

**Always send Ian the link first. Never DM the client before he approves.**

## 5b. Performance and mobile check (10 min, every time)

They open it on a phone from an Instagram DM. A laggy hero kills the sale.

- No CSS `filter` on full-bleed hero images (it repaints every frame). Bake colour into the photo.
- Animate only `transform` and `opacity`. Rings and decorative shapes are plain divs, never animated SVG.
- No scroll-zoom on low-res hero photos (`data-no-scroll` on the img); keep the load-in settle.
- Sticky stacked cards are desktop only; on phones they scroll normally.
- `backdrop-filter` max blur(10px) and only on the nav.
- Test in a 390px iframe on the LIVE site (same origin): inject
  `<iframe src="/" style="width:390px;height:760px">` into the page with javascript_tool, then
  mouse-wheel through the whole page and zoom-screenshot each step.
- Measure fps on the live page with a 4s requestAnimationFrame counter, idle and while scrolling.
  Pass: 58+ fps, at most 2 frames over 34ms. Craig and Denver measured 59 to 60 after fixes.

## 5c. Look at it like Ian will (5 min, every screenshot)

Downscale `review/desktop-full.png` and `mobile-full.png` with ffmpeg and read them top to bottom:
- Does every section use the same type system? (A heavy wide sans block under a serif hero = fail.)
- Does any section repeat another? (Intro offers vs sessions, two venue lists, two portraits.)
- Is every photo used once, and does each sit inside a section that explains it?
- Are numbers (01, 02) only on real sequences? Session cards are not a sequence.
- Do cards look like a SaaS kit (white boxes, circle numbers, same radius everywhere)? Swap to hairlines.
- Does the closing section feel as good as the hero? It's the last thing they see.
- Share card: og:image is the hero photo (set automatically by build.mjs). Paste the link in a DM to
  yourself if unsure.

## 6. The message (Ian approves; typed as a DRAFT, never sent without his OK)

Type it into their thread with shift+Return for line breaks so nothing sends. Instagram does not
save drafts: a draft only lives in that open Chrome tab, so tell Ian which tab it is in.

> Hey [name]! I went ahead and built your preview from your Instagram, have a look 👇
>
> [link]
>
> Best opened on your phone. Of course this isn't the final product, it's just a preview so you can
> see the concept. The photos and wording are placeholders I pulled from your page. Once you're
> happy to go ahead, I'll refine the final version and update everything with your preferred
> photos, prices and [class dates / sessions].
>
> If you like the direction, it's £250 one-off and I'll have it live within a few days of getting
> your details. That covers booking links on every button, your real prices and dates, mobile and
> Google ready, set up on your own web address, plus two rounds of tweaks.
>
> To lock it in:
> 1. Fill in this quick form (about 5 min): https://plyazform.getformly.com/f/goJZ1c
> 2. Send me a Google Drive link with the photos you'd love featured
>
> Shall I get yours started this week?

## 7. After they say yes

Form + Drive link in → swap photos and copy in `preview.json`, clear every NEEDS CHECK, wire the
booking link, rebuild, send the refined link. Then production (domain) only with Ian's go-ahead.

## Reference library (what we stole the ideas from)

- florita.me: line-broken hero headline, pill CTAs, arches, motion and scroll reveals.
- nixtio.com: floating pill navbar that turns to glass, founder card, small caption beside big headings.
- theinfinitysocks.com: giant type over a cinematic photo, spotlight, corner counter widget.
- Pinterest "wellness website design hero": GlowRitual (name along the bottom of a full-bleed
  portrait), MERONA (huge brand name + sentence with inline photos), "Calmness" (subject overlapping
  an oversized word), "Healing begins with the breath" (fine line art over moody nature).
