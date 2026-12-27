#!/usr/bin/env node
// Carousel renderer v2, on the iamnsilva brand adapter (brand.css).
//   node render.mjs decks/heart.json        -> out/heart.pdf + out/heart/NN.png
// Image paths resolve relative to the deck file. Needs Playwright (resolved from ~/mission-control) + system Chrome.
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync, realpathSync } from "node:fs";
import { basename, dirname, isAbsolute, join, resolve } from "node:path";
import { homedir } from "node:os";
import { pathToFileURL, fileURLToPath } from "node:url";

const { chromium } = createRequire(join(homedir(), "mission-control") + "/")("playwright");
const HERE = dirname(fileURLToPath(import.meta.url));
const A = (f) => pathToFileURL(join(HERE, "assets", f)).href;

const css = `
.s { width:1080px; height:1350px; position:relative; overflow:hidden; background:var(--ink); padding:72px 80px; display:flex; flex-direction:column; }
.top { display:flex; justify-content:space-between; align-items:center; height:44px; flex:none; }
.who { display:flex; align-items:center; gap:14px; font:400 28px/1 var(--display); color:var(--cream); letter-spacing:-.01em; }
.who img { width:40px; height:40px; }
.prog { display:flex; align-items:center; gap:18px; }
.bar { width:180px; height:2px; background:var(--line); position:relative; }
.bar i { position:absolute; left:0; top:0; bottom:0; background:var(--signal); }
h1, h2 { text-wrap:balance; }
h1 { font:400 112px/0.98 var(--display); letter-spacing:-.028em; color:var(--cream); }
h2 { font:400 80px/1.0 var(--display); letter-spacing:-.025em; color:var(--cream); }
.lede { font:400 34px/1.42 var(--body); color:var(--sand); max-width:860px; }
.lede b { color:var(--cream); font-weight:500; }
.cap { margin-top:22px; display:flex; justify-content:space-between; }
/* cover */
.cover h1 { margin-top:96px; max-width:900px; }
.cover .lede { margin-top:36px; max-width:760px; }
.cover .shot { position:absolute; left:80px; width:1180px; bottom:-90px; height:737px; }
/* desktop screen, bleeds off the right edge */
.screen h2 { margin-top:64px; max-width:880px; }
.screen .lede { margin-top:30px; }
.shot { border:1px solid var(--line); border-radius:14px 0 0 0; overflow:visible; background:var(--surface); }
.shot img { display:block; width:100%; height:100%; object-fit:cover; object-position:top left; border-radius:14px 0 0 0; }
.screen .shot { position:absolute; left:80px; width:1120px; bottom:118px; height:700px; }
.screen .figcap { position:absolute; left:80px; bottom:62px; }
/* phones, always full height */
.phones h2 { margin-top:84px; }
.phones .lede { margin-top:26px; }
.row { position:absolute; left:80px; right:80px; bottom:72px; display:flex; gap:40px; justify-content:center; align-items:flex-end; }
.phone { width:350px; aspect-ratio: 390/844; border-radius:52px; padding:12px; background:#1a1a1a; border:1px solid #333; box-shadow:0 40px 90px rgba(0,0,0,.6); }
.phone img { width:100%; height:100%; object-fit:cover; object-position:top; border-radius:41px; display:block; }
.phone.up { transform:translateY(-40px); }
/* statement */
.statement { justify-content:flex-start; }
.statement h1 { margin-top:auto; font-size:124px; max-width:920px; }
.statement h1.m { font-size:96px; } .statement h1.s { font-size:76px; }
.statement .lede:empty { visibility:hidden; border-top-color:transparent; }
.single h1::after { content:""; display:block; width:120px; height:4px; background:var(--signal); margin-top:64px; }
.statement h1 .lbl { display:block; font:400 24px/1 var(--mono); letter-spacing:.2em; color:var(--signal); margin-bottom:40px; }
.statement .lede { margin-top:44px; margin-bottom:auto; padding-top:44px; border-top:1px solid var(--line); max-width:820px; }
/* stat */
.stat .big { margin-top:auto; font:300 300px/0.85 var(--display); letter-spacing:-.05em; color:var(--cream); }
.stat .big::after { content:""; display:block; width:120px; height:4px; background:var(--signal); margin-top:56px; }
.stat h2 { margin-top:56px; font-size:72px; max-width:900px; }
.stat .lede { margin-top:30px; margin-bottom:auto; }
/* list */
.list h2 { margin-top:84px; }
.items { margin-top:56px; display:flex; flex-direction:column; }
.it { display:grid; grid-template-columns:80px 1fr; padding:40px 0; border-top:1px solid var(--line); }
.it:last-child { border-bottom:1px solid var(--line); }
.it span { font:400 22px/2.3 var(--mono); color:var(--signal); letter-spacing:.1em; }
.it p { font:400 46px/1.2 var(--display); color:var(--cream); letter-spacing:-.01em; }
.it p em { display:block; font:400 30px/1.45 var(--body); font-style:normal; color:var(--sand); margin-top:8px; }
.foot { margin-top:auto; font:400 30px/1.4 var(--body); color:var(--sand); }
/* diagram */
.diagram h2 { margin-top:84px; }
.nodes { margin:auto 0; display:flex; flex-direction:column; gap:0; }
.node { border:1px solid var(--line); background:var(--surface); padding:44px 44px; display:flex; justify-content:space-between; align-items:baseline; }
.node b { font:400 60px/1.1 var(--display); color:var(--cream); font-weight:400; letter-spacing:-.015em; }
.node span { font:400 30px/1.3 var(--body); color:var(--sand); text-align:right; max-width:460px; }
.link { height:64px; margin-left:60px; border-left:2px solid var(--signal); }
.fan { display:grid; grid-template-columns:repeat(3,1fr); gap:20px; margin-top:20px; }
.fan .node { flex-direction:column; gap:10px; align-items:flex-start; }
.fan .node span { text-align:left; }
.ghost { position:absolute; right:40px; top:150px; font:300 520px/0.8 var(--display); color:#161616; letter-spacing:-.06em; }
.cover h1.solo { margin-top:auto; font-size:136px; position:relative; }
.mini { margin-top:110px; }
.mini .node b { font-size:52px; }
.mini .fan .node { padding:36px; }
.cover .solo + .lede { margin-bottom:40px; position:relative; }
.code h2 { margin-top:84px; }
.codebox { margin-top:64px; background:var(--surface); border:1px solid var(--line); padding:40px 44px; }
.codebox .file { margin-bottom:28px; font-size:18px; }
.codebox pre { font:400 30px/1.55 var(--mono); color:var(--cream); white-space:pre-wrap; }
.codebox + .foot { margin-top:48px; }
/* cta */
.cta .portrait { position:absolute; right:80px; top:150px; width:300px; height:300px; border:1px solid var(--line); }
.cta .portrait img { width:100%; height:100%; display:block; }
.cta h1 { margin-top:430px; font-size:96px; }
.cta .lede { margin-top:30px; }
.kw { margin-top:auto; display:flex; align-items:center; gap:30px; }
.kw .box { font:400 88px/1 var(--display); letter-spacing:.02em; color:var(--cream); border:2px solid var(--cream); padding:22px 40px 18px; }
.kw p { font:400 30px/1.4 var(--body); color:var(--sand); max-width:420px; }
.btn { margin-top:44px; display:flex; justify-content:space-between; align-items:center; background:var(--signal); color:#fff; padding:30px 36px; font:400 22px/1 var(--mono); letter-spacing:.18em; text-transform:uppercase; }
`;

