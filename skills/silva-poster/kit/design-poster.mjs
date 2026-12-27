#!/usr/bin/env node
// PLYAZ POSTER RENDERER. Turns a post object into an on-brand PNG using the real PLYAZ
// Design System (~/.claude/skills/plyaz-design), rendered headless through the Chrome that is
// already installed on this machine. No new npm deps, no Higgsfield credits, no generative
// drift: the same input always produces the same poster.
//
// WHY THIS EXISTS. Before this, every PLYAZ image went through the generative lane with a
// palette (navy / pitch green / gold) that was never the actual brand. The real system is
// obsidian + paper + the flame gradient (#FFA132 -> #FF4D00), General Sans with Playfair
// Display italic accents, square corners, no emoji. That system already ships six poster
// templates and its own type scale, so the correct move is to RENDER it, not to describe it
// to an image model and hope.
//
// The engine (poster_studio/shared.js + templates.js) is browser DOM code, so it needs a real
// browser. Chrome headless is enough: we build a tiny host document, point <base> at the skill
// directory so every relative asset path resolves, call PP.bootPoster at native size, and
// screenshot the viewport.
import { pathToFileURL } from "node:url";
import { realpathSync } from "node:fs";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";

export const SKILL_DIR =
  process.env.PLYAZ_DESIGN_DIR || path.join(os.homedir(), ".claude", "skills", "plyaz-design");

// Native canvas per format, straight from poster_studio/shared.js FORMATS.
export const FORMATS = {
  "4:5": { w: 1080, h: 1350 },
  "1:1": { w: 1080, h: 1080 },
  "9:16": { w: 1080, h: 1920 },
  "16:9": { w: 1600, h: 900 },
};

// Templates the engine exposes. `formats` and `fits` mirror each template's own declaration.
// `needsPhoto` is OUR judgement, verified by rendering each one photo-less: a template is marked
// true when the missing image leaves a visible grey "PHOTO" placeholder rather than degrading
// cleanly. That distinction is what makes the picker safe for an unattended routine.
export const TEMPLATES = {
  "magazine-cover": { formats: ["4:5", "1:1", "9:16"], fits: ["webinar", "event", "player-spotlight", "press", "announcement"], needsPhoto: true },
  // Fully typographic: Playfair italic quote + flame accent word. The only image is an optional
  // attribution avatar, drawn only when `person` is set. The right default for a text post.
  "pull-quote": { formats: ["4:5", "1:1", "9:16"], fits: ["quote", "webinar", "player-spotlight", "press"], needsPhoto: false },
  "flame-split": { formats: ["4:5", "1:1", "9:16"], fits: ["webinar", "event", "announcement"], needsPhoto: true },
  // Safe photo-less ONLY with a single-line headline: a "\n" in the headline splits it and opens
  // a photo card in the bottom row. See headlineForNewsprint().
  "newsprint-type": { formats: ["4:5", "1:1", "9:16"], fits: ["announcement", "milestone", "press", "quote"], needsPhoto: false },
  // Draws a large circular portrait well; renders a grey "PHOTO" disc without one.
  "obsidian-outline": { formats: ["4:5", "1:1", "9:16"], fits: ["announcement", "milestone", "quote"], needsPhoto: true },
  "event-banner": { formats: ["16:9", "1:1"], fits: ["event", "webinar", "announcement"], needsPhoto: true },
};

/** newsprint-type opens a photo card whenever the headline has more than one line. */
export function headlineForNewsprint(headline, { hasPhoto = false } = {}) {
  return hasPhoto ? headline : String(headline || "").replace(/\n+/g, " ").trim();
}

const CHROME_CANDIDATES = [
  process.env.CHROME_BIN,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
].filter(Boolean);

export function findChrome() {
  const hit = CHROME_CANDIDATES.find((p) => {
    try { return fs.statSync(p).isFile(); } catch { return false; }
  });
  if (!hit) throw new Error(`no Chrome found. Tried: ${CHROME_CANDIDATES.join(", ")}. Set CHROME_BIN.`);
  return hit;
}

export function skillInstalled() {
  try { return fs.statSync(path.join(SKILL_DIR, "poster_studio", "templates.js")).isFile(); }
  catch { return false; }
}

