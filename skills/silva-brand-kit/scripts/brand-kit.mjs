#!/usr/bin/env node
// Makes a client's logo and brand kit from clients/<slug>/brand.json, with the look of their site.
//   node scripts/brand-kit.mjs <slug>          everything into clients/<slug>/brand/
//   node scripts/brand-kit.mjs <slug> --logo   only the logo files (the smaller package)
// brand.json: name, line, handle, link, fonts (stylesheet url), head, sans, headTracking, colours {main,dark,soft,light},
//   mark (inline svg, uses currentColor and var(--knock)), photos [3 paths from site/], posts [3], stories [3], covers [4 words]
// SVG logos are outlined (Chrome pdf, then pdftocairo), so they open anywhere without the font.
import fs from "node:fs"; import path from "node:path"; import { execFileSync } from "node:child_process"; import { fileURLToPath, pathToFileURL } from "node:url"; import { chromium } from "playwright";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), slug = process.argv[2], logoOnly = process.argv.includes("--logo");
if (!slug) { console.error("Usage: node scripts/brand-kit.mjs <slug> [--logo]"); process.exit(1); }
const dir = path.join(root, "clients", slug), b = JSON.parse(fs.readFileSync(path.join(dir, "brand.json"), "utf8")), out = path.join(dir, "brand"), c = b.colours;
for (const d of ["logo", "instagram", "print"]) fs.mkdirSync(path.join(out, d), { recursive: true });
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;"), img = (i) => pathToFileURL(path.join(dir, "site", b.photos[i % b.photos.length])).href;
const css = `<link rel="stylesheet" href="${b.fonts}"><style>*{box-sizing:border-box;margin:0}body{--main:${c.main};--dark:${c.dark};--soft:${c.soft};--light:${c.light};font:500 36px/1.35 ${b.sans};color:var(--dark);-webkit-print-color-adjust:exact}
h1,h2,.word{font-family:${b.head};font-weight:700;letter-spacing:${b.headTracking};line-height:1}.word{white-space:nowrap}.mark svg{display:block;width:100%;height:auto}.fill{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
#art{position:relative;overflow:hidden}.pad{position:absolute;inset:0;padding:84px;display:flex;flex-direction:column;justify-content:space-between}</style>`;
const mark = (w, color, knock) => `<div class="mark" style="width:${w}px;color:${color};--knock:${knock}">${b.mark}</div>`;
const browser = await chromium.launch({ channel: "chrome" }), ctx = await browser.newContext({ deviceScaleFactor: 1 });
const open = async (html) => { const p = await ctx.newPage(), tmp = path.join(out, `.t${Math.random().toString(36).slice(2)}.html`); fs.writeFileSync(tmp, `<!doctype html><meta charset=utf-8>${css}${html}`); await p.goto(pathToFileURL(tmp).href, { waitUntil: "networkidle" }); await p.evaluate(() => document.fonts.ready); fs.unlinkSync(tmp); return p; };
const art = async (file, w, h, style, inner) => { const p = await open(`<div id="art" style="width:${w}px;height:${h}px;${style}">${inner}</div>`); await p.setViewportSize({ width: w, height: h }); const over = await p.evaluate(() => [...document.querySelectorAll("#art h1,#art h2,#art p,#art .word")].filter((e) => { const r = e.getBoundingClientRect(), a = document.querySelector("#art").getBoundingClientRect(); return r.right > a.right || r.bottom > a.bottom || e.scrollWidth > e.clientWidth + 2; }).map((e) => e.textContent)); if (over.length) console.log(`  too big in ${file}:`, over); await p.locator("#art").screenshot({ path: path.join(out, file) }); await p.close(); };