// Exported 2026-12-17 so Mission Control renders post visuals with the same brand adapter
// (scripts/lib/post-visual.mjs). The CLI below is unchanged.
export async function renderDeck(deck, { id, outDir = join(HERE, "out"), deckDir = HERE, pdf = true } = {}) {
const OUT = outDir;
const U = (f) => pathToFileURL(isAbsolute(f) ? f : join(deckDir, f)).href;
const n = deck.slides.length;
const top = (i) => deck.single ? `<div class="top"><div class="who"><img src="${A("aa-mark.png")}"/>Ian N. Silva</div><span class="mono">iamnsilva.me</span></div>` : `<div class="top"><div class="who"><img src="${A("aa-mark.png")}"/>Ian N. Silva</div>
  <div class="prog"><span class="mono">${String(i + 1).padStart(2, "0")} / ${String(n).padStart(2, "0")}</span><div class="bar"><i style="width:${((i + 1) / n) * 100}%"></i></div></div></div>`;
const shot = (src, pos) => `<div class="shot ticks"><img src="${U(src)}" style="object-position:${pos || "top left"}"/></div>`;

const kinds = {
  cover: (s) => s.img ? `${shot(s.img, s.pos)}<h1>${s.title}</h1><p class="lede">${s.sub}</p>` : `${s.nodes ? `<div class="mini"><div class="node"><b>${s.nodes[0]}</b></div><div class="link"></div><div class="fan">${s.nodes.slice(1).map(x=>`<div class="node"><b>${x}</b></div>`).join("")}</div></div>` : ""}<h1 class="solo">${s.title}</h1><p class="lede">${s.sub}</p>`,
  code: (s) => `<h2>${s.title}</h2><div class="codebox ticks"><div class="file mono">${s.file}</div><pre>${s.code.replace(/&/g,"&amp;").replace(/</g,"&lt;")}</pre></div><p class="foot">${s.body}</p>`,
  screen: (s) => `<h2>${s.title}</h2><p class="lede">${s.body}</p>${shot(s.img, s.pos)}<div class="figcap mono">${s.fig || ""}</div>`,
  phones: (s) => `<h2>${s.title}</h2><p class="lede">${s.body}</p><div class="row">${s.imgs.map((m, k) => `<div class="phone ${k === 1 ? "up" : ""}"><img src="${U(m)}"/></div>`).join("")}</div>`,
  statement: (s) => { const L = String(s.title).replace(/<[^>]+>/g, "").length; return `<h1 class="${L > 95 ? "s" : L > 55 ? "m" : ""}">${s.label ? `<span class="lbl">${s.label}</span>` : ""}${s.title}</h1><p class="lede">${s.body || ""}</p>`; },
  stat: (s) => `<div class="big">${s.big}</div><h2>${s.title}</h2><p class="lede">${s.body}</p>`,
  list: (s) => `<h2>${s.title}</h2><div class="items">${s.items.map((t, k) => { const [a, b] = t.split(" | "); return `<div class="it"><span>${String(k + 1).padStart(2, "0")}</span><p>${a}${b ? `<em>${b}</em>` : ""}</p></div>`; }).join("")}</div>${s.foot ? `<p class="foot">${s.foot}</p>` : ""}`,
  diagram: (s) => { const [root, ...rest] = s.nodes; const nd = (x) => `<div class="node"><b>${x.label}</b>${x.sub ? `<span>${x.sub}</span>` : ""}</div>`;
    return `<h2>${s.title}</h2><div class="nodes">${s.fan ? `${nd(root)}<div class="link"></div><div class="fan">${rest.map(nd).join("")}</div>` : s.nodes.map(nd).join('<div class="link"></div>')}</div>${s.body ? `<p class="foot">${s.body}</p>` : ""}`; },
  cta: (s) => `<div class="portrait ticks"><img src="${A("hero-portrait.webp")}"/></div><h1>${s.title}</h1><p class="lede">${s.body}</p>
    <div class="kw"><div class="box">${s.keyword}</div><p>${s.offer}</p></div><div class="btn"><span>Book a free 20-min call</span><span>iamnsilva.me</span></div>`,
};

const html = `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="${pathToFileURL(join(HERE, "brand.css")).href}"><style>${css}</style></head><body>
${deck.slides.map((s, i) => `<section class="s ${s.kind}${deck.single ? " single" : ""}">${top(i)}${kinds[s.kind](s)}</section>`).join("\n")}</body></html>`;

mkdirSync(join(OUT, id), { recursive: true });
const htmlPath = join(OUT, `${id}.html`);
writeFileSync(htmlPath, html);
const b = await chromium.launch({ channel: "chrome" });
const p = await b.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 2 });
await p.goto(pathToFileURL(htmlPath).href, { waitUntil: "networkidle" });
await p.evaluate(() => document.fonts.ready);
const secs = await p.$$("section");
for (let i = 0; i < secs.length; i++) await secs[i].screenshot({ path: join(OUT, id, `${String(i + 1).padStart(2, "0")}.png`) });
if (pdf) {
  await p.addStyleTag({ content: "@page{size:1080px 1350px;margin:0} section{break-after:page}" });
  await p.pdf({ path: join(OUT, `${id}.pdf`), width: "1080px", height: "1350px", printBackground: true });
}
await b.close();
return { slides: secs.length, pngDir: join(OUT, id), pdf: pdf ? join(OUT, `${id}.pdf`) : null };
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const deckFile = resolve(process.argv[2]);
  const id = basename(deckFile, ".json");
  const r = await renderDeck(JSON.parse(readFileSync(deckFile, "utf8")), { id, deckDir: dirname(deckFile) });
  console.log(`${id}: ${r.slides} slides -> ${r.pdf}`);
}
