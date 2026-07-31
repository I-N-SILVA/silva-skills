#!/usr/bin/env node
// build-registry-json. Emits a static HTTP-installable endpoint for the
// registry: r/index.json (catalogue) + r/<name>.json (full skill payload with
// file contents). Host the r/ folder on any static host (Vercel) and projects
// install a skill straight from the URL. Mirrors how studio-ui ships public/r/.
//
//   node scripts/build-registry-json.mjs
//
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { join, dirname, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const registry = JSON.parse(readFileSync(join(ROOT, "registry.json"), "utf8"));
const OUT = join(ROOT, "r");
mkdirSync(OUT, { recursive: true });

// Only text we want to ship. Skip build output / deps / lockfiles.
const TEXT = /\.(ts|tsx|mjs|js|json|md|tmpl|yaml|yml|css)$/;
const SKIP_DIR = new Set(["node_modules", "dist", ".turbo", ".git"]);
const MAX_BYTES = 256 * 1024;

function walk(dir, base, acc) {
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIR.has(entry)) continue;
    const abs = join(dir, entry);
    const st = statSync(abs);
    if (st.isDirectory()) walk(abs, base, acc);
    else if (TEXT.test(entry) && st.size <= MAX_BYTES) {
      acc.push({ path: relative(base, abs), content: readFileSync(abs, "utf8") });
    }
  }
  return acc;
}

// profiles must ship in the index, or `install.mjs add --profile x --from <url>` has nothing to
// resolve against and the remote path silently loses the lanes.
const index = {
  name: registry.name,
  version: registry.version,
  conventions: "CONVENTIONS.md",
  profiles: registry.profiles ?? {},
  skills: [],
};

for (const skill of registry.skills) {
  const dir = join(ROOT, "skills", skill.name);
  let files;
  try {
    files = walk(dir, dir, []);
  } catch {
    console.error(`skip ${skill.name}: folder missing`);
    continue;
  }
  const payload = {
    name: skill.name,
    category: skill.category,
    blurb: skill.blurb,
    adaptedFrom: skill.adaptedFrom,
    pairsWith: skill.pairsWith ?? [],
    lastVerified: skill.lastVerified ?? null,
    verifiedBy: skill.verifiedBy ?? null,
    fileCount: files.length,
    files,
  };
  writeFileSync(join(OUT, `${skill.name}.json`), JSON.stringify(payload, null, 2));
  index.skills.push({ name: skill.name, category: skill.category, blurb: skill.blurb, lastVerified: skill.lastVerified ?? null, fileCount: files.length, url: `r/${skill.name}.json` });
}

// CONVENTIONS travels too, so remote installs stay self-contained.
index.conventionsContent = readFileSync(join(ROOT, "CONVENTIONS.md"), "utf8");
writeFileSync(join(OUT, "index.json"), JSON.stringify(index, null, 2));

console.log(`Built r/index.json + ${index.skills.length} skill payloads into r/`);