// Logos: word, mark and both, in three colours, svg + transparent png
const word = `<span class="word" style="font-size:200px;padding:0 .06em .12em 0">${esc(b.name)}</span>`;
const kinds = { wordmark: () => word, mark: (col, k) => mark(400, col, k), lockup: (col, k) => `<div style="display:flex;align-items:center;gap:52px">${mark(210, col, k)}<div>${word}<div style="font:700 47px/1 ${b.sans};margin-top:6px">${esc(b.line)}</div></div></div>` };
const logo = async (kind, tone, col, knock) => { const p = await open(`<style>body,html{background:transparent}</style><div id="art" style="display:inline-block;padding:20px;color:${col};overflow:visible">${kinds[kind](col, knock)}</div>`); await p.setViewportSize({ width: 2400, height: 900 }); const el = p.locator("#art"), q = await el.boundingBox(), f = path.join(out, "logo", `${kind}-${tone}`); await el.screenshot({ path: `${f}.png`, omitBackground: true });
  await p.addStyleTag({ content: "@page{margin:0}body{margin:0}" }); await p.pdf({ path: `${f}.pdf`, width: `${Math.ceil(q.width)}px`, height: `${Math.ceil(q.height) + 1}px`, printBackground: true, pageRanges: "1" }); execFileSync("pdftocairo", ["-svg", `${f}.pdf`, `${f}.svg`]); await p.close(); };
const jobs = []; for (const k of Object.keys(kinds)) for (const [t, col, kn] of [["colour", c.main, c.light], ["dark", c.dark, c.light], ["white", "#ffffff", c.main]]) jobs.push(() => logo(k, t, col, kn));
jobs.push(() => art("instagram/profile-picture.png", 1080, 1080, `background:var(--soft);display:grid;place-items:center`, mark(560, c.main, c.soft)));
if (!logoOnly) {
  const looks = [["var(--main)", "#fff", "#ffffff", c.main], ["var(--soft)", "var(--main)", c.main, c.soft], ["var(--dark)", "var(--soft)", c.soft, c.dark]];
  b.posts.forEach((t, i) => { const [bg, fg, m, k] = looks[i % 3]; jobs.push(() => art(`instagram/post-${i + 1}.png`, 1080, 1350, `background:${bg};color:${fg}`, i === 1 ? `<img class="fill" style="height:66%" src="${img(0)}"><div class="pad" style="justify-content:flex-end"><h1 style="font-size:78px">${esc(t.title)}</h1><p style="margin-top:22px">${esc(t.text)}</p></div>` : `<div class="pad">${mark(130, m, k)}<div><h1 style="font-size:112px">${esc(t.title)}</h1><p style="margin-top:36px;font-size:42px">${esc(t.text)}</p></div></div>`)); });
  b.stories.forEach((t, i) => { const [bg, fg, m, k] = looks[(i + 1) % 3]; jobs.push(() => art(`instagram/story-${i + 1}.png`, 1080, 1920, `background:${bg};color:${fg}`, i === 1 ? `<img class="fill" src="${img(1)}"><div style="position:absolute;left:60px;right:60px;bottom:260px;padding:60px;border-radius:48px;background:var(--main);color:#fff"><h1 style="font-size:84px">${esc(t.title)}</h1><p style="margin-top:24px;font-size:42px">${esc(t.text)}</p></div>` : `<div class="pad" style="padding:260px 84px 300px">${mark(150, m, k)}<div><h1 style="font-size:124px">${esc(t.title)}</h1><p style="margin-top:40px;font-size:46px">${esc(t.text)}</p></div></div>`)); });
  b.covers.forEach((w, i) => { const [bg, fg] = looks[i % 3]; jobs.push(() => art(`instagram/cover-${i + 1}-${w.toLowerCase().replace(/\W+/g, "-")}.png`, 1080, 1920, `background:${bg};color:${fg};display:grid;place-items:center`, `<div class="word" style="font-size:${Math.min(150, 900 / w.length)}px">${esc(w)}</div>`)); });
  jobs.push(() => art("print/card-front.png", 1050, 600, "background:var(--main);display:grid;place-items:center", mark(270, "#ffffff", c.main)));
  jobs.push(() => art("print/card-back.png", 1050, 600, "background:var(--soft);color:var(--main)", `<div class="pad" style="padding:64px"><div class="word" style="font-size:84px">${esc(b.name)}</div><p style="font-size:34px;font-weight:700">${esc(b.line)}<br>${esc(b.handle)}${b.link ? `<br>${esc(b.link)}` : ""}</p></div>`));
}
for (let i = 0; i < jobs.length; i += 5) await Promise.all(jobs.slice(i, i + 5).map((f) => f()));

