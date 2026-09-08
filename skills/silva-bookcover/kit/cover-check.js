'use strict';
// Cover preflight. Catches the failures that actually shipped in this repo:
//   - a placeholder art file promoted straight to kindle-cover.jpg, no type on
//     it at all (ai-coding-workflows shipped a stock cat)
//   - a letterbox bar from a bad render (soul-contracts-made-simple-pt)
//   - a cover subtitle set so small it is unreadable at Amazon thumbnail size,
//     which is the size that decides the sale
//
// usage: node tools/cover-check.js [slug]   (no slug = every book)
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { bookDir, loadBook, listBooks } = require('./lib');
const { layoutTitle, TEMPLATES, templateFor, coverSubtitle, W, H } = require('./cover-editorial');

// Amazon's search-result thumbnail. Everything legibility-related is judged here.
const THUMB_W = 160;
// Below ~10px of cap height a title stops being read and becomes texture.
const MIN_TITLE_PX_AT_THUMB = 10;
// WCAG AA for large text. A cover is large text by definition.
const MIN_CONTRAST = 3.0;

// One python pass returns every pixel statistic we need.
const PROBE = `
import sys, json
from PIL import Image
import numpy as np

cover = sys.argv[1]
art = sys.argv[2] if len(sys.argv) > 2 and sys.argv[2] else None
zone = sys.argv[3] if len(sys.argv) > 3 else 'top'

im = Image.open(cover).convert('RGB')
out = {'width': im.size[0], 'height': im.size[1]}

def lum(a):
    a = a.astype(float) / 255.0
    a = np.where(a <= 0.03928, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)
    return 0.2126*a[...,0] + 0.7152*a[...,1] + 0.0722*a[...,2]

# --- letterbox: a flat band that ENDS in a hard step ---
# Flatness alone is not enough: a deliberately dark, smooth night sky is also
# flat. A letterbox bar is flat AND separated from the image by a sharp edge,
# so require both.
full = np.asarray(im).astype(int)
rows = full.reshape(full.shape[0], -1)
flat = rows.std(axis=1) < 3.0
rowmean = full.mean(axis=(1, 2))

def band(idx):
    idx = list(idx)
    n = 0
    for i in idx:
        if flat[i]: n += 1
        else: break
    if n == 0 or n >= len(idx) - 20:
        return 0
    # A letterbox bar ends in an ABRUPT single-row step. A scrim gradient over
    # dark art is also flat at the very edge, but it eases in over many rows,
    # so compare adjacent rows at the boundary rather than block averages.
    step = abs(float(rowmean[idx[n]]) - float(rowmean[idx[n-1]]))
    return n if step > 6.0 else 0

out['flat_top'] = int(band(range(full.shape[0])))
out['flat_bottom'] = int(band(range(full.shape[0]-1, -1, -1)))

# --- thumbnail legibility in the type zone ---
tw = ${THUMB_W}
th = int(tw * im.size[1] / im.size[0])
t = np.asarray(im.resize((tw, th), Image.LANCZOS)).astype(int)
L = lum(t)
if zone == 'top':
    y0, y1 = 0, int(th*0.46)
elif zone == 'bottom':
    y0, y1 = int(th*0.54), th
else:  # 'center' — no art, the block is optically centred
    y0, y1 = int(th*0.18), int(th*0.72)
band = L[y0:y1, :]

# Polarity is not knowable in advance — this catalogue has light type on dark
# art and dark type on cream. Take the dominant background as the median, then
# treat whichever extreme lies further from it as the ink.
ground = float(np.median(band))
hi, lo = float(np.percentile(band, 97)), float(np.percentile(band, 3))
ink = hi if (hi - ground) >= (ground - lo) else lo
out['zone_ink_lum'] = round(ink, 4)
out['zone_ground_lum'] = round(ground, 4)
out['zone_contrast'] = round((max(ink, ground) + 0.05) / (min(ink, ground) + 0.05), 2)
# share of the band that reads as ink; near zero means there is no type here
thresh = ground + (ink - ground) * 0.55
out['zone_ink_frac'] = round(float((band > thresh).mean() if ink > ground
                                   else (band < thresh).mean()), 4)

# --- is the cover just the raw art with no type on it? ---
if art:
    try:
        a = Image.open(art).convert('RGB').resize(im.size, Image.LANCZOS)
        d = np.abs(np.asarray(a).astype(int) - full).mean()
        out['art_delta'] = round(float(d), 3)
    except Exception as e:
        out['art_delta'] = None

print(json.dumps(out))
`;

