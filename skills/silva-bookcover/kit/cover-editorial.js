'use strict';
// Editorial cover renderer. Art comes from an image model; ALL type is set here
// in code, so it is deterministic, free, re-runnable and fixable when a subtitle
// changes. Rendered by headless Chrome at 1600×2560 (KDP Kindle spec).
//
// Why not let the image model set the type: you cannot correct a typo, cannot
// swap a subtitle, cannot hold a face across a series, and KDP rejects covers
// with misspellings. Art is generative; typography is engineering.
//
// usage: node tools/cover-editorial.js <slug> [--art path] [--variant name]
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { ROOT, bookDir, loadBook, ensureDir, which } = require('./lib');

const FONTS_DIR = path.join(ROOT, 'assets', 'fonts');
const W = 1600;
const H = 2560;

// ---- fonts (OFL, vendored in assets/fonts; see OFL-*.txt) ----------------
// Referenced by file:// URL rather than base64: a 12 MB art file inlined as a
// data URI produces a ~17 MB HTML that Chrome renders but never exits from.
const FACES = {
  Cinzel: 'Cinzel.ttf',
  Cormorant: 'CormorantGaramond.ttf',
  Fraunces: 'Fraunces.ttf',
  Instrument: 'InstrumentSerif.ttf',
  Newsreader: 'Newsreader.ttf',
  Archivo: 'Archivo.ttf',
};

function fontCss() {
  return Object.entries(FACES).map(([name, file]) => {
    const p = path.join(FONTS_DIR, file);
    if (!fs.existsSync(p)) throw new Error(`Missing font ${file} — expected in assets/fonts/`);
    return `@font-face{font-family:'${name}';font-weight:100 900;font-style:normal;` +
           `src:url('file://${p}') format('truetype');}`;
  }).join('\n');
}

// ---- palette ------------------------------------------------------------
// Type harmonises with the art when the accent is sampled FROM the art rather
// than picked from a table. Falls back to the niche palette when there is no art.
const NICHE_FALLBACK = {
  spirituality: { accent: '#C8A05A', ink: '#F4EEE2', soft: '#D8CFBE', ground: '#0B0A12' },
  'ai-tech': { accent: '#7FB6D9', ink: '#F2F5F8', soft: '#C3CEDA', ground: '#11141A' },
  'self-help': { accent: '#E0B57C', ink: '#FBF6EE', soft: '#DCCFBB', ground: '#1E2A24' },
  'business-finance': { accent: '#C9A35E', ink: '#F4F2EC', soft: '#D2CEC2', ground: '#141D29' },
  'health-wellness': { accent: '#EBC49B', ink: '#FBF6F0', soft: '#DFCDBB', ground: '#3A271E' },
  default: { accent: '#C98A52', ink: '#FAF7F0', soft: '#D6CDBF', ground: '#191712' },
};

// Sample the dominant warm/saturated highlight out of the art — that is the
// colour the eye already reads as the image's accent.
function sampleAccent(artPath) {
  const py = `
import sys
from PIL import Image
import numpy as np
a = np.asarray(Image.open(sys.argv[1]).convert('RGB').resize((320, 480))).astype(int)
r, g, b = a[:,:,0], a[:,:,1], a[:,:,2]
mx, mn = a.max(2), a.min(2)
m = (mx > 90) & ((mx - mn) > 30)
if m.sum() < 400:
    print(''); sys.exit()
sel = a[m]
p = np.percentile(sel, 78, axis=0).astype(int)
# lift toward a usable type colour: keep hue, guarantee luminance
lum = 0.2126*p[0] + 0.7152*p[1] + 0.0722*p[2]
if lum < 120:
    p = np.clip(p * (120.0 / max(lum, 1)), 0, 255).astype(int)
print('#%02x%02x%02x' % tuple(p))
`;
  const { execFileSync } = require('child_process');
  try {
    const out = execFileSync('python3', ['-c', py, artPath], { encoding: 'utf8' }).trim();
    return /^#[0-9a-f]{6}$/i.test(out) ? out : null;
  } catch { return null; }
}

