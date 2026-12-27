// Banner (1584x396) + Services cards (1200x675) on the same brand adapter.
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { homedir } from "node:os";
import { pathToFileURL, fileURLToPath } from "node:url";
const { chromium } = createRequire(join(homedir(), "mission-control") + "/")("playwright");
const H = dirname(fileURLToPath(import.meta.url));
const f = (p) => pathToFileURL(join(H, p)).href;
const head = (w, h, css) => `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="${f("brand.css")}"><style>body{width:${w}px;height:${h}px;overflow:hidden;position:relative}${css}</style></head><body>`;

const banner = head(1584, 396, `
.t{position:absolute;left:560px;top:58px;width:620px}
.k{display:flex;align-items:center;gap:16px;margin-bottom:22px}.k i{width:40px;height:2px;background:var(--signal)}
h1{font:400 66px/1.0 var(--display);letter-spacing:-.025em;color:var(--cream);text-wrap:balance}
.p{margin-top:24px;font:400 15px/1 var(--mono);letter-spacing:.2em;color:var(--sand);text-transform:uppercase}
.p b{color:var(--signal);font-weight:400}
.img{position:absolute;right:56px;top:34px;width:300px;height:300px;border:1px solid var(--line)}
.img img{width:100%;height:100%;display:block}
.cap{position:absolute;right:56px;top:344px;width:300px;display:flex;justify-content:space-between}
.cap span{font-size:12px}`) + `
<div class="t"><div class="k"><i></i><span class="mono" style="font-size:14px">Ian N. Silva, builder</span></div>
<h1>MVPs and websites people actually use.</h1>
<div class="p"><b>●</b> MVPs from £2,000 &nbsp;&nbsp; Landing pages from £350</div></div>
<div class="img ticks"><img src="${f("assets/hero-portrait.webp")}"></div>
<div class="cap mono"><span>Fig. 01</span><span>iamnsilva.me</span></div></body></html>`;

const cards = [
  ["01-heart", "Client website", "Heart Priestess", "A London tarot reader’s site with one job: turn a visitor into a booked reading.", "../shots/heart-desk.png"],
  ["02-qlico", "SaaS MVP", "QLICO", "Send a PDF, see who read it, which pages they finished and what they clicked.", "../shots/qlico-desk.png"],
  ["03-snaqr", "Restaurant MVP", "SnaQR", "QR menus owners edit from their phone. Flat price, 0% commission on orders.", "../shots/snaqr-desk.png"],
  ["04-notchy", "macOS app", "NOTCHY", "Your Claude, Codex and Gemini limits in the notch. Open source, shipped solo.", "../shots/notchy-desk.png"],
  ["05-muski", "Desktop app, Rust", "MUSKI", "A native player for music you own. Tauri and Rust, offline, no cloud.", "../shots/muski-controls.png"],
  ["06-offer", "Fixed price", "MVPs from £2,000. Pages from £350.", "Working product in weeks. The price is agreed first and the code is yours.", "../shots/iamnsilva-desk.png"],
];
const card = ([, k, t, p, img], i) => head(1200, 675, `
.l{position:absolute;left:64px;top:60px;bottom:60px;width:430px;display:flex;flex-direction:column}
.k{display:flex;align-items:center;gap:14px}.k i{width:32px;height:2px;background:var(--signal)}
h1{margin-top:auto;font:400 ${t.length > 20 ? 54 : 76}px/1.0 var(--display);letter-spacing:-.025em;color:var(--cream);text-wrap:balance}
p{margin-top:22px;font:400 21px/1.45 var(--body);color:var(--sand)}
.f{margin-top:auto;display:flex;align-items:center;gap:12px;font:400 26px/1 var(--display);color:var(--cream)}.f img{width:30px}
.s{position:absolute;left:540px;top:60px;width:760px;height:475px;border:1px solid var(--line);border-radius:12px 0 0 12px;background:var(--surface)}
.s img{width:100%;height:100%;object-fit:cover;object-position:left top;display:block;border-radius:12px 0 0 12px}
.c{position:absolute;left:540px;top:560px;font-size:13px}`) + `
<div class="l"><div class="k"><i></i><span class="mono" style="font-size:14px">${k}</span></div><h1>${t}</h1><p>${p}</p>
<div class="f"><img src="${f("assets/aa-mark.png")}">Ian N. Silva</div></div>
<div class="s ticks"><img src="${f(img.replace("../", "../"))}"></div><div class="c mono">Fig. 0${i + 1} &nbsp; iamnsilva.me</div></body></html>`;

const b = await chromium.launch({ channel: "chrome" });
const shoot = async (html, w, h, out) => { const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 }); const fp = join(H, "out", ".tmp.html"); writeFileSync(fp, html); await p.goto(pathToFileURL(fp).href, { waitUntil: "networkidle" }); await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: out }); await p.close(); };
await shoot(banner, 1584, 396, join(H, "out/banner/banner.png"));
for (let i = 0; i < cards.length; i++) await shoot(card(cards[i], i), 1200, 675, join(H, "out/cards", cards[i][0] + ".png"));
await b.close(); console.log("ok");