function probe(cover, art, zone) {
  const raw = execFileSync('python3', ['-c', PROBE, cover, art || '', zone], { encoding: 'utf8' });
  return JSON.parse(raw);
}

// Only paths that unambiguously hold BARE art (pre-typography). Deliberately
// excludes covers/assets/front.jpg: the old pipeline wrote finished, typeset
// covers there, so comparing against it flags good covers as untypeset.
function findArt(dir) {
  return ['covers/art/front.png', 'covers/art/front.jpg', 'covers/assets/canva-source.png']
    .map((p) => path.join(dir, p)).find((p) => fs.existsSync(p)) || null;
}

function checkBook(slug) {
  const dir = bookDir(slug);
  const errors = [];
  const warnings = [];
  const info = {};

  const cover = ['covers/assets/kindle-cover.jpg', 'covers/assets/kindle-cover.png']
    .map((p) => path.join(dir, p)).find((p) => fs.existsSync(p));
  if (!cover) return { slug, errors: ['No kindle-cover.jpg in covers/assets/'], warnings, info };
  info.cover = path.relative(process.cwd(), cover);

  let meta;
  try { meta = loadBook(slug); } catch (e) { return { slug, errors: [e.message], warnings, info }; }

  const tplName = templateFor(meta);
  const tpl = TEMPLATES[tplName] || TEMPLATES.warm;
  info.template = tplName;

  // --- typographic checks, straight off the layout, no image needed ---
  const rawTitle = String(meta.cover_title || meta.title || slug);
  // Mirror the engine's own fit, including its no-art boost, so the number
  // reported here is the number that actually ships.
  const hasArt = fs.existsSync(path.join(dir, 'covers', 'art', 'front.png'))
    || fs.existsSync(path.join(dir, 'covers', 'art', 'front.jpg'));
  const fitTpl = hasArt ? tpl : { ...tpl, maxTitle: Math.round(tpl.maxTitle * 1.42) };
  const { lines, size } = layoutTitle(tpl.caps ? rawTitle.toUpperCase() : rawTitle,
    W - 260, fitTpl, hasArt ? 3 : 4);
  const titleAtThumb = size * (THUMB_W / W);
  info.titleSize = `${size}px (${titleAtThumb.toFixed(1)}px at ${THUMB_W}px thumb, ${lines.length} lines)`;
  if (titleAtThumb < MIN_TITLE_PX_AT_THUMB) {
    errors.push(`Title renders at ${titleAtThumb.toFixed(1)}px on an Amazon thumbnail ` +
      `(need ≥${MIN_TITLE_PX_AT_THUMB}px) — shorten the title or set cover_title`);
  }

  const sub = coverSubtitle(meta);
  const subWords = sub ? sub.split(/\s+/).length : 0;
  info.coverSubtitle = sub ? `${subWords} words` : '(none)';
  if (!meta.cover_subtitle && meta.subtitle && String(meta.subtitle).split(/\s+/).length > 11) {
    warnings.push('No cover_subtitle set — falling back to a trim of the Amazon subtitle. ' +
      'Set a short one (≤11 words) in book.yaml');
  }
  if (subWords > 12) {
    errors.push(`Cover subtitle is ${subWords} words — it will set too small to read. Cut to ≤11`);
  }

  // --- pixel checks ---
  const art = findArt(dir);
  const manPathEarly = path.join(dir, 'covers', 'assets', 'cover-manifest.json');
  let renderedWithArt = true;
  try {
    const m = JSON.parse(fs.readFileSync(manPathEarly, 'utf8'));
    renderedWithArt = Boolean(m.art);
  } catch { /* no manifest — fall back to the template's zone */ }
  const probeZone = renderedWithArt ? tpl.zone : 'center';
  let p;
  try { p = probe(cover, art, probeZone); }
  catch (e) { return { slug, errors: [...errors, `Could not read cover: ${e.message}`], warnings, info }; }

  info.dimensions = `${p.width}×${p.height}`;
  if (p.width !== W || p.height !== H) {
    errors.push(`Cover is ${p.width}×${p.height}, KDP Kindle wants ${W}×${H}`);
  }

  // Letterbox detection only applies to covers this engine did not make. The
  // engine paints art with `center/cover` on a fixed 1600×2560 canvas, so a
  // letterbox is structurally impossible in its output — whereas an even dark
  // margin above the first line of type looks exactly like a bar to any
  // flatness test, which made this fire on every dark cover.
  const engineRendered = fs.existsSync(path.join(dir, 'covers', 'assets', 'cover-manifest.json'));
  if (!engineRendered) {
    if (p.flat_top > p.height * 0.01) {
      errors.push(`${p.flat_top}px flat band at the top — letterboxed render, not a full-bleed cover`);
    }
    if (p.flat_bottom > p.height * 0.01) {
      errors.push(`${p.flat_bottom}px flat band at the bottom — letterboxed render`);
    }
  }

  info.zoneContrast = `${p.zone_contrast}:1 (ink ${p.zone_ink_frac * 100}% of zone)`;
  if (p.zone_contrast < MIN_CONTRAST) {
    errors.push(`Type zone contrast is ${p.zone_contrast}:1, below ${MIN_CONTRAST}:1 — ` +
      'the title will not read against the art');
  }
  if (p.zone_ink_frac < 0.004) {
    errors.push('Almost no ink in the type zone — this cover appears to have no title on it');
  }

  if (p.art_delta !== null && p.art_delta !== undefined) {
    info.artDelta = String(p.art_delta);
    if (p.art_delta < 2.0) {
      errors.push(`Cover is pixel-identical to the source art (delta ${p.art_delta}) — ` +
        'raw art was promoted to kindle-cover.jpg with no typography applied');
    }
  }

  // --- provenance: was this cover actually typeset, and is it current? ---
  const manPath = path.join(dir, 'covers', 'assets', 'cover-manifest.json');
  if (!fs.existsSync(manPath)) {
    errors.push('No cover-manifest.json — this cover was not rendered by the ' +
      'editorial engine, so nothing guarantees it carries a title. ' +
      `Run: node tools/cover-editorial.js ${slug}`);
  } else {
    let man = null;
    try { man = JSON.parse(fs.readFileSync(manPath, 'utf8')); } catch {}
    if (!man) {
      errors.push('cover-manifest.json is unreadable — re-render the cover');
    } else {
      info.rendered = `${man.template} · ${String(man.renderedAt).slice(0, 10)}`;
      const drift = [];
      const want = meta.cover_title || meta.title || slug;
      if (man.title !== want) drift.push('title');
      if (man.coverSubtitle !== sub) drift.push('cover_subtitle');
      if (man.author !== (meta.author || '')) drift.push('author');
      if (drift.length) {
        errors.push(`Cover is stale — ${drift.join(', ')} changed in book.yaml since it ` +
          `was rendered. Run: node tools/cover-editorial.js ${slug}`);
      }
    }
  }

  return { slug, errors, warnings, info };
}

function report(results) {
  let bad = 0;
  for (const r of results) {
    const mark = r.errors.length ? '❌' : r.warnings.length ? '⚠️ ' : '✅';
    console.log(`\n${mark} ${r.slug}`);
    for (const [k, v] of Object.entries(r.info)) console.log(`     ${k}: ${v}`);
    for (const e of r.errors) console.log(`   ERROR  ${e}`);
    for (const w of r.warnings) console.log(`   warn   ${w}`);
    if (r.errors.length) bad++;
  }
  console.log(`\n${results.length} cover(s) checked — ${bad} with errors\n`);
  return bad === 0;
}

module.exports = { checkBook, report, THUMB_W, MIN_TITLE_PX_AT_THUMB, MIN_CONTRAST };

if (require.main === module) {
  const slug = process.argv[2];
  const slugs = slug ? [slug] : listBooks().map((b) => b.slug || b);
  const results = slugs.map((s) => {
    try { return checkBook(s); }
    catch (e) { return { slug: s, errors: [e.message], warnings: [], info: {} }; }
  });
  process.exit(report(results) ? 0 : 1);
}