// Scale a hex colour toward black, keeping its hue.
function darken(hex, factor) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex));
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
    .map((c) => Math.max(0, Math.min(255, Math.round(c * (1 - factor)))));
  return `#${ch.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

function paletteFor(meta, artPath) {
  const base = { ...(NICHE_FALLBACK[meta.niche] || NICHE_FALLBACK.default) };
  if (artPath && fs.existsSync(artPath)) {
    const sampled = sampleAccent(artPath);
    if (sampled) base.accent = sampled;
  }
  return base;
}

// ---- title line breaking ------------------------------------------------
// Split into exactly n lines with the least raggedness (minimise the widest
// line, then the spread). Classic balanced-wrap, not greedy fill.
function splitInto(words, n) {
  if (n <= 1) return [words.join(' ')];
  if (n >= words.length) return words.slice();
  let best = null;
  // choose n-1 break points; the word count on a cover title is small enough
  // to enumerate exhaustively
  const walk = (start, remaining, acc) => {
    if (remaining === 1) {
      const lines = [...acc, words.slice(start).join(' ')];
      const widths = lines.map((l) => l.length);
      const score = Math.max(...widths) * 10 + (Math.max(...widths) - Math.min(...widths));
      if (!best || score < best.score) best = { score, lines };
      return;
    }
    for (let i = start + 1; i <= words.length - remaining + 1; i++) {
      walk(i, remaining - 1, [...acc, words.slice(start, i).join(' ')]);
    }
  };
  walk(0, n, []);
  return best.lines;
}

// The point size drives the line count, not the reverse. A title that fits on
// one line at 74px is worse than the same title on two lines at 150px: on an
// Amazon thumbnail the second one is still readable and the first is not.
function layoutTitle(title, boxWidth, t, maxLines = 3) {
  const words = String(title).trim().split(/\s+/).filter(Boolean);
  if (!words.length) return { lines: [title], size: t.minTitle };
  let best = null;
  for (let n = 1; n <= Math.min(maxLines, words.length); n++) {
    const lines = splitInto(words, n);
    const longest = Math.max(...lines.map((l) => l.length));
    const raw = boxWidth / (t.advance * Math.max(longest, 1));
    const size = Math.min(t.maxTitle, Math.floor(raw));
    // keep the whole title block inside a sane share of the cover height
    const blockH = size * (t.caps ? 1.06 : 1.02) * n;
    if (blockH > H * 0.34 && n > 1) continue;
    const widths = lines.map((l) => l.length);
    const spread = Math.max(...widths) - Math.min(...widths);
    // bigger type wins; a ragged set of the same size loses
    const score = size - spread * 1.5 - (n - 1) * 4;
    if (!best || score > best.score) best = { score, lines, size, n };
  }
  if (!best) best = { lines: splitInto(words, maxLines), size: t.minTitle };
  return { lines: best.lines, size: Math.max(t.minTitle, best.size) };
}

// Kept as a named export: callers (and tests) reason about breaks alone.
function balancedLines(title, maxLines = 3) {
  const words = String(title).trim().split(/\s+/).filter(Boolean);
  if (words.length <= 1) return words;
  return splitInto(words, Math.min(maxLines, words.length));
}

// ---- templates ---------------------------------------------------------
// One editorial system per niche. Each declares which zone the type occupies so
// the scrim only darkens where text actually sits — a blanket scrim flattens
// the whole image, which is the single most common self-published cover tell.
const TEMPLATES = {
  // Classical inscriptional. Cinzel is an OFL revival of Roman capitals — the
  // free stand-in for Trajan, which the cover briefs ask for by name.
  inscriptional: {
    titleFont: 'Cinzel', titleWeight: 700, caps: true, advance: 0.78,
    maxTitle: 168, minTitle: 96, tracking: '.055em',
    subFont: 'Newsreader', subWeight: 300, subSize: 52, subItalic: false,
    labelFont: 'Archivo', zone: 'top', align: 'center', rule: true,
  },
  // Warm contemporary trade non-fiction. Fraunces carries soft/wonk axes that
  // read current without tipping into novelty. Light polarity: the "Made
  // Simple" books are an established cream-and-warm brand, and a dark scrim
  // would break the series far more than it would improve any one cover.
  warm: {
    titleFont: 'Fraunces', titleWeight: 600, caps: false, advance: 0.55,
    maxTitle: 196, minTitle: 104, tracking: '-.015em',
    subFont: 'Archivo', subWeight: 300, subSize: 50, subItalic: false,
    labelFont: 'Archivo', zone: 'top', align: 'center', rule: true,
    polarity: 'light',
  },
  // Technical monograph: heavy grotesque, tight, left-aligned, series kicker.
  // The reference shelf is O'Reilly / A Book Apart, not a starfield.
  technical: {
    titleFont: 'Archivo', titleWeight: 700, caps: false, advance: 0.55,
    maxTitle: 186, minTitle: 100, tracking: '-.025em',
    subFont: 'Archivo', subWeight: 400, subSize: 46, subItalic: false,
    labelFont: 'Archivo', zone: 'top', align: 'left', rule: false,
  },
  // High-contrast literary. Cormorant at display size, generous air.
  literary: {
    titleFont: 'Cormorant', titleWeight: 600, caps: false, advance: 0.46,
    maxTitle: 216, minTitle: 112, tracking: '.005em',
    subFont: 'Archivo', subWeight: 300, subSize: 48, subItalic: false,
    labelFont: 'Archivo', zone: 'bottom', align: 'center', rule: true,
  },
};

const NICHE_TEMPLATE = {
  spirituality: 'inscriptional',
  'ai-tech': 'technical',
  'self-help': 'warm',
  'business-finance': 'technical',
  'health-wellness': 'warm',
};

// Niche is a marketing category and does not always match the shelf a book
// belongs on — "AI Made Simple for Seniors" is filed under ai-tech but wants
// the warm template, not a heavy technical grotesque. cover_template wins.
const templateFor = (meta, override) =>
  override || meta.cover_template || NICHE_TEMPLATE[meta.niche] || 'warm';

// ---- cover copy --------------------------------------------------------
// The Amazon subtitle is SEO copy — 15-20 words. Printed on a cover it sets
// tiny and wraps to three unreadable lines. `cover_subtitle` in book.yaml is
// the short one; fall back to a trimmed clause of the long one.
function coverSubtitle(meta) {
  if (meta.cover_subtitle) return String(meta.cover_subtitle).trim();
  const s = String(meta.subtitle || '').trim();
  if (!s) return '';
  // take the first clause, cap at ~11 words
  const clause = s.split(/\s+[—–-]\s+|[:;]/)[0];
  const words = clause.split(/\s+/);
  return words.length <= 11 ? clause : words.slice(0, 11).join(' ');
}

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Mark the concept word in gold so the accent belongs to the title rather than
// sitting on top of it. Only ever one word, and only if the title has 3+.
function emphasise(lines, meta) {
  const key = (meta.cover_emphasis || '').trim().toLowerCase();
  if (!key) return lines.map(esc);
  return lines.map((l) => esc(l).replace(
    new RegExp(`\\b(${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})\\b`, 'i'),
    '<em>$1</em>'));
}

function coverHTML(meta, opts = {}) {
  const tplName = templateFor(meta, opts.variant);
  const t = TEMPLATES[tplName];
  if (!t) throw new Error(`Unknown template "${tplName}" (have: ${Object.keys(TEMPLATES).join(', ')})`);
  const art = opts.art && fs.existsSync(opts.art) ? opts.art : null;
  const pal = paletteFor(meta, art);

  const rawTitle = String(meta.cover_title || meta.title || meta.slug);
  const pad = 130;
  const box = W - pad * 2;
  // With no art there is no picture to leave room for, so the type has to carry
  // the whole canvas. Top-aligning a small block on an empty ground leaves a
  // dead void down the lower two thirds — the tell of a placeholder cover.
  const fit = art ? t : { ...t, maxTitle: Math.round(t.maxTitle * 1.42) };
  const { lines, size } = layoutTitle(t.caps ? rawTitle.toUpperCase() : rawTitle, box, fit,
    art ? 3 : 4);
  const titleHTML = emphasise(lines, meta).join('<br>');

  const sub = coverSubtitle(meta);
  const label = String(meta.series || meta.cover_kicker || '').trim();
  const author = String(meta.author || '').trim();

  const top = t.zone === 'top';
  const light = t.polarity === 'light';
  // Scrim covers only the zone the type occupies, falling to fully transparent
  // so the art keeps its own contrast where the picture actually is.
  const rgb = light ? '250,246,238' : '5,7,11';
  const scrim = art ? (top
    ? `.scrim{position:absolute;inset:0 0 auto 0;height:54%;background:linear-gradient(180deg,
        rgba(${rgb},.96) 0%, rgba(${rgb},.90) 32%, rgba(${rgb},.55) 66%, rgba(${rgb},0) 100%)}
       .scrim2{position:absolute;inset:auto 0 0 0;height:20%;background:linear-gradient(0deg,
        rgba(${rgb},.92) 0%, rgba(${rgb},.42) 58%, rgba(${rgb},0) 100%)}`
    : `.scrim{position:absolute;inset:auto 0 0 0;height:58%;background:linear-gradient(0deg,
        rgba(${rgb},.96) 0%, rgba(${rgb},.88) 34%, rgba(${rgb},.50) 68%, rgba(${rgb},0) 100%)}
       .scrim2{position:absolute;inset:0 0 auto 0;height:18%;background:linear-gradient(180deg,
        rgba(${rgb},.88) 0%, rgba(${rgb},.38) 60%, rgba(${rgb},0) 100%)}`) : '';

  // On a light cover the roles swap: ink goes dark, the ground goes cream. The
  // accent has to come down with it — a sampled highlight gold is chosen to sit
  // on black and is close to invisible on cream, so deepen it for the kicker
  // and byline rather than shipping 1.4:1 type.
  const ink = light ? '#231D16' : pal.ink;
  const soft = light ? '#6B5F52' : pal.soft;
  if (light) pal.accent = darken(pal.accent, 0.52);
  const ground = art
    ? `background:url('file://${art}') center/cover no-repeat, ${light ? '#FAF6EE' : pal.ground}`
    : (light
      ? `background:linear-gradient(168deg, #FDFBF6 0%, #F3ECDF 100%)`
      : `background:linear-gradient(168deg, ${pal.ground} 0%, #05070b 100%)`);

  const glow = light ? 'rgba(255,252,246,.85)' : 'rgba(0,0,0,.7)';
  const shadow = art ? `text-shadow:0 4px 34px ${glow}` : '';
  const subShadow = art ? `text-shadow:0 2px 18px ${glow}` : '';

  return `<!doctype html><meta charset="utf-8"><style>
${fontCss()}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:${W}px;height:${H}px;background:${pal.ground}}
.c{width:${W}px;height:${H}px;position:relative;overflow:hidden;${ground}}
${scrim}
.w{position:absolute;inset:0;z-index:3;display:flex;flex-direction:column;
   justify-content:${art ? 'space-between' : 'center'};
   padding:${top ? '150px' : '130px'} ${pad}px 130px;
   text-align:${t.align};align-items:${t.align === 'left' ? 'flex-start' : 'stretch'}}
${art ? '' : `/* no art: the block is optically centred and the byline is pinned,
   so short titles do not leave the lower half empty */
