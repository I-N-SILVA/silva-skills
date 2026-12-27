// FIELD NOTES: the look for Ian's own posts (ian-silva, iamnsilva), picked by Ian on 2026-12-17 over
// Swiss and Soft Grain after he rejected the dark iamnsilva.me serif kit ("fuck that shitty design").
//
// Photo-led: Ian's own iPhone travel shots, full bleed with a light film grade and grain, Instrument
// Serif headlines, Instrument Sans for the working text. No stock, no generated imagery: nobody else
// has these photos, which is the point.
//
// Photos come from a curated pool (FIELD_NOTES_POOL, default ~/Pictures/Creations/iPhone-Camera/
// field-notes-pool): no people, culled by hand, auto-oriented. Least recently used first, so a feed
// does not repeat a picture. Captions are the place from the filename and nothing more specific:
// the camera library knows the country, not the lake.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.FIELD_NOTES_ROOT || process.cwd();
const FONTS = path.join(HERE, "fonts");
export const POOL = process.env.FIELD_NOTES_POOL || path.join(os.homedir(), "Pictures", "Creations", "iPhone-Camera", "field-notes-pool");
const USED = path.join(ROOT, "data", "field-notes-used.json");

const PLACES = {
  "kyrgyzstan": "Kyrgyzstan", "tajikistan": "Tajikistan", "uzbekistan": "Uzbekistan",
  "kazakhstan-almaty": "Almaty, Kazakhstan", "kazakhstan-astana": "Astana, Kazakhstan",
  "prague": "Prague", "bangkok": "Bangkok", "ayutthaya": "Ayutthaya, Thailand",
  "north-thailand": "Northern Thailand", "pattaya": "Pattaya", "uk": "England",
};
export function placeFor(file) {
  const key = path.basename(file).replace(/-IMG_\d+\.\w+$/i, "");
  return PLACES[key] || key.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Least recently used photo in the pool; ties broken by the seed so a re-render is stable. */
export function pickPhoto(seed = "", { pool = POOL, record = true } = {}) {
  let files = [];
  try { files = fs.readdirSync(pool).filter((f) => /\.jpe?g$/i.test(f)).sort(); } catch { return null; }
  if (!files.length) return null;
  let used = {};
  try { used = JSON.parse(fs.readFileSync(USED, "utf8")); } catch { /* first run */ }
  let h = 0;
  for (const c of String(seed)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const ranked = files
    .map((f, i) => ({ f, last: used[f] || 0, tie: (i * 2654435761 + h) >>> 0 }))
    .sort((a, b) => a.last - b.last || a.tie - b.tie);
  const pick = ranked[0].f;
  if (record) {
    used[pick] = Date.now();
    fs.mkdirSync(path.dirname(USED), { recursive: true });
    fs.writeFileSync(USED, JSON.stringify(used, null, 2));
  }
  return path.join(pool, pick);
}

/** A deep accent sampled from the photo, so the numerals belong to the picture they sit under. */
export function accentFor(file) {
  try {
    const out = execFileSync("magick", [file, "-resize", "1x1!", "-format", "%[fx:int(255*r)],%[fx:int(255*g)],%[fx:int(255*b)]", "info:"], { encoding: "utf8", timeout: 10000 });
    const [r, g, b] = out.trim().split(",").map(Number).map((v) => v / 255);
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let hue = 0;
    if (max !== min) {
      const d = max - min;
      hue = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      hue *= 60; if (hue < 0) hue += 360;
    }
    const sat = max === min ? 0 : (max - min) / (1 - Math.abs(max + min - 1));
    return `hsl(${Math.round(hue)} ${Math.round(Math.max(sat, 0.38) * 100)}% 30%)`;
  } catch { return "#1E5F63"; }
}

const strip = (s) => String(s).replace(/<[^>]+>/g, "");

/** One italic word in the second half of a headline: the editorial accent from the approved mockup. */
export function accentWord(title) {
  const words = String(title).split(" ");
  if (words.length < 4) return title;
  const half = Math.floor(words.length / 2);
  let best = -1;
  for (let i = half; i < words.length; i++) {
    const w = words[i].replace(/[^\p{L}]/gu, "");
    if (w.length >= 5 && (best < 0 || w.length > words[best].replace(/[^\p{L}]/gu, "").length)) best = i;
  }
  if (best < 0) return title;
  const m = words[best].match(/^(\p{L}+)(.*)$/u);
  if (m) words[best] = `<i>${m[1]}</i>${m[2]}`;
  return words.join(" ");
}

const sizeFor = (title, steps) => { const L = strip(title).length; for (const [max, px] of steps) if (L <= max) return px; return steps[steps.length - 1][1]; };

const grain = `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='300' height='300'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .55 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>")`;
const F = (f) => pathToFileURL(path.join(FONTS, f)).href;

const CSS = `
@font-face{font-family:IS;src:url(${F("instrument-serif-latin-400-normal.woff2")})}
@font-face{font-family:IS;font-style:italic;src:url(${F("instrument-serif-latin-400-italic.woff2")})}
@font-face{font-family:ISans;font-weight:100 900;src:url(${F("instrument-sans-latin-wght-normal.woff2")})}
*{box-sizing:border-box;margin:0;padding:0} body{background:#111}
.s{width:1080px;height:1350px;position:relative;overflow:hidden;-webkit-font-smoothing:antialiased;font-family:ISans}
.s::after{content:"";position:absolute;inset:0;background:${grain};opacity:.35;mix-blend-mode:overlay;pointer-events:none}
.s i{font-style:italic}
.ph{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:saturate(.82) contrast(.96) brightness(.97) sepia(.08)}
.meta{position:absolute;left:72px;right:72px;top:64px;display:flex;justify-content:space-between;font:500 22px/1 ISans;letter-spacing:.02em;color:#fff;z-index:2}
.cap{position:absolute;left:72px;right:72px;bottom:72px;display:flex;justify-content:space-between;font:500 20px/1 ISans;letter-spacing:.14em;text-transform:uppercase;z-index:2}
.cover{color:#fff}
.cover .shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.32) 0%,rgba(0,0,0,0) 20%,rgba(0,0,0,0) 34%,rgba(8,14,18,.62) 58%,rgba(8,14,18,.9) 100%)}
.cover h1{position:absolute;left:72px;right:90px;bottom:170px;text-shadow:0 2px 30px rgba(0,0,0,.35);font-family:IS;font-weight:400;line-height:1;letter-spacing:-.02em;text-wrap:balance}
.cover .cap{color:rgba(255,255,255,.85)}
.item{background:#F7F6F2;color:#111}
.item .band{position:absolute;left:0;right:0;top:0;height:470px;overflow:hidden}
.item .band .ph{object-position:50% 70%}
.item .body{position:absolute;left:72px;right:120px;top:470px;bottom:150px;display:flex;flex-direction:column;justify-content:center;gap:36px}
.item .num{font:italic 400 160px/.9 IS}
.item h2{font-family:ISans;font-weight:600;line-height:1.04;letter-spacing:-.035em;text-wrap:balance}
.item p{margin-top:28px;font:400 36px/1.4 ISans;color:#5A5A57;text-wrap:pretty}
.item .cap{color:#9A9993}
.card{color:#fff}
.card .ph{object-position:50% 80%}
.card .shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(6,12,20,.78) 0%,rgba(6,12,20,.5) 45%,rgba(0,0,0,.12) 75%,rgba(0,0,0,.4) 100%)}
.card h1{position:absolute;left:90px;right:90px;top:180px;text-shadow:0 2px 30px rgba(0,0,0,.3);text-align:center;font-family:IS;font-weight:400;line-height:1.02;letter-spacing:-.02em;text-wrap:balance}
.card p{position:absolute;left:140px;right:140px;top:var(--sub);text-align:center;font:400 32px/1.4 ISans;color:rgba(255,255,255,.88)}
.card .cap{justify-content:center;color:rgba(255,255,255,.85)}
.cta{color:#fff}
.cta .shade{position:absolute;inset:0;background:rgba(8,12,18,.55)}
.cta .head{position:absolute;left:72px;right:160px;top:340px}
.cta h1{font:400 120px/1 IS;letter-spacing:-.02em}
.cta p{margin-top:28px;font:400 36px/1.4 ISans;color:rgba(255,255,255,.88)}
.cta .kw{position:absolute;left:72px;bottom:200px;display:flex;align-items:center;gap:32px}
.cta .kw b{font:400 96px/1 IS;letter-spacing:.02em;border:2px solid #fff;padding:20px 44px 14px}
.cta .kw span{font:500 30px/1.35 ISans;max-width:380px}
`;

function slideHtml(s, i, n, { photo, accent, place, single }) {
  const img = `<img class="ph" src="${pathToFileURL(photo).href}">`;
  const meta = `<div class="meta"><span>Ian Silva</span><span>${single ? "" : `${String(i + 1).padStart(2, "0")} / ${String(n).padStart(2, "0")}`}</span></div>`;
  if (s.kind === "cta") {
    return `<section class="s cta">${img}<div class="shade"></div>${meta}<div class="head"><h1>${s.title}</h1><p>${s.body || ""}</p></div>
      <div class="kw"><b>${s.keyword}</b><span>${s.offer}</span></div><div class="cap"><span>${place}</span><span>iamnsilva.me</span></div></section>`;
  }
  if (s.label) {
    const px = sizeFor(s.title, [[18, 96], [34, 84], [60, 68], [999, 56]]);
    return `<section class="s item"><div class="band">${img}</div>${meta}<div class="body"><div class="num" style="color:${accent}">${s.label}</div>
      <div class="txt"><h2 style="font-size:${px}px">${s.title}</h2>${s.body ? `<p>${s.body}</p>` : ""}</div></div>
      <div class="cap"><span>${place}</span><span>iamnsilva.me</span></div></section>`;
  }
  if (i === 0 && !single) {
    const px = sizeFor(s.title, [[60, 128], [95, 112], [130, 96], [999, 80]]);
    return `<section class="s cover">${img}<div class="shade"></div>${meta}<h1 style="font-size:${px}px">${accentWord(s.title)}</h1>
      <div class="cap"><span>${place}</span><span>Swipe →</span></div></section>`;
  }
  const px = sizeFor(s.title, [[60, 112], [95, 100], [130, 86], [999, 72]]);
  const lines = Math.ceil(strip(s.title).length / (px > 100 ? 17 : 21));
  return `<section class="s card" style="--sub:${180 + lines * px * 1.02 + 40}px">${img}<div class="shade"></div>${meta}
    <h1 style="font-size:${px}px">${accentWord(s.title)}</h1>${s.body ? `<p>${s.body}</p>` : ""}
    <div class="cap"><span>${place}</span></div></section>`;
}

/**
 * Same deck contract as the old vault kit, so post-visual.mjs swaps renderers without changes:
 * { single?, slides: [{ kind: "statement" | "cta", title, body, label?, keyword?, offer? }] }
 */
export async function renderDeck(deck, { id, outDir, pdf = true, photo } = {}) {
  const picked = photo || pickPhoto(id || deck.slides?.[0]?.title || "");
  if (!picked) throw new Error(`field-notes: no photos in ${POOL}`);
  const ctx = { photo: picked, accent: accentFor(picked), place: placeFor(picked), single: Boolean(deck.single) };
  const n = deck.slides.length;
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}</style></head><body>${deck.slides.map((s, i) => slideHtml(s, i, n, ctx)).join("")}</body></html>`;

  const dir = path.join(outDir, id);
  fs.mkdirSync(dir, { recursive: true });
  const htmlPath = path.join(outDir, `${id}.html`);
  fs.writeFileSync(htmlPath, html);
  const { chromium } = createRequire(path.join(ROOT, "package.json"))("playwright");
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage({ viewport: { width: 1080, height: 1350 } });
    await p.goto(pathToFileURL(htmlPath).href, { waitUntil: "networkidle" });
    await p.evaluate(() => document.fonts.ready);
    const secs = await p.$$("section");
    for (let i = 0; i < secs.length; i++) await secs[i].screenshot({ path: path.join(dir, `${String(i + 1).padStart(2, "0")}.png`) });
    if (pdf) {
      await p.addStyleTag({ content: "@page{size:1080px 1350px;margin:0} section{break-after:page}" });
      await p.pdf({ path: path.join(outDir, `${id}.pdf`), width: "1080px", height: "1350px", printBackground: true });
    }
    return { slides: secs.length, pngDir: dir, pdf: pdf ? path.join(outDir, `${id}.pdf`) : null, photo: picked, place: ctx.place };
  } finally {
    await b.close();
    fs.rmSync(htmlPath, { force: true });
  }
}
