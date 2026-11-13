#!/usr/bin/env node
// silva-carousel renderer. Deck JSON in, LinkedIn document PDF + per-slide PNGs out.
//   node render.mjs <deck.json> [--out <dir>]
// Image paths in the deck resolve relative to the deck file.
// Needs Playwright (any project that has it, or ~/mission-control) + system Chrome (channel "chrome").
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, isAbsolute, join, resolve } from "node:path";
import { homedir } from "node:os";
import { pathToFileURL } from "node:url";

function loadPlaywright() {
  const bases = [process.cwd() + "/", join(homedir(), "mission-control") + "/"];
  for (const b of bases) {
    try { return createRequire(b)("playwright"); } catch {}
  }
  console.error("Playwright not found. Run `npm i -D playwright` in this project (no browser download needed, it uses system Chrome).");
  process.exit(1);
}

const args = process.argv.slice(2);
const deckPath = args.find((a) => a.endsWith(".json"));
if (!deckPath) { console.error("usage: node render.mjs <deck.json> [--out dir]"); process.exit(1); }
const deckFile = resolve(deckPath);
const deckDir = dirname(deckFile);
const outIdx = args.indexOf("--out");
const OUT = resolve(outIdx >= 0 ? args[outIdx + 1] : join(deckDir, "out"));
const id = basename(deckFile, ".json");
const deck = JSON.parse(readFileSync(deckFile, "utf8"));

