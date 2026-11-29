# Instagram yes → preview site (playbook)

How a prospect who says "yes, send me a preview" gets a site that makes them want to pay.
Target: about 60 to 90 minutes per preview once you've done one.

## 0. The rules that make it convert

- **Open on their world, not on a template.** The hero is the most characteristic thing about them:
  their name set huge, their own bio line as the headline, their best photo full-bleed.
- **One memorable thing per page.** Craig: the name edge to edge over the 500-person crowd.
  Denver: "Rediscover" in Bodoni italic over her dusk photo with breathing line rings.
- **Motion like florita.me, not like a template.** One orchestrated page-load (image settles, words
  rise), then scroll moments: a statement that lights up word by word, images that wipe open,
  session cards that stack. No fade-in on every block, no hover tricks on every card.
- **No slop.** No sparkle icons, no icon bubbles above features, no glass cards for decoration,
  no gradient blobs as filler, no ALL-CAPS labels over every heading, no "→" on every link.
  Icons only where they do a job (menu, arrow on a button, FAQ plus, map pin).
- **Logo = their name as a wordmark. Favicon = their initials.** Until they send a real logo.
- **Mobile first.** They open the link on their phone from an Instagram DM. Check 390px before
  anything else.
- **Their words beat ours.** Use their bio line, a caption, a quote. Mark everything you wrote as
  NEEDS CHECK in `_status`.

## 0b. References first (every time, at least 5)

Before any CSS: Superdesign library (landing pages), awwwards.com/websites, siteinspire.com, Mobbin MCP
(search_sections). Write the refs into the template comment. Craig's bold hero came from Lumina (Superdesign),
Studio_DAD and Ink Studio (Awwwards), The Future In Black (SiteInspire), Headspace Health and Calm (Mobbin).

## The pipeline at a glance

Find (IG search, no real site) → DM (comment first, 8/day) → they say yes → read profile → photos →
pick design → preview.json → build → mobile + fps check → deploy → link to Ian → draft closing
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


Photo picking (learned on Craig, 29 Nov): scroll their WHOLE grid, not just the top 12. Pro shots often sit
in collab posts (e.g. Breath of Life School shoots). Best hero = the person in their element with warm,
cinematic light and no text overlay (Craig's sauna reel frame beat the crowd shot). Reels: open the post and
zoom-capture a clean frame, then crop off captions. For a logo in a collab post, open the collaborator list: if the client is listed
(Craig is a Breath of Life collaborator), use it. Redraw a simple line mark as inline SVG (pine `markSvg`) instead of
using a low-res screenshot, and build the hero around it (`hero.layout: "mark"`, `mark: true`, `favicon.svg`).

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

## 4. Write the config (20 min)

`clients/<slug>/preview.json`. Copy Craig's (pine) or Denver's (pearl) and replace every word.
Key fields: `design`, `name`, `favicon`, `hero`, `statement` (use `{0}` `{1}` for photo pills),
`sessions`, `about`, `steps`, `faq`, `final`, `bookingUrl` (empty until they give one).

## 5. Build, check, deploy (15 min)

```bash
node preview-kit/build.mjs --slug <slug>          # local build into preview-kit/dist/<slug>
node preview-kit/deploy.mjs --slug <slug>         # public link: https://silva-preview-<slug>.vercel.app
```

Before sharing, screenshot at 1440 and at 390 wide (inject `rm` class + cap `.hero` height for
full-page shots, see the session notes). Check: giant word fits the width, nothing scrolls
sideways, menu opens, buttons are thumb-sized, no orphan words in the headline.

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
> If you like the direction, it's £350 one-off and I'll have it live within a few days of getting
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