// The two brand faces ship as local variable TTFs. Declaring them explicitly means a render
// never depends on Fontshare or Google Fonts being reachable, which matters for a cron job.
// JetBrains Mono is not bundled, so the small mono labels fall back to the system mono. That
// is a deliberate, visible tradeoff rather than a silent network dependency.
function localFontFaces() {
  return `
  @font-face { font-family:'General Sans'; src:url('assets/fonts/GeneralSans-Variable.ttf') format('truetype'); font-weight:300 700; font-style:normal; font-display:block; }
  @font-face { font-family:'General Sans'; src:url('assets/fonts/GeneralSans-VariableItalic.ttf') format('truetype'); font-weight:300 700; font-style:italic; font-display:block; }
  @font-face { font-family:'Playfair Display'; src:url('assets/fonts/PlayfairDisplay-VariableFont_wght.ttf') format('truetype'); font-weight:400 900; font-style:normal; font-display:block; }
  @font-face { font-family:'Playfair Display'; src:url('assets/fonts/PlayfairDisplay-Italic-VariableFont_wght.ttf') format('truetype'); font-weight:400 900; font-style:italic; font-display:block; }`;
}

// The design system's stylesheets open with `@import url(https://api.fontshare.com/...)` and a
// Google Fonts import. In a browser that is fine. Under `--virtual-time-budget` it is not:
// Chrome refuses to advance virtual time while those requests are outstanding, so every render
// burned the full budget as real wall-clock time (measured: 60s a poster). Inlining the CSS with
// the remote imports stripped drops a render to a couple of seconds and removes the network from
// a cron path entirely. The bundled TTFs already cover both brand faces.
const REMOTE_IMPORT = /@import\s+url\(\s*['"]?https?:\/\/[^)]*\)\s*;?/gi;

function inlineStylesheet(rel) {
  const p = path.join(SKILL_DIR, rel);
  try { return fs.readFileSync(p, "utf8").replace(REMOTE_IMPORT, ""); }
  catch (e) { throw new Error(`missing stylesheet ${rel} in ${SKILL_DIR}: ${e.message}`); }
}

function hostDocument(post, template, format) {
  const fmt = FORMATS[format];
  const base = `file://${SKILL_DIR.replace(/\/?$/, "/")}`;
  return `<!doctype html>
<html><head><meta charset="utf-8">
<base href="${base}">
<style>
${inlineStylesheet("design_system/tokens.css")}
${inlineStylesheet("colors_and_type.css")}
${inlineStylesheet("poster_studio/shared.css")}
</style>
<style>
${localFontFaces()}
  html,body { margin:0; padding:0; background:#000; width:${fmt.w}px; height:${fmt.h}px; overflow:hidden; }
  #stage { width:${fmt.w}px; height:${fmt.h}px; }
</style>
</head><body>
<div id="stage"></div>
<script src="poster_studio/shared.js"></script>
<script src="poster_studio/templates.js"></script>
<script>
  // The engine registers templates on window.PP. Render synchronously so that by the time
  // Chrome's virtual time budget expires the DOM and every <img> request already exist.
  (function(){
    var post = ${JSON.stringify(post)};
    var tpl = window.PP.template(${JSON.stringify(template)});
    if (!tpl) { document.title = 'ERR:unknown-template'; return; }
    try {
      document.getElementById('stage').appendChild(window.PP.bootPoster(tpl, post, ${JSON.stringify(format)}));
      document.title = 'OK';
    } catch (e) { document.title = 'ERR:' + (e && e.message ? e.message : e); }
  })();
</script>
</body></html>`;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Chrome writes --screenshot and then, on this machine, keeps running instead of exiting. Waiting
// on process exit therefore costs a full timeout per poster. Watch the file instead: once it stops
// growing it is complete, and we kill Chrome ourselves.
async function waitForScreenshot(out, { timeoutMs, pollMs = 120, stablePolls = 2 }) {
  const deadline = Date.now() + timeoutMs;
  let lastSize = -1;
  let stable = 0;
  while (Date.now() < deadline) {
    await sleep(pollMs);
    let size = -1;
    try { size = fs.statSync(out).size; } catch { /* not written yet */ }
    if (size > 0 && size === lastSize) {
      if (++stable >= stablePolls) return size;
    } else {
      stable = 0;
    }
    lastSize = size;
  }
  return lastSize > 0 ? lastSize : 0;
}

/**
 * Render one poster to PNG.
 * @param {object} opts
 * @param {string} opts.template  key of TEMPLATES
 * @param {string} opts.format    key of FORMATS
 * @param {object} opts.post      poster content (headline, accent_word, person, edge_labels, ...)
 * @param {string} opts.out       absolute output .png path
 * @param {number} [opts.timeoutMs]
 * @returns {Promise<{ out: string, bytes: number, template: string, format: string }>}
 */
export async function renderPoster({ template, format, post, out, timeoutMs = 45_000 }) {
  if (!skillInstalled()) throw new Error(`plyaz-design skill not found at ${SKILL_DIR}`);
  const tpl = TEMPLATES[template];
  if (!tpl) throw new Error(`unknown template "${template}". Known: ${Object.keys(TEMPLATES).join(", ")}`);
  if (!tpl.formats.includes(format)) throw new Error(`template "${template}" does not support ${format} (supports ${tpl.formats.join(", ")})`);
  const fmt = FORMATS[format];
  if (!fmt) throw new Error(`unknown format "${format}"`);

  const chrome = findChrome();
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "plyaz-poster-"));
  const htmlPath = path.join(work, "poster.html");
  fs.writeFileSync(htmlPath, hostDocument(post, template, format), "utf8");
  fs.mkdirSync(path.dirname(out), { recursive: true });
  try { fs.unlinkSync(out); } catch { /* first run */ }

  const child = spawn(chrome, [
    "--headless=new",
    "--disable-gpu",
    "--hide-scrollbars",
    "--no-first-run",
    "--no-default-browser-check",
    // Chrome is almost certainly already running with Ian's profile. A throwaway profile keeps
    // this from attaching to (or fighting with) that instance.
    `--user-data-dir=${path.join(work, "profile")}`,
    // The host doc lives in tmp but pulls CSS/JS/fonts/images out of the skill directory.
    "--allow-file-access-from-files",
    "--force-device-scale-factor=1",
    `--window-size=${fmt.w},${fmt.h}`,
    // Fast-forwards timers so local fonts and images settle. Only meaningful now that the
    // remote @imports are stripped: with them in place Chrome spends this budget in real time.
    "--virtual-time-budget=3000",
    `--screenshot=${out}`,
    `file://${htmlPath}`,
  ], { stdio: "ignore" });

  let bytes = 0;
  try {
    bytes = await waitForScreenshot(out, { timeoutMs });
  } finally {
    try { child.kill("SIGKILL"); } catch { /* already gone */ }
  }

  if (!bytes) throw new Error(`chrome produced no screenshot within ${timeoutMs}ms for ${template} ${format}`);
  // A poster that rendered nothing still yields a valid (tiny) flat PNG, so size is the cheapest
  // signal that the template actually drew something.
  if (bytes < 2000) throw new Error(`screenshot looks empty (${bytes} bytes), template likely threw`);

  // Best effort only. We SIGKILL Chrome the moment the PNG is complete, and it keeps flushing its
  // profile directory for a beat afterwards, so an immediate recursive delete loses a race and
  // throws ENOTEMPTY. The poster is already written and correct at this point, so a failed cleanup
  // must never fail the render. One short retry clears the common case; the OS reaps the rest.
  await sleep(150);
  for (const attempt of [0, 1]) {
    try { fs.rmSync(work, { recursive: true, force: true }); break; }
    catch { if (attempt === 0) await sleep(400); }
  }
  return { out, bytes, template, format };
}

/** Pick the best template for an intent, honouring whether a photo is available. */
export function pickTemplate(intent, { hasPhoto = false, format = "1:1" } = {}) {
  const candidates = Object.entries(TEMPLATES)
    .filter(([, t]) => t.formats.includes(format))
    .filter(([, t]) => (t.needsPhoto ? hasPhoto : true))
    .filter(([, t]) => (intent ? t.fits.includes(intent) : true));
  if (candidates.length) return candidates[0][0];
  return hasPhoto ? "magazine-cover" : "newsprint-type";
}

// ─── CLI ────────────────────────────────────────────────────────────────────
// node scripts/lib/plyaz-poster.mjs --template pull-quote --format 1:1 --post post.json --out out.png
if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const arg = (k, d) => {
    const i = process.argv.indexOf(`--${k}`);
    return i > -1 ? process.argv[i + 1] : d;
  };
  const postArg = arg("post");
  const post = postArg
    ? JSON.parse(postArg.trim().startsWith("{") ? postArg : fs.readFileSync(postArg, "utf8"))
    : { headline: "Keep football dreams alive", accent_word: "dreams" };
  try {
    const r = await renderPoster({
      template: arg("template", "newsprint-type"),
      format: arg("format", "1:1"),
      post,
      out: path.resolve(arg("out", "plyaz-poster.png")),
    });
    console.log(`${r.out} (${(r.bytes / 1024).toFixed(0)} KB, ${r.template} ${r.format})`);
  } catch (e) {
    console.error(`render failed: ${e.message}`);
    process.exit(1);
  }
}