const T = {
  paper: "#F2EFE7", ink: "#111110", muted: "#5f5b52", line: "#d6d0c2", accent: "#FF5A1F",
  author: "Your Name", tag: "", lastFooter: "follow for part 2",
  ...deck.theme, ...(deck.accent ? { accent: deck.accent } : {}),
  ...(deck.author ? { author: deck.author } : {}), ...(deck.tag ? { tag: deck.tag } : {}),
};
const IMG = (f) => pathToFileURL(isAbsolute(f) ? f : join(deckDir, f)).href;
const escHtml = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// ---- slide kinds --------------------------------------------------------
// cover {kicker,title,sub,img,frame}   text {title,body[]}   stat {big,title,body}
// shot  {title,body,img,img2?,frame: browser|phone|bare}    list {title,items[],foot?}
// flow  {title,nodes:[{label,sub?}],dir:"down"|"fan",body?}  code {title,code,lang?,body?}
// cta   {title,body,keyword,offer,note?}
function frame(kind, src, src2) {
  if (kind === "phone") {
    const one = (s) => `<div class="phone"><img src="${IMG(s)}"/></div>`;
    return `<div class="phones">${one(src)}${src2 ? one(src2) : ""}</div>`;
  }
  if (kind === "bare") return `<div class="bare"><img src="${IMG(src)}"/></div>`;
  return `<div class="browser"><div class="bar"><i></i><i></i><i></i></div><img src="${IMG(src)}"/></div>`;
}
function flow(s) {
  const node = (n) => `<div class="node"><b>${n.label}</b>${n.sub ? `<span>${n.sub}</span>` : ""}</div>`;
  if (s.dir === "fan") {
    const [root, ...kids] = s.nodes;
    return `<div class="fan">${node(root)}<div class="fan-lines">${kids.map(() => "<i></i>").join("")}</div><div class="fan-kids">${kids.map(node).join("")}</div></div>`;
  }
  return `<div class="chain">${s.nodes.map(node).join('<div class="arrow">↓</div>')}</div>`;
}
function slideHTML(s, i, n) {
  const head = `<header><span>${deck.label || ""}</span><span>${String(i + 1).padStart(2, "0")} / ${String(n).padStart(2, "0")}</span></header>`;
  const foot = `<footer><span><b>${T.author}</b>${T.tag ? " · " + T.tag : ""}</span><span>${i < n - 1 ? "swipe →" : T.lastFooter}</span></footer>`;
  let b = "";
  switch (s.kind) {
    case "cover": b = `<div class="kicker">${s.kicker || ""}</div><h1>${s.title}</h1>${s.sub ? `<p class="sub">${s.sub}</p>` : ""}${s.img ? `<div class="cover-img">${frame(s.frame || "browser", s.img)}</div>` : ""}`; break;
    case "text": b = `<div class="center"><h2 class="xl">${s.title}</h2>${(s.body || []).map((x) => `<p class="lead">${x}</p>`).join("")}</div>`; break;
    case "shot": b = `<h2>${s.title}</h2>${s.body ? `<p class="lead">${s.body}</p>` : ""}<div class="shot shot-${s.frame || "browser"}">${frame(s.frame || "browser", s.img, s.img2)}</div>`; break;
    case "list": b = `<div class="center"><h2>${s.title}</h2><ol>${s.items.map((t) => `<li>${t}</li>`).join("")}</ol>${s.foot ? `<p class="note">${s.foot}</p>` : ""}</div>`; break;
    case "stat": b = `<div class="center"><div class="big">${s.big}</div><h2>${s.title}</h2>${s.body ? `<p class="lead">${s.body}</p>` : ""}</div>`; break;
    case "flow": b = `<h2>${s.title}</h2>${s.body ? `<p class="lead">${s.body}</p>` : ""}<div class="center">${flow(s)}</div>`; break;
    case "code": b = `<h2>${s.title}</h2>${s.body ? `<p class="lead">${s.body}</p>` : ""}<div class="center"><pre class="code"><span class="lang">${s.lang || ""}</span>${escHtml(s.code)}</pre></div>`; break;
    case "cta": b = `<div class="center"><h2 class="xl">${s.title}</h2>${s.body ? `<p class="lead">${s.body}</p>` : ""}${s.keyword ? `<div class="kw"><span>comment</span><b>${s.keyword}</b></div>` : ""}${s.offer ? `<p class="lead strong">${s.offer}</p>` : ""}${s.note ? `<p class="note">${s.note}</p>` : ""}</div>`; break;
    default: throw new Error(`slide ${i + 1}: unknown kind "${s.kind}"`);
  }
  return `<section class="slide ${s.kind}">${head}<main>${b}</main>${foot}</section>`;
}

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500;600;700;800&family=Instrument+Serif:ital@0;1&family=JetBrains+Mono:wght@400;600&display=block');
:root{--paper:${T.paper};--ink:${T.ink};--muted:${T.muted};--line:${T.line};--accent:${T.accent}}
*{box-sizing:border-box;margin:0;padding:0}
@page{size:1080px 1350px;margin:0}
body{font-family:'Inter Tight',sans-serif;color:var(--ink);-webkit-font-smoothing:antialiased}
.slide{width:1080px;height:1350px;background:var(--paper);position:relative;overflow:hidden;display:flex;flex-direction:column;padding:64px 76px;break-after:page}
.slide::before{content:"";position:absolute;inset:0;background-image:linear-gradient(var(--line) 1px,transparent 1px),linear-gradient(90deg,var(--line) 1px,transparent 1px);background-size:54px 54px;opacity:.28;pointer-events:none}
header,footer{position:relative;z-index:3;background:var(--paper);display:flex;justify-content:space-between;font:600 19px/1 'JetBrains Mono',monospace;letter-spacing:.06em;text-transform:uppercase;color:var(--muted)}
header{padding-bottom:22px;border-bottom:2px solid var(--ink)}
footer{margin:0 -76px -64px;padding:22px 76px 64px;border-top:1.5px solid var(--line);text-transform:none;letter-spacing:0;font-weight:400;font-size:20px}
footer b{color:var(--ink);font-weight:600}
main{position:relative;flex:1;display:flex;flex-direction:column;padding-top:52px;min-height:0}
em{font-family:'Instrument Serif',serif;font-style:italic;font-weight:400;color:var(--accent);letter-spacing:-.01em}
h1{font-size:96px;line-height:.98;font-weight:800;letter-spacing:-.035em}h1 em{font-size:1.08em}
h2{font-size:68px;line-height:1.02;font-weight:800;letter-spacing:-.03em;margin-bottom:28px}h2 em{font-size:1.1em}
h2.xl{font-size:84px}
.cover:not(:has(.cover-img)) main{justify-content:center}.cover:not(:has(.cover-img)) h1{font-size:120px}
.kicker{display:inline-block;align-self:flex-start;font:600 20px/1 'JetBrains Mono',monospace;text-transform:uppercase;letter-spacing:.08em;background:var(--ink);color:var(--paper);padding:12px 16px;margin-bottom:34px}
.sub{font-size:34px;line-height:1.3;color:var(--muted);margin-top:28px;max-width:860px}
.lead{font-size:34px;line-height:1.35;color:var(--ink);opacity:.86;margin-bottom:20px;max-width:900px}
.lead.strong{font-weight:700;opacity:1}
.note{font:500 24px/1.4 'JetBrains Mono',monospace;color:var(--muted);margin-top:26px}
.center{margin:auto 0}
.cover-img{margin-top:auto;height:520px;flex-shrink:0;margin-right:-150px;margin-bottom:-110px}
.cover-img .browser{transform:rotate(-2deg);transform-origin:left top}
.browser{background:#fff;border:2px solid var(--ink);border-radius:18px;overflow:hidden;box-shadow:16px 16px 0 var(--ink)}
.browser .bar{height:44px;border-bottom:2px solid var(--ink);display:flex;gap:10px;align-items:center;padding:0 18px;background:#fbfaf6}
.browser .bar i{width:14px;height:14px;border-radius:50%;border:2px solid var(--ink)}
.browser img,.bare img{display:block;width:100%}
.bare{border-radius:14px;overflow:hidden;border:2px solid var(--ink);box-shadow:16px 16px 0 var(--ink)}
.shot{margin-top:auto;margin-bottom:-40px}
.shot-browser,.shot-bare{margin-right:-40px}
.phones{display:flex;gap:44px;justify-content:center;align-items:flex-end}
.phone{width:330px;border:10px solid var(--ink);border-radius:52px;overflow:hidden;background:var(--ink);box-shadow:14px 14px 0 rgba(0,0,0,.18)}
.phone img{display:block;width:100%;height:650px;object-fit:cover;object-position:top;border-radius:40px}
.phones .phone:only-child{width:440px}.phones .phone:only-child img{height:860px}
.shot-phone{margin-top:auto;margin-bottom:-150px}
ol{list-style:none;counter-reset:n;margin-top:10px}
ol li{counter-increment:n;position:relative;padding:26px 0 26px 92px;border-top:1.5px solid var(--line);font-size:34px;line-height:1.3;font-weight:500}
ol li:last-child{border-bottom:1.5px solid var(--line)}
ol li::before{content:counter(n,decimal-leading-zero);position:absolute;left:0;top:28px;font:600 30px/1 'JetBrains Mono',monospace;color:var(--accent)}
.big{font-size:180px;line-height:.9;font-weight:800;letter-spacing:-.05em;color:var(--accent);margin-bottom:34px}
.chain{display:flex;flex-direction:column;align-items:stretch;gap:0}
.arrow{text-align:center;font:600 40px/1 'JetBrains Mono',monospace;color:var(--accent);padding:12px 0}
.node{border:2.5px solid var(--ink);background:var(--paper);box-shadow:10px 10px 0 var(--ink);padding:24px 30px}
.node b{display:block;font-size:36px;font-weight:800;letter-spacing:-.02em}
.node span{display:block;font:500 22px/1.35 'JetBrains Mono',monospace;color:var(--muted);margin-top:8px}
.fan{display:flex;flex-direction:column;align-items:center}
.fan>.node{width:70%;text-align:center}
.fan-lines{display:flex;justify-content:space-around;width:100%;height:70px}
.fan-lines i{width:2.5px;background:var(--ink)}
.fan-kids{display:flex;gap:22px;width:100%}.fan-kids .node{flex:1;text-align:center;padding:22px 14px}
.fan-kids .node b{font-size:36px}.fan>.node{padding:34px}.fan>.node b{font-size:44px}.fan-kids .node{padding:34px 14px}
pre.code{position:relative;background:var(--ink);color:#f2efe7;border-radius:16px;padding:58px 34px 34px;font:500 29px/1.5 'JetBrains Mono',monospace;white-space:pre-wrap;font-variant-ligatures:none;box-shadow:14px 14px 0 var(--accent)}
pre.code .lang{position:absolute;top:18px;left:34px;font-size:18px;text-transform:uppercase;letter-spacing:.08em;color:#9b968b}
.cta{background:var(--ink);color:var(--paper)}
.cta::before{opacity:.07}
.cta header,.cta footer{background:var(--ink)}
.cta header{color:#9b968b;border-color:var(--paper)}
.cta footer{color:#9b968b;border-color:#3a3833}.cta footer b{color:var(--paper)}
.cta .lead{color:var(--paper);opacity:.85}.cta .lead.strong{opacity:1}.cta .note{color:#9b968b}
.cta em{color:${T.accent.toLowerCase() === T.ink.toLowerCase() || T.accent.toLowerCase() === "#111111" ? T.paper : T.accent}}
.kw{display:flex;align-items:baseline;gap:22px;margin:30px 0 34px}
.kw span{font:600 26px/1 'JetBrains Mono',monospace;text-transform:uppercase;color:#9b968b}
.kw b{font-size:150px;font-weight:800;letter-spacing:-.04em;line-height:.9;padding:6px 26px 14px;border:3px solid var(--paper);color:var(--paper)}
`;

// sanity: no em dashes in copy (house rule)
const raw = JSON.stringify(deck.slides);
if (raw.includes("\u2014")) { console.error("Deck copy contains an em dash. House rule says no. Fix the JSON."); process.exit(1); }
for (const s of deck.slides) for (const k of ["img", "img2"]) if (s[k] && !existsSync(isAbsolute(s[k]) ? s[k] : join(deckDir, s[k]))) { console.error(`missing image: ${s[k]}`); process.exit(1); }

const { chromium } = loadPlaywright();
const n = deck.slides.length;
const html = `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}</style></head><body>${deck.slides.map((s, i) => slideHTML(s, i, n)).join("")}</body></html>`;
const dir = join(OUT, id);
mkdirSync(dir, { recursive: true });
const file = join(dir, "deck.html");
writeFileSync(file, html);
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1080, height: 1350 } });
await page.goto(pathToFileURL(file).href, { waitUntil: "networkidle" });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(500);
const els = await page.$$(".slide");
for (let i = 0; i < els.length; i++) await els[i].screenshot({ path: join(dir, String(i + 1).padStart(2, "0") + ".png") });
await page.pdf({ path: join(OUT, id + ".pdf"), width: "1080px", height: "1350px", printBackground: true });
await browser.close();
console.log(`rendered ${id}: ${n} slides -> ${join(OUT, id + ".pdf")}`);
