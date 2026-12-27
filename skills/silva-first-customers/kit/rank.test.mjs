import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
import { rank, csv, same } from "./rank.mjs";
const list = JSON.parse(readFileSync(new URL("./example.json", import.meta.url))), r = rank(list, { today: "2026-12-27" }), why = (n, x = r) => x.out.find((o) => o.name.startsWith(n))?.why || "";
test("fictional set: two kept, duplicate, weak fit and under 18s left out", () => { assert.deepEqual(r.kept.map((k) => k.name), ["Cedar Circle Sound Studio", "Northfield Athletic FC"]); assert.match(why("Cedar Circel"), /same business/); assert.match(why("Elm"), /under 50/); assert.match(why("Brookvale"), /under 18/); });
test("no date caps timing and says so", () => { const n = r.kept[1]; assert.equal(n.scores.timing, 2); assert.match(n.notes.join(), /no date/); });
test("no link, unopened source and old signals never make the list", () => { const p = list[0]; assert.match(why("Cedar", rank([{ ...p, signalUrl: "" }])), /guess/); assert.match(why("Cedar", rank([{ ...p, opened: false }])), /never opened/); assert.match(why("Cedar", rank([{ ...p, signalDate: "2026-01-01" }], { today: "2026-12-27", days: 90 })), /days old/); });
test("already contacted stays out", () => assert.match(why("Cedar", rank([list[0]], { today: "2026-12-27", seen: [{ name: "cedar circle sound studio", town: "Leeds" }] })), /already/));
test("same name in another town is another customer", () => assert.equal(same({ name: "Bella Hair Salon", town: "Leeds" }, { name: "Bella Hair Salon", town: "York" }), false));
test("CSV can't smuggle a formula", () => assert.ok(csv([{ ...r.kept[0], name: "=HYPERLINK(1)" }]).includes(`"'=HYPERLINK(1)"`)));
test("runs when called through a symlinked folder", async () => {
  const { spawnSync } = await import("node:child_process"), fs = await import("node:fs"), os = await import("node:os"), path = await import("node:path"), { fileURLToPath } = await import("node:url");
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "link-")), l = path.join(d, "kit"); fs.symlinkSync(path.dirname(fileURLToPath(import.meta.url)), l);
  try { const r = spawnSync(process.execPath, [path.join(l, "rank.mjs")], { encoding: "utf8" }); assert.equal(r.status, 1); assert.match(r.stderr, /usage/); } finally { fs.rmSync(d, { recursive: true }); }
});
