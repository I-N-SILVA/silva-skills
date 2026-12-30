#!/usr/bin/env node
// Render a card that is designed as a web page, then prove it at the sizes people really see it.
//
//   node card.mjs card.html --out og.jpg                      a card you wrote as HTML (1200x630)
//   node card.mjs https://site.com --css card.css --out og.jpg   the real page, rearranged into a card
//   node card.mjs --proof og.jpg                              only the proof sheet
//
// Writes og.jpg (kept under 300 KB) and og.proof.png. LOOK at the proof before shipping: if the line
// can't be read in the small LinkedIn and WhatsApp boxes, the card has failed.
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const CHROME = process.env.CHROME_PATH || ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Chromium.app/Contents/MacOS/Chromium", "/usr/bin/google-chrome", "/usr/bin/chromium"].find((p) => fs.existsSync(p));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** One page in a throwaway headless Chrome, spoken to directly. No npm packages. */
export async function shoot(url, { w = 1200, h = 630, css = "", js = "", settle = 1200, type = "png", quality } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "og-"));
  const chrome = spawn(CHROME, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${dir}`, "--no-first-run", "--hide-scrollbars", "--allow-file-access-from-files", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  try {
    const port = await new Promise((ok, no) => { let s = ""; const t = setTimeout(() => no(Error("Chrome did not start")), 15000); chrome.stderr.on("data", (d) => { s += d; const m = s.match(/127\.0\.0\.1:(\d+)/); if (m) { clearTimeout(t); ok(m[1]); } }); });
    const tab = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page");
    const ws = new WebSocket(tab.webSocketDebuggerUrl);
    await new Promise((r) => ws.addEventListener("open", r, { once: true }));
    let id = 0; const open = new Map(); let loaded = () => {};
    ws.addEventListener("message", (e) => { const m = JSON.parse(e.data); if (m.id) { open.get(m.id)?.(m); open.delete(m.id); } else if (m.method === "Page.loadEventFired") loaded(); });
    const send = (method, params = {}) => new Promise((ok, no) => { const n = ++id; open.set(n, (m) => (m.error ? no(Error(m.error.message)) : ok(m.result))); ws.send(JSON.stringify({ id: n, method, params })); });
    await send("Page.enable");
    await send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
    const done = new Promise((r) => { loaded = r; });
    await send("Page.navigate", { url });
    await Promise.race([done, wait(20000)]);
    if (css) await send("Runtime.evaluate", { expression: `document.head.append(Object.assign(document.createElement("style"),{textContent:${JSON.stringify(css)}}))` });
    if (js) await send("Runtime.evaluate", { expression: js, awaitPromise: true });
    await send("Runtime.evaluate", { expression: "document.fonts.ready.then(()=>Promise.all([...document.images].filter(i=>i.loading!=='lazy').map(i=>i.decode().catch(()=>{}))))", awaitPromise: true });
    await wait(settle);
    const { data } = await send("Page.captureScreenshot", { format: type, ...(quality ? { quality } : {}) });
    ws.close();
    return Buffer.from(data, "base64");
  } finally {
    chrome.kill(); await wait(200);
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
  }
}

export async function proof(card, out, { title = "Your page title goes here", site = "example.com" } = {}) {
  const src = `data:image/${/png$/.test(card) ? "png" : "jpeg"};base64,${fs.readFileSync(card).toString("base64")}`;
  const box = (name, w, h, extra = "") => `<figure style="width:${w}px"><img src="${src}" style="width:${w}px;height:${h}px;${extra}"><figcaption>${name}</figcaption></figure>`;
  const html = `<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:28px;background:#f3f2ef;font:15px/1.3 system-ui;color:#222}main{display:flex;flex-wrap:wrap;gap:30px;align-items:flex-start}figure{margin:0}img{display:block;object-fit:cover;background:#ddd}figcaption{margin-top:6px;color:#555}.row{display:flex;gap:12px;align-items:center;width:420px;padding:10px;background:#fff;border-radius:10px;box-sizing:border-box}.row img{flex:none;border-radius:6px}.row b{display:block}.dark{background:#1b2733;color:#fff}</style><main>
${box("LinkedIn and Facebook, full width on a laptop", 552, 289)}${box("X and iMessage", 420, 220, "border-radius:16px")}
<div><div class="row"><img src="${src}" style="width:128px;height:72px"><span><b>${title}</b>${site}</span></div><p>LinkedIn, small link card</p>
<div class="row" style="background:#d9fdd3"><img src="${src}" style="width:84px;height:84px"><span><b>${title}</b>${site}</span></div><p>WhatsApp, square cut from the middle</p>
<div class="row dark"><img src="${src}" style="width:200px;height:105px"><span><b>${title}</b>${site}</span></div><p>Slack and Discord, dark</p></div>
${box("On a phone feed", 343, 180)}</main>`;
  const f = path.join(os.tmpdir(), `og-proof-${process.pid}.html`);
  fs.writeFileSync(f, html);
  fs.writeFileSync(out, await shoot(pathToFileURL(f).href, { w: 1120, h: 660, settle: 200 }));
  fs.rmSync(f);
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf("--" + n); return i > -1 ? args.splice(i, 2)[1] : d; };
  const only = opt("proof"), out = opt("out", "og.jpg"), css = opt("css"), js = opt("js"), title = opt("title"), site = opt("site"), settle = +opt("settle", 1200), src = args[0];
  const sheet = (f) => f.replace(/\.\w+$/, "") + ".proof.png";
  if (only) { await proof(only, sheet(only), { title, site }); console.log(sheet(only)); process.exit(0); }
  if (!src) { console.error("node card.mjs card.html|https://... [--css f] [--js f] --out og.jpg"); process.exit(2); }
  const url = /^https?:/.test(src) ? src : pathToFileURL(path.resolve(src)).href;
  const opts = { css: css ? fs.readFileSync(css, "utf8") : "", js: js ? fs.readFileSync(js, "utf8") : "", settle };
  for (const quality of [92, 86, 80, 72]) {
    const b = await shoot(url, { ...opts, type: "jpeg", quality });
    fs.writeFileSync(out, b);
    if (b.length < 300 * 1024) break;
  }
  await proof(out, sheet(out), { title, site });
  console.log(`${out} ${Math.round(fs.statSync(out).size / 1024)} KB\n${sheet(out)}  <- look at this one`);
}