.w{padding-bottom:260px}
.a{position:absolute;left:${pad}px;right:${pad}px;bottom:130px;
   text-align:${t.align}}`}
.blk{${t.zone === 'bottom' ? 'order:2' : ''}}
.kick{font-family:${t.labelFont};font-weight:600;font-size:34px;letter-spacing:.44em;
   color:${pal.accent};text-transform:uppercase;${t.align !== 'left' ? 'margin-left:.44em' : ''};${subShadow}}
.t{font-family:${t.titleFont};font-weight:${t.titleWeight};font-size:${size}px;
   line-height:${t.caps ? 1.06 : 1.02};letter-spacing:${t.tracking};color:${ink};
   margin-top:${label ? 62 : 0}px;${shadow}}
.t em{font-style:normal;color:${pal.accent}}
${t.rule ? `.rule{width:150px;height:1px;background:${pal.accent};opacity:.85;
   margin:58px ${t.align === 'left' ? '0 0' : 'auto 0'}}` : ''}
.s{font-family:${t.subFont};font-weight:${t.subWeight};font-size:${t.subSize}px;
   line-height:1.42;color:${soft};max-width:1080px;
   margin:${t.rule ? 48 : 58}px ${t.align === 'left' ? '0 0' : 'auto 0'};
   ${t.subItalic ? 'font-style:italic;' : ''}${subShadow}}
.a{font-family:${t.labelFont};font-weight:500;font-size:44px;letter-spacing:.34em;
   color:${pal.accent};text-transform:uppercase;
   ${t.align !== 'left' ? 'margin-left:.34em' : ''};${subShadow};${t.zone === 'bottom' ? 'order:1' : ''}}
</style>
<div class="c">${art ? '<div class="scrim"></div><div class="scrim2"></div>' : ''}<div class="w">
  <div class="blk">
    ${label ? `<div class="kick">${esc(label)}</div>` : ''}
    <div class="t">${titleHTML}</div>
    ${t.rule ? '<div class="rule"></div>' : ''}
    ${sub ? `<div class="s">${esc(sub)}</div>` : ''}
  </div>
  ${author ? `<div class="a">${esc(author)}</div>` : ''}
</div></div>`;
}

