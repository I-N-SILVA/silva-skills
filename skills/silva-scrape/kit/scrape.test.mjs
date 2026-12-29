import test from "node:test"; import assert from "node:assert/strict"; import http from "node:http"; import { spawnSync } from "node:child_process"; import { fileURLToPath } from "node:url";
import { contacts, site } from "./scrape.mjs";
const CLI = fileURLToPath(new URL("./scrape.mjs", import.meta.url));
test("finds real contacts and drops junk", () => {
  const c = contacts(`<title> A &amp; B </title><a href="tel:+44 114 496 0000">call</a> info@shop.co.uk logo@2x.png you@example.com <script>x@sentry.io a@b.co</script><a href="https://www.instagram.com/shop">i</a><a href="https://www.facebook.com/sharer?u=1">s</a>`);
  assert.equal(c.title, "A & B"); assert.deepEqual(c.emails, ["info@shop.co.uk"]); assert.deepEqual(c.phones, ["+441144960000"]); assert.deepEqual(c.socials, ["https://www.instagram.com/shop"]);
});
test("reads emails written as character codes", () => assert.deepEqual(contacts("&#104;i&#64;shop.co.uk").emails, ["hi@shop.co.uk"]));
test("follows the contact page, and stops when a site says no", async () => {
  const s = http.createServer((q, r) => { if (q.url === "/no") { r.writeHead(403); return r.end(); } r.setHeader("content-type", "text/html"); r.end(q.url === "/contact" ? "hello@shop.co.uk" : '<a href="/contact">Contact</a>'); }).listen(0);
  await new Promise((ok) => s.once("listening", ok)); const u = `http://localhost:${s.address().port}`;
  try { const r = await site(u); assert.deepEqual(r.emails, ["hello@shop.co.uk"]); assert.equal(r.pagesRead, 2); await assert.rejects(site(`${u}/no`), /said no/); } finally { s.close(); }
});
test("never spends Apify money, unknown commands fail", () => {
  assert.equal(spawnSync(process.execPath, [CLI, "town", "--engine", "apify"]).status, 1);
  assert.equal(spawnSync(process.execPath, [CLI, "nope"]).status, 1); assert.equal(spawnSync(process.execPath, [CLI, "help"]).status, 0);
});