// The guide: one page the client can open, and the picture that sells the kit
if (!logoOnly) {
  const im = (f, s = "") => `<img src="${f}" alt="" style="${s}">`;
  const names = { main: "Main", dark: "Dark", soft: "Soft", light: "Paper" };
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(b.name)} brand kit</title>${css}<style>body{font-size:20px;background:var(--light)}section{padding:clamp(56px,8vw,120px) clamp(20px,5vw,80px)}h2{font-size:clamp(32px,4.4vw,68px);margin-bottom:clamp(28px,4vw,56px)}img{display:block;width:100%;height:auto}.hero{min-height:78svh;display:grid;place-items:center;background:var(--main)}.hero img{width:min(74vw,980px)}.row{display:grid;gap:18px;grid-template-columns:repeat(3,minmax(0,1fr))}.tile{display:grid;grid-template:minmax(0,1fr)/minmax(0,1fr);overflow:hidden;place-items:center;aspect-ratio:1.5;padding:12%;border-radius:22px}.sw{display:grid;grid-template-columns:2.2fr 1fr 1.5fr .8fr}.sw div{min-height:300px;padding:24px;display:flex;flex-direction:column;justify-content:flex-end;font-weight:700}.ig img{border-radius:16px}.tile img{max-height:100%;object-fit:contain}.cards{display:grid;grid-template-columns:1fr 1fr;gap:18px}.cards img{border-radius:14px}.type p:first-child{font:700 clamp(54px,11vw,170px)/1 ${b.head};letter-spacing:${b.headTracking};color:var(--main)}.type p+p{margin-top:28px;font-size:clamp(22px,2.4vw,34px);max-width:24em}@media(max-width:700px){.hero{min-height:60svh}.hero img{width:86vw}.row:not(.ig .row),.cards{grid-template-columns:minmax(0,1fr)}.ig .row{grid-template-columns:repeat(2,minmax(0,1fr))}.sw{grid-template-columns:1fr 1fr}.sw div{min-height:170px}}</style></head><body>
<section class="hero"><h1 style="display:contents"><img src="logo/lockup-white.svg" alt="${esc(b.name)}, ${esc(b.line)}"></h1></section>
<section><h2>Your logo</h2><div class="row"><div class="tile" style="background:var(--soft)">${im("logo/wordmark-colour.svg")}</div><div class="tile" style="background:var(--main)">${im("logo/mark-white.svg", "width:62%")}</div><div class="tile" style="background:#fff">${im("logo/lockup-dark.svg")}</div></div></section>
<div class="sw">${Object.entries(names).map(([k, n]) => `<div style="background:${c[k]};color:${k === "main" || k === "dark" ? "#fff" : c.dark}"><span>${n}</span><span>${c[k]}</span></div>`).join("")}</div>
<section class="type"><p>Aa</p><p>${esc(b.typeNote)}</p></section>
<section style="background:#fff" class="ig"><h2>Your Instagram</h2><div class="row">${b.posts.map((_, i) => im(`instagram/post-${i + 1}.png`)).join("")}${b.stories.map((_, i) => im(`instagram/story-${i + 1}.png`)).join("")}</div></section>
<section><h2>Your card</h2><div class="cards">${im("print/card-front.png")}${im("print/card-back.png")}</div></section></body></html>`;
  fs.writeFileSync(path.join(out, "index.html"), html);
}
await browser.close(); console.log(`Done: ${path.relative(root, out)} (${jobs.length} pieces)`);
