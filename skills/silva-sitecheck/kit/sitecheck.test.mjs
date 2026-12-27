import test from "node:test"; import assert from "node:assert/strict"; import http from "node:http";
import { check, parseRobots, allowed, report } from "./sitecheck.mjs";
const good = (b, h = "") => `<!doctype html><html lang="en"><head><title>T</title><meta name="description" content="d"><meta name="viewport" content="width=device-width">${h}</head><body><h1>Hi</h1><p>${"word ".repeat(80)}</p>${b}</body></html>`;
const hits = [];
const srv = http.createServer((q, s) => { hits.push(q.url); const base = `http://${q.headers.host}`, html = (b) => { s.setHeader("content-type", "text/html"); s.end(b); };
  if (q.url === "/robots.txt") { s.setHeader("content-type", "text/plain"); return s.end("User-agent: *\nDisallow: /private\n\nUser-agent: OAI-SearchBot\nUser-agent: GPTBot\nDisallow: /\n"); }
  if (q.url === "/") return html(good('<a href="/no-og">a</a><a href="/hop1">b</a><a href="/gone">c</a><a href="/private/x">d</a><a href="/refuses">e</a>', `<link rel="canonical" href="https://other.example/"><meta property="og:image" content="/pic.jpg">`));
  if (q.url === "/no-og") return html(good("", `<link rel="canonical" href="${base}/no-og">`));
  if (q.url === "/hop1" || q.url === "/hop2") { s.statusCode = 301; s.setHeader("location", q.url === "/hop1" ? "/hop2" : "/end"); return s.end(); }
  if (q.url === "/end") return html(good("", `<link rel="canonical" href="${base}/end"><meta property="og:image" content="${base}/p.jpg">`));
  s.statusCode = q.url === "/refuses" ? 403 : 404; s.end(); });
test("finds each planted fault, and only those", async () => {
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  try {
    const r = await check(`http://127.0.0.1:${srv.address().port}/`, { delay: 0 }), has = (re, w) => r.issues.some((i) => re.test(i.what) && (!w || i.where === w));
    assert.ok(has(/Canonical points at another site/, "/")); assert.ok(has(/Share image is a relative/, "/")); assert.ok(has(/No share image/, "/no-og"));
    assert.ok(has(/2 redirects/)); assert.ok(has(/Broken link \(404\).*gone/)); assert.ok(has(/blocked: OAI-SearchBot$/));
    assert.ok(!hits.some((h) => h.startsWith("/private")), "robots.txt obeyed"); assert.ok(!has(/Broken link.*refuses/)); assert.equal(r.linksUnknown.length, 1);
    assert.ok(!has(/No share image/, "/end")); assert.ok(!has(/No page title|viewport/)); assert.deepEqual(r.trainingBotsBlocked, ["GPTBot"]);
  } finally { srv.close(); srv.closeAllConnections(); }
});
test("robots: the longest rule wins and a bot's own group replaces *", () => {
  const g = parseRobots("User-agent: *\nDisallow: /\n\nUser-agent: Bingbot\nDisallow: /a\nAllow: /a/b\n");
  assert.equal(allowed(g, "Googlebot", "/x"), false); assert.equal(allowed(g, "Bingbot", "/x"), true); assert.equal(allowed(g, "Bingbot", "/a/b/c"), true); assert.equal(allowed(g, "Bingbot", "/a/c"), false);
});
test("a site we can't reach is never reported as bad", async () => { const r = await check("http://127.0.0.1:1/"); assert.equal(r.reached, false); assert.match(report(r), /COULD NOT CHECK/); });
test("runs when called through a symlinked folder", async () => {
  const { spawnSync } = await import("node:child_process"), fs = await import("node:fs"), os = await import("node:os"), path = await import("node:path"), { fileURLToPath } = await import("node:url");
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "link-")), l = path.join(d, "kit"); fs.symlinkSync(path.dirname(fileURLToPath(import.meta.url)), l);
  try { const r = spawnSync(process.execPath, [path.join(l, "sitecheck.mjs")], { encoding: "utf8" }); assert.equal(r.status, 1); assert.match(r.stderr, /usage/); } finally { fs.rmSync(d, { recursive: true }); }
});
