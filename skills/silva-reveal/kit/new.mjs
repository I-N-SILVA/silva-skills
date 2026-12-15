#!/usr/bin/env node
// Scaffold a self-contained reveal project: the folder can be zipped, deployed or opened on its own.
//
//   node new.mjs ~/Projects/reveals/plyaz-partners --brand plyaz --title "PLYAZ for partners"
//
// Writes: reveal.html (from template), BRIEF.md, STORY.md, reveal-kit/ (runtime, base css, brand css + fonts).
// Brands: iamnsilva, plyaz, or a path to your own brand css (copy brands/iamnsilva.css and edit the tokens).
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync, copyFileSync, readdirSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
import { args } from "./lib/browser.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const SKILL = resolve(HERE, "..");
const a = args(process.argv.slice(2));
const dir = a._[0] && resolve(a._[0]);
if (!dir) { console.error('usage: new.mjs <dir> [--brand iamnsilva|plyaz|path.css] [--title "..."]'); process.exit(2); }
if (existsSync(join(dir, "reveal.html"))) { console.error(`${dir}/reveal.html exists; not overwriting.`); process.exit(1); }

const brand = a.brand && a.brand !== true ? String(a.brand) : "iamnsilva";
const brandCss = existsSync(join(HERE, "brands", `${brand}.css`)) ? join(HERE, "brands", `${brand}.css`) : resolve(brand);
if (!existsSync(brandCss)) { console.error(`brand not found: ${brand}`); process.exit(1); }

const kit = join(dir, "reveal-kit");
mkdirSync(join(kit, "fonts"), { recursive: true });
copyFileSync(join(HERE, "runtime.js"), join(kit, "runtime.js"));
copyFileSync(join(HERE, "reveal.css"), join(kit, "reveal.css"));
copyFileSync(brandCss, join(kit, "brand.css"));

// Copy only the fonts the brand file references. Licensed fonts that cannot live in the repo are pulled
// from where they are installed on this machine.
const css = readFileSync(brandCss, "utf8");
const LOCAL = [join(HERE, "brands", "fonts"), join(homedir(), ".claude/skills/plyaz-design/assets/fonts")];
const missing = [];
for (const [, f] of css.matchAll(/url\("fonts\/([^"]+)"\)/g)) {
  const src = LOCAL.map((d) => join(d, f)).find(existsSync);
  if (src) copyFileSync(src, join(kit, "fonts", f)); else missing.push(f);
}

const title = a.title && a.title !== true ? String(a.title) : basename(dir);
writeFileSync(join(dir, "reveal.html"), readFileSync(join(SKILL, "template", "reveal.html"), "utf8").replace("{{TITLE}}", title));
for (const f of ["BRIEF.md", "STORY.md"]) cpSync(join(SKILL, "template", f), join(dir, f));

console.log(`reveal project: ${dir}
  brand   ${brand}${missing.length ? `  (MISSING fonts: ${missing.join(", ")}; check.mjs will fail until they are in reveal-kit/fonts)` : ""}
  next    fill BRIEF.md, then STORY.md, then reveal.html
  look    node ${join(HERE, "check.mjs")} ${join(dir, "reveal.html")} --format all
  render  node ${join(HERE, "render.mjs")} ${join(dir, "reveal.html")} --format all --poster <s>
  present open ${join(dir, "reveal.html")}   (space, arrows, R, F)`);
