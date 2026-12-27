#!/usr/bin/env node
// OG / social card renderer. Screenshots a live site, composes a card around it, renders a PNG
// through the Chrome already on the machine, and optionally drops it into Google Drive.
//
// Zero npm deps, zero image credits, byte-identical output for identical input. Same reasoning as
// silva-poster: a card that carries a brand should be RENDERED from that brand, not described to
// an image model that will hallucinate the lettering.
//
//   node og.mjs --url https://example.com --preset dark --title "Big line" --out card.png
//   node og.mjs --url https://example.com --shot-only shot.png     # just capture
//   node og.mjs --config card.json                                  # everything from a file
//   node og.mjs --url ... --drive "LinkedIn Featured"               # copy into Google Drive
//
// Sizes: --size og (1200x630, link previews and LinkedIn Featured) | square (1200x1200)
//        | portrait (1080x1350) | custom WxH
import { pathToFileURL } from "node:url";
import { realpathSync } from "node:fs";
import { execFile, execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// ─── chrome ──────────────────────────────────────────────────────────────────
const CHROME_CANDIDATES = [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
];
function findChrome() {
  const hit = CHROME_CANDIDATES.find((p) => fs.existsSync(p));
  if (!hit) throw new Error("No Chrome found. Install Google Chrome, or set CHROME_PATH.");
  return process.env.CHROME_PATH || hit;
}

export const SIZES = {
  og:       { w: 1200, h: 630 },   // link previews, LinkedIn Featured cards
  square:   { w: 1200, h: 1200 },  // feed posts, most vertical space per pixel
  portrait: { w: 1080, h: 1350 },  // maximum feed real estate
  wide:     { w: 1600, h: 900 },
};

// ─── capture ─────────────────────────────────────────────────────────────────
// Heavy SPAs never reach network-idle (long polling, websockets, scroll-driven reveals), so this
// caps virtual time rather than waiting for quiet and kills the process itself. A hung capture that
// returns nothing is better than one that hangs the whole run.
export async function capture(url, out, { w = 1600, h = 1000, waitMs = 7000, timeoutMs = 45000 } = {}) {
  const chrome = findChrome();
  await new Promise((resolve, reject) => {
    const child = execFile(chrome, [
      "--headless", "--disable-gpu", "--hide-scrollbars", "--no-first-run",
      `--window-size=${w},${h}`, `--screenshot=${out}`,
      `--virtual-time-budget=${waitMs}`, url,
    ], { timeout: timeoutMs }, () => resolve());
    child.on("error", reject);
  });
  if (!fs.existsSync(out)) {
    throw new Error(`Capture produced nothing for ${url}. The page likely never settles (animated intro, websocket, auth wall). Screenshot it by hand and pass --shot.`);
  }
  return out;
}

// ─── crop ────────────────────────────────────────────────────────────────────
// Cropping matters more than it sounds: the top of a page is usually a nav bar and whatever
// strapline the marketing team last argued about, neither of which belongs in a share card.
export function cropTop(file, px) {
  if (!px) return file;
  const out = file.replace(/\.(png|jpg|jpeg)$/i, `-crop.$1`);
  try {
    execFileSync("python3", ["-c", `
from PIL import Image
im = Image.open(${JSON.stringify(file)})
w, h = im.size
im.crop((0, ${px}, w, h)).save(${JSON.stringify(out)})
`], { stdio: ["ignore", "ignore", "pipe"] });
    return out;
  } catch {
    console.error("  crop skipped: python3 + Pillow not available");
    return file;
  }
}

// ─── compose ─────────────────────────────────────────────────────────────────
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// #abc -> #aabbcc, so an alpha pair can be appended safely. Skipping this yields #000CC, which is
// not a colour, and CSS drops the whole declaration without complaining.
function hex6(c) {
  const m = /^#([0-9a-f]{3})$/i.exec(String(c).trim());
  return m ? "#" + m[1].split("").map((x) => x + x).join("") : c;
}
const alpha = (c, aa) => (/^#([0-9a-f]{6})$/i.test(hex6(c)) ? hex6(c) + aa : hex6(c));

export function buildHtml(o) {
  const { w, h } = o.size;
  const p = o.preset;
  // The screenshot is CONTAINED, never bled off an edge: LinkedIn centre-crops Featured tiles and
  // an edge-bled frame loses its own border.
  return `<!DOCTYPE html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${p.fontQuery}&display=swap">
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  html,body{width:${w}px;height:${h}px;overflow:hidden}
  body{font-family:${p.bodyFont};background:${p.bg};color:${p.ink};display:grid;
       grid-template-columns:${o.layout === 'bleed' ? '0.86fr 1.14fr' : '0.82fr 1.18fr'};align-items:center;position:relative}
  .wash{position:absolute;width:${Math.round(w * .72)}px;height:${Math.round(w * .72)}px;border-radius:50%;
        background:radial-gradient(circle, ${p.wash} 0%, transparent 63%);top:${-Math.round(h * .5)}px;left:${-Math.round(w * .2)}px;pointer-events:none}
  .left{padding:0 20px 0 ${Math.round(w * .045)}px;position:relative;z-index:3}
  .logo{display:block;height:${o.logoHeight || Math.round(h * .062)}px;width:auto;
        margin-bottom:${Math.round(h * .05)}px}
  .mark{font-size:${Math.round(w * .0158)}px;font-weight:600;letter-spacing:.2em;text-transform:uppercase;
        color:${p.mark};margin-bottom:${Math.round(h * .05)}px}
  h1{font-family:${p.titleFont};font-size:${o.titleSize || Math.round(w * .043)}px;line-height:1.02;
     letter-spacing:-.035em;font-weight:800;margin-bottom:${Math.round(h * .035)}px;max-width:11ch;color:${p.title}}
  h1 em{color:${p.accent};${p.accentFont ? `font-family:${p.accentFont};font-style:italic;font-weight:700;letter-spacing:-.02em;` : 'font-style:normal;'}}
  p.sub{font-size:${Math.round(w * .0166)}px;line-height:1.45;color:${p.muted};max-width:24ch;
        margin-bottom:${Math.round(h * .046)}px}
  .strip{display:flex;border-top:1px solid ${p.rule};padding-top:${Math.round(h * .025)}px}
  .strip div{padding-right:18px;margin-right:18px;border-right:1px solid ${p.rule};white-space:nowrap}
  .strip div:last-child{border-right:0;margin-right:0;padding-right:0}
  .strip u{display:block;text-decoration:none;white-space:nowrap;font-size:${Math.round(w * .0082)}px;letter-spacing:.15em;
           text-transform:uppercase;color:${p.mark};margin-bottom:5px}
  .strip b{font-size:${Math.round(w * .0122)}px;font-weight:600;white-space:nowrap}
  .right{position:relative;height:100%;z-index:3}
  .frame{position:absolute;top:50%;${o.layout === "bleed"
      ? `left:0;width:${Math.round(w * .78)}px;transform:translateY(-50%) perspective(1900px) rotateY(-13deg) rotateX(2.5deg) scale(1.10) translateX(2%);transform-origin:left center;`
      : `left:0;right:${Math.round(w * .028)}px;transform:translateY(-50%);`}
         border-radius:11px;overflow:hidden;background:${p.frame};border:1px solid ${p.frameRule};
         box-shadow:${p.shadow || '0 40px 92px rgba(0,0,0,.62)'}}
  ${o.layout === "bleed" ? `
  /* dissolve the run-off edge into the ground rather than hard-cutting it */
  .scrim{position:absolute;top:0;bottom:0;right:0;width:${Math.round(w * .16)}px;z-index:4;
         background:linear-gradient(to right, transparent 0%, ${alpha(p.bg, '99')} 58%, ${hex6(p.bg)} 92%);pointer-events:none}
  .scrim-b{position:absolute;left:0;right:0;bottom:0;height:${Math.round(h * .13)}px;z-index:4;
         background:linear-gradient(to bottom, transparent 0%, ${hex6(p.bg)} 92%);pointer-events:none}` : ""}
  .bar{height:28px;background:${p.bar};display:flex;align-items:center;padding:0 11px;gap:6px}
  .bar i{width:9px;height:9px;border-radius:50%;display:block}
  .shot{display:block;width:100%;${o.layout === "bleed"
      ? `height:${Math.round(h * .78)}px;object-fit:cover;object-position:top center;`
      : ""}}
</style></head><body>
  <div class="wash"></div>
  <div class="left">
    ${o.logo ? `<img class="logo" src="${o.logo}" alt="">` : o.mark ? `<div class="mark">${esc(o.mark)}</div>` : ""}
    <h1>${o.title}</h1>
    ${o.sub ? `<p class="sub">${esc(o.sub)}</p>` : ""}
    ${(o.facts || []).length ? `<div class="strip">${o.facts.map((f) => `<div><u>${esc(f.label)}</u><b>${esc(f.value)}</b></div>`).join("")}</div>` : ""}
  </div>
  <div class="right"><div class="frame">
    <div class="bar"><i style="background:#ff5f57"></i><i style="background:#febc2e"></i><i style="background:#28c840"></i></div>
    <img class="shot" src="${o.shot}" alt="">
  </div></div>
  ${o.layout === "bleed" ? `<div class="scrim"></div><div class="scrim-b"></div>` : ""}
</body></html>`;
}

export const PRESETS = {
  light: { shadow: "0 24px 58px rgba(0,0,0,.13)", // generic product, paper ground
    bg: "#F4F4F6", ink: "#111114", title: "#111114", accent: "#6D4AFF", muted: "#5B5B66",
    mark: "#8A8A96", rule: "rgba(17,17,20,.14)", wash: "rgba(109,74,255,.10)",
    frame: "#FFFFFF", frameRule: "rgba(17,17,20,.14)", bar: "#E9E9ED",
    fontQuery: "Inter:wght@400;500;600;800", bodyFont: "'Inter',system-ui,sans-serif",
    titleFont: "'Inter',system-ui,sans-serif",
  },
  paper: { logo: "/Users/bhujoy/.claude/skills/plyaz-design/assets/logos/plyaz-wordmark-dark.png", shadow: "0 24px 58px rgba(0,0,0,.13)", accentFont: "'Playfair Display',Georgia,serif", // PLYAZ light: paper ground, flame accent, per plyaz-design
    bg: "#F7F6F3", ink: "#0A0A0A", title: "#0A0A0A", accent: "#FF4D00", muted: "#565656",
    mark: "#8A8A8A", rule: "rgba(10,10,10,.16)", wash: "rgba(255,77,0,.10)",
    frame: "#FFFFFF", frameRule: "rgba(10,10,10,.14)", bar: "#EDEBE6",
    fontQuery: "Inter:wght@400;500;600;800&family=Playfair+Display:ital,wght@1,700", bodyFont: "'Inter',system-ui,sans-serif",
    titleFont: "'Inter',system-ui,sans-serif",
  },
  cream: { shadow: "0 24px 58px rgba(0,0,0,.13)", // IAMNSILVA light: the warm cream the site boots into, all mono
    bg: "#E3E0D6", ink: "#1A1A17", title: "#111110", accent: "#8A6B10", muted: "#57544A",
    mark: "#7A776B", rule: "rgba(26,26,23,.18)", wash: "rgba(138,107,16,.10)",
    frame: "#F3F1E9", frameRule: "rgba(26,26,23,.18)", bar: "#D7D3C6",
    fontQuery: "JetBrains+Mono:wght@400;500;700;800", bodyFont: "'JetBrains Mono',monospace",
    titleFont: "'JetBrains Mono',monospace",
  },
  dark: {
    bg: "#0B0B0D", ink: "#fff", title: "#fff", accent: "#A78BFA", muted: "#a1a1aa",
    mark: "#8b8b93", rule: "rgba(255,255,255,.16)", wash: "rgba(124,92,255,.20)",
    frame: "#18181b", frameRule: "rgba(255,255,255,.13)", bar: "#1f1f24",
    fontQuery: "Inter:wght@400;500;600;800", bodyFont: "'Inter',system-ui,sans-serif",
    titleFont: "'Inter',system-ui,sans-serif",
  },
  obsidian: { logo: "/Users/bhujoy/.claude/skills/plyaz-design/assets/logos/plyaz-wordmark-light.png", accentFont: "'Playfair Display',Georgia,serif", // PLYAZ: obsidian + flame, per the plyaz-design system
    bg: "#000", ink: "#fff", title: "#fff", accent: "#FF7A2E", muted: "#C4C4C4",
    mark: "#8A8A8A", rule: "rgba(255,255,255,.18)", wash: "rgba(255,77,0,.26)",
    frame: "#141414", frameRule: "rgba(255,255,255,.14)", bar: "#1c1c1c",
    fontQuery: "Inter:wght@400;500;600;800&family=Playfair+Display:ital,wght@1,700", bodyFont: "'Inter',system-ui,sans-serif",
    titleFont: "'Inter',system-ui,sans-serif",
  },
  terminal: { // IAMNSILVA OS: warm cream on near-black, all mono
    bg: "#0D0D0C", ink: "#E7E3D6", title: "#F2EFE4", accent: "#C9A227", muted: "#8b8778",
    mark: "#6F6B5F", rule: "rgba(231,227,214,.16)", wash: "rgba(255,176,60,.13)",
    frame: "#141412", frameRule: "rgba(231,227,214,.2)", bar: "#1a1a17",
    fontQuery: "JetBrains+Mono:wght@400;500;700;800", bodyFont: "'JetBrains Mono',monospace",
    titleFont: "'JetBrains Mono',monospace",
  },
};

// Each dark preset has a light counterpart. --both renders the pair in one run, which is what
// you want for anything that will sit on a profile viewed in either theme.
export const PAIRS = { dark: "light", obsidian: "paper", terminal: "cream" };

export async function render(html, out, size) {
  const chrome = findChrome();
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "silva-og-"));
  const htmlPath = path.join(work, "card.html");
  fs.writeFileSync(htmlPath, html);
  await new Promise((resolve) => {
    execFile(chrome, [
      "--headless", "--disable-gpu", "--hide-scrollbars",
      `--window-size=${size.w},${size.h}`, `--screenshot=${out}`,
      "--virtual-time-budget=7000", `file://${htmlPath}`,
    ], { timeout: 60000 }, () => resolve());
  });
  if (!fs.existsSync(out)) throw new Error("Render produced no file");
  return out;
}

