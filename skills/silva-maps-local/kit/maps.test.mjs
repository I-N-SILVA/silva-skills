import test from "node:test"; import assert from "node:assert/strict";
import { toLead, dedupe } from "./maps.mjs";
test("a Google search link is not a website", () => assert.equal(toLead({ title: "A", web_site: "https://www.google.com/search?q=a" }).website, ""));
test("placeholder emails are dropped, real ones kept", () => assert.deepEqual(toLead({ emails: ["example@gmail.com", "you@site.com", "a@example.com", "logo@2x.png", "info@shop.co.uk"] }).emails, ["example@gmail.com", "info@shop.co.uk"].slice(1)));
test("closed places and repeats go", () => assert.equal(dedupe([{ name: "A", phone: "1", placeId: "p" }, { name: "A", phone: "1", placeId: "p" }, { name: "B", phone: "", closed: true }, { name: "C", phone: "" }]).length, 2));
