// Shared by render.mjs and check.mjs: open a reveal in system Chrome, in render mode, at one format.
import { createRequire } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

export const FORMATS = { landscape: [1920, 1080], vertical: [1080, 1920], square: [1080, 1080], portrait: [1080, 1350] };

const CHROME = [
  process.env.CHROME_PATH,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].filter(Boolean);

function puppeteer() {
  // No install step: reuse puppeteer-core from the project, then from the home folder.
  for (const base of [process.cwd() + "/", homedir() + "/"]) {
    try { return createRequire(base)("puppeteer-core"); } catch { /* try next */ }
  }
  throw new Error("puppeteer-core not found. Run: npm i -D puppeteer-core (in this project or in ~).");
}

export function args(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const k = a.slice(2);
      const v = argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[++i] : true;
      out[k] = v;
    } else out._.push(a);
  }
  return out;
}

// "all" means every format the reveal declares on its stage (data-formats), else all three.
export function formatsFrom(flag, file) {
  if (!flag || flag === true) return ["landscape"];
  let all = Object.keys(FORMATS);
  if (file) { const m = readFileSync(file, "utf8").match(/class="stage"[^>]*data-formats="([^"]+)"|data-formats="([^"]+)"[^>]*class="stage"/); if (m) all = (m[1] || m[2]).split(",").map((x) => x.trim()); }
  const list = flag === "all" ? all : String(flag).split(",");
  for (const f of list) if (!FORMATS[f]) throw new Error(`unknown format "${f}" (landscape, vertical, square, portrait, all)`);
  return list;
}

export async function openReveal(file, format) {
  const exe = CHROME.find((p) => existsSync(p));
  if (!exe) throw new Error("No Chrome found. Set CHROME_PATH.");
  const browser = await puppeteer().launch({
    executablePath: exe,
    headless: true,
    args: ["--allow-file-access-from-files", "--disable-web-security", "--font-render-hinting=none", "--hide-scrollbars", "--force-color-profile=srgb", "--autoplay-policy=no-user-gesture-required", "--mute-audio"],
  });
  const [w, h] = FORMATS[format];
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e.message || e)));
  // Media elements abort their own range requests while seeking: that is not a missing file.
  page.on("requestfailed", (r) => { if (r.resourceType() === "media" && /ABORTED/.test(r.failure()?.errorText || "")) return; errors.push(`failed to load ${r.url()} (${r.failure()?.errorText})`); });
  const url = pathToFileURL(resolve(file)).href + `?render&format=${format}`;
  await page.goto(url, { waitUntil: "networkidle0", timeout: 60000 });
  await page.waitForFunction(() => window.__reveal && window.__reveal.ready, { timeout: 30000 });
  const duration = await page.evaluate(() => window.__reveal.duration);
  const seek = (t) => page.evaluate((x) => window.__reveal.seek(x), t);
  return { browser, page, duration, seek, errors, w, h };
}

export const outDir = (file, flag) => resolve(flag && flag !== true ? flag : join(resolve(file, ".."), "out"));