// ---- render -------------------------------------------------------------
function findChrome() {
  if (process.env.KDP_CHROME && fs.existsSync(process.env.KDP_CHROME)) return process.env.KDP_CHROME;
  for (const c of [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  ]) if (fs.existsSync(c)) return c;
  for (const c of ['google-chrome', 'chromium', 'chromium-browser']) if (which(c)) return which(c);
  return null;
}

function renderHtml(chrome, htmlPath, outPath, tmpDir) {
  // The poller below treats "the file exists and stopped growing" as done, so a
  // screenshot left behind by a previous run would satisfy it instantly and we
  // would silently ship the OLD cover. Clear it first.
  try { fs.unlinkSync(outPath); } catch {}
  return new Promise((resolve, reject) => {
    const profile = path.join(tmpDir, `p-${Date.now()}-${Math.random().toString(36).slice(2)}`);
    const child = spawn(chrome, [
      '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
      '--no-default-browser-check', '--disable-extensions', '--disable-dev-shm-usage',
      '--allow-file-access-from-files', '--force-device-scale-factor=1',
      `--window-size=${W},${H}`, `--user-data-dir=${profile}`,
      '--virtual-time-budget=6000',
      `--screenshot=${outPath}`, `file://${htmlPath}`,
    ], { stdio: 'ignore' });

    // Chrome writes the screenshot and then routinely fails to exit under
    // --headless=new. The file is the contract, not the exit code: poll for it,
    // wait for the size to settle, then kill. Waiting on exit alone costs ~45s
    // per cover, which matters when re-covering a whole catalogue.
    let done = false;
    const finish = (err) => {
      if (done) return;
      done = true;
      clearInterval(poll); clearTimeout(hardStop);
      try { child.kill('SIGKILL'); } catch {}
      err ? reject(err) : resolve();
    };
    let lastSize = -1, stableTicks = 0;
    const poll = setInterval(() => {
      let size = -1;
      try { size = fs.statSync(outPath).size; } catch { return; }
      if (size > 0 && size === lastSize) {
        if (++stableTicks >= 2) finish(null);
      } else { stableTicks = 0; lastSize = size; }
    }, 250);
    const hardStop = setTimeout(
      () => finish(fs.existsSync(outPath) ? null : new Error('Chrome produced no screenshot')),
      60000);
    child.on('exit', () => setTimeout(() => finish(
      fs.existsSync(outPath) ? null : new Error('Chrome produced no screenshot')), 300));
    child.on('error', (e) => finish(e));
  });
}