// ─── drive ───────────────────────────────────────────────────────────────────
// Google Drive for Desktop mounts as a real folder, so a copy is a sync. No API, no base64, no
// token. If the mount is missing, say so plainly rather than pretending it worked.
export function driveDir(folder) {
  const base = path.join(os.homedir(), "Library", "CloudStorage");
  if (!fs.existsSync(base)) return null;
  const mount = fs.readdirSync(base).find((d) => d.startsWith("GoogleDrive-"));
  if (!mount) return null;
  const dir = path.join(base, mount, "My Drive", folder || "Social Cards");
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function toDrive(file, folder, name) {
  const dir = driveDir(folder);
  if (!dir) throw new Error("Google Drive for Desktop is not mounted. Copy the file by hand, or install the Drive client.");
  const dest = path.join(dir, name || path.basename(file));
  fs.copyFileSync(file, dest);
  return dest;
}

// ─── cli ─────────────────────────────────────────────────────────────────────
if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > -1 ? process.argv[i + 1] : d; };
  const has = (k) => process.argv.includes(`--${k}`);

  let cfg = {};
  const cfgFile = arg("config");
  if (cfgFile) cfg = JSON.parse(fs.readFileSync(cfgFile, "utf8"));

  const url = arg("url", cfg.url);
  const shotOnly = arg("shot-only");
  const out = arg("out", cfg.out || "og-card.png");
  const sizeArg = arg("size", cfg.size || "og");
  const size = SIZES[sizeArg] || (() => {
    const m = /^(\d+)x(\d+)$/.exec(sizeArg);
    if (!m) throw new Error(`Unknown --size "${sizeArg}". Use og, square, portrait, wide, or WxH.`);
    return { w: +m[1], h: +m[2] };
  })();

  (async () => {
    let shot = arg("shot", cfg.shot);
    if (!shot && url) {
      shot = shotOnly || "og-shot.png";
      process.stderr.write(`capturing ${url}\n`);
      await capture(url, shot);
    }
    if (shotOnly) { console.log(shot); return; }
    if (!shot) throw new Error("Need --url to capture, or --shot pointing at an existing image.");

    const cropPx = +(arg("crop", cfg.crop) || 0);
    if (cropPx) shot = cropTop(shot, cropPx);

    const preset = PRESETS[arg("preset", cfg.preset || "dark")];
    if (!preset) throw new Error(`Unknown preset. Options: ${Object.keys(PRESETS).join(", ")}`);

    const presetName = arg("preset", cfg.preset || "dark");
    const drive = arg("drive", cfg.drive);
    const driveName = arg("drive-name", cfg.driveName);

    // Anything living on a profile gets viewed in both themes, so render the pair by default
    // when asked rather than making someone run this twice with different flags.
    const targets = [[presetName, out]];
    if (has("both")) {
      const counterpart = PAIRS[presetName] || Object.entries(PAIRS).find(([, l]) => l === presetName)?.[0];
      if (!counterpart) throw new Error(`No light/dark counterpart for preset "${presetName}".`);
      targets.push([counterpart, out.replace(/\.png$/i, `-${counterpart}.png`)]);
    }

    for (const [name, file] of targets) {
      const p2 = PRESETS[name];
      // A preset can name its own light/dark logo so the pair never ships the wrong one.
      const logoOpt = arg("logo", cfg.logo) || p2.logo;
      const h2 = buildHtml({ size, preset: p2, shot: path.resolve(shot),
        mark: arg("mark", cfg.mark), title: arg("title", cfg.title) || "Untitled",
        sub: arg("sub", cfg.sub), facts: cfg.facts || [], titleSize: cfg.titleSize,
        logo: logoOpt ? path.resolve(logoOpt) : null,
        logoHeight: cfg.logoHeight,
        layout: arg("layout", cfg.layout || "bleed") });
      await render(h2, file, size);
      console.log(file);
      if (drive) console.log("  -> " + toDrive(file, drive, driveName && targets.length === 1 ? driveName : undefined));
    }
  })().catch((e) => { console.error(`\n  x ${e.message}\n`); process.exit(1); });
}