async function renderCover(slug, opts = {}) {
  const meta = loadBook(slug);
  const chrome = findChrome();
  if (!chrome) throw new Error('No Chrome/Chromium found — set KDP_CHROME to a binary path.');

  const dir = bookDir(slug);
  // Resolve to null when the path does not exist, so the manifest records what
  // was actually rendered. An --art path that is missing must not be written
  // down as if the cover had art: cover-check reads that field to decide where
  // the type sits, and a wrong answer there produces a bogus contrast failure.
  const requested = opts.art ? path.resolve(opts.art) : null;
  const art = requested
    ? (fs.existsSync(requested) ? requested : null)
    : ['art/front.png', 'art/front.jpg', 'assets/front.jpg', 'assets/front.png']
        .map((p) => path.join(dir, 'covers', p)).find((p) => fs.existsSync(p)) || null;

  const tmp = ensureDir(path.join(dir, 'dist', '.covertmp'));
  const htmlPath = path.join(tmp, 'cover.html');
  fs.writeFileSync(htmlPath, coverHTML(meta, { ...opts, art }));

  const assets = ensureDir(path.join(dir, 'covers', 'assets'));
  const png = path.join(tmp, 'cover.png');
  await renderHtml(chrome, htmlPath, png, tmp);

  const out = path.join(assets, 'kindle-cover.jpg');
  const { execFileSync } = require('child_process');
  execFileSync('python3', ['-c', `
import sys
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGB')
if im.size != (${W}, ${H}):
    im = im.resize((${W}, ${H}), Image.LANCZOS)
im.save(sys.argv[2], quality=94, subsampling=0, dpi=(300, 300))
`, png, out]);

  // A manifest is the only reliable way to know a cover was typeset rather than
  // being bare art copied into place — no pixel heuristic can prove the absence
  // of a title. cover-check compares it against book.yaml to catch stale covers.
  const tplName = templateFor(meta, opts.variant);
  fs.writeFileSync(path.join(assets, 'cover-manifest.json'), JSON.stringify({
    renderer: 'cover-editorial',
    renderedAt: new Date().toISOString(),
    template: tplName,
    art: art ? path.relative(dir, art) : null,
    title: meta.cover_title || meta.title || slug,
    coverSubtitle: coverSubtitle(meta),
    kicker: meta.series || meta.cover_kicker || '',
    author: meta.author || '',
  }, null, 2) + '\n');

  return { out, art, template: tplName, html: htmlPath };
}

module.exports = {
  renderCover, coverHTML, balancedLines, layoutTitle, coverSubtitle, paletteFor,
  sampleAccent, TEMPLATES, templateFor, findChrome, W, H,
};

if (require.main === module) {
  const args = process.argv.slice(2);
  const slug = args.find((a) => !a.startsWith('--'));
  const flag = (n) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined; };
  if (!slug) { console.error('usage: node tools/cover-editorial.js <slug> [--art path] [--variant name]'); process.exit(1); }
  renderCover(slug, { art: flag('art'), variant: flag('variant') })
    .then((r) => {
      console.log(`  ${r.out}  (${r.template}${r.art ? `, art: ${path.basename(r.art)}` : ', no art'})`);
    })
    .catch((e) => { console.error(`Cover render failed: ${e.message}`); process.exit(1); });
}
