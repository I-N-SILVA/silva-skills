#!/usr/bin/env node
// Scaffold a new silva-skill and register it. Zero deps.
//
//   node forge-skill.mjs --name silva-foo --category build \
//     --blurb "One dense sentence." --description "Trigger-rich frontmatter description." \
//     [--adapted-from "Client X build (2026-07-28)"] [--pairs a,b,c] [--kit] [--force]
//     [--root /path/to/silva-skills]
//
// Writes skills/<name>/SKILL.md, optionally scripts/run.mjs, and adds or updates the
// registry.json entry in place. Refuses to clobber unless --force.

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const VALID_CATEGORIES = ["build", "plan", "test", "ship", "demo", "research", "design", "ops"];

function parseArgs(argv) {
  const out = { pairs: [], kit: false, force: false, entryOnly: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--kit") out.kit = true;
    else if (a === "--force") out.force = true;
    else if (a === "--entry-only") out.entryOnly = true;
    else if (a.startsWith("--")) {
      const key = a.slice(2).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
      const val = argv[++i];
      if (val === undefined || val.startsWith("--")) fail(`--${a.slice(2)} needs a value`);
      out[key] = val;
    }
  }
  if (typeof out.pairs === "string") out.pairs = out.pairs.split(",").map((s) => s.trim()).filter(Boolean);
  return out;
}

function fail(msg) {
  console.error(`\n  x ${msg}\n`);
  process.exit(1);
}

// Walk up from this script looking for registry.json, so the forge works whether it is run
// from the repo or from an installed copy under ~/.claude/skills.
function findRoot(explicit) {
  if (explicit) {
    if (!existsSync(join(explicit, "registry.json"))) fail(`no registry.json at ${explicit}`);
    return resolve(explicit);
  }
  let dir = HERE;
  for (let i = 0; i < 6; i++) {
    if (existsSync(join(dir, "registry.json"))) return dir;
    dir = dirname(dir);
  }
  fail("could not find registry.json. Pass --root /path/to/silva-skills");
}

const EM_DASH = /[—–]/;

function skillTemplate({ name, description, blurb, adaptedFrom, pairs }) {
  const title = name.replace(/^silva-/, "");
  return `---
name: ${name}
description: ${description}
---

# ${name}

Read \`CONVENTIONS.md\` first. You are Rex.

${blurb}

${adaptedFrom ? `Adapted from ${adaptedFrom}.\n` : ""}
## The core trick

<The non-obvious thing you had to discover. Code block. This is why the file exists.
If this section is empty, delete the skill.>

\`\`\`bash
# the command or the snippet
\`\`\`

## Run it

\`\`\`bash
node scripts/run.mjs --help
\`\`\`

## Wire it in

<What the caller does with the output. Show the shape of the data.>

## Gotchas

1. <A failure you actually hit, and the fix.>
2. <Another one.>

## The ladder

When the base case is not enough:

1. <Next escalation, with its cost.>
2. <The paid or official path.>

## Pairs with

${pairs.length ? pairs.map((p) => `- \`${p}\``).join("\n") : "- <sibling skill>"}

## Done looks like

- <Concrete, checkable verification. Not "it works".>
- ${title} verified by running it, not by reading it.
`;
}

const KIT_STUB = `#!/usr/bin/env node
// <what this does>. Zero deps.
//
//   node run.mjs --in <path> --out <path>

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) continue;
    const key = a.slice(2).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    const val = argv[i + 1];
    if (val === undefined || val.startsWith("--")) { out[key] = true; continue; }
    out[key] = val; i++;
  }
  return out;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log("usage: node run.mjs --in <path> --out <path>");
    process.exit(0);
  }
  // do the work
  console.log("ok");
}

main().catch((err) => {
  console.error(\`\\n  x \${err.message}\\n\`);
  process.exit(1);
});
`;

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || !args.name) {
    console.log(`
  forge-skill.mjs - scaffold a silva-skill and register it

  required: --name --category --blurb --description
  optional: --adapted-from --pairs a,b,c --kit --force --root <dir>
  categories: ${VALID_CATEGORIES.join(", ")}
`);
    process.exit(args.name ? 0 : 1);
  }

  const { name, category, blurb, description } = args;
  if (!/^silva-[a-z0-9-]+$/.test(name)) fail(`name must match silva-[a-z0-9-]+, got "${name}"`);
  if (!category) fail("--category is required");
  if (!VALID_CATEGORIES.includes(category)) fail(`--category must be one of: ${VALID_CATEGORIES.join(", ")}`);
  if (!blurb) fail("--blurb is required (one dense sentence for the registry listing)");
  // description only feeds the generated SKILL.md frontmatter, so --entry-only does not need it.
  if (!description && !args.entryOnly) fail("--description is required (this is what makes the skill trigger)");
  if (description && description.length > 1024) fail(`--description is ${description.length} chars, spec limit is 1024`);
  for (const [label, text] of [["blurb", blurb], ["description", description]]) {
    if (text && EM_DASH.test(text)) fail(`house rule: no em dashes. Found one in --${label}`);
  }

  const root = findRoot(args.root);
  const skillDir = join(root, "skills", name);

  // --entry-only registers a skill whose SKILL.md is already written. Without this the only
  // way to close registry drift was --force, which overwrites the body with the template, so
  // the hard rule was unenforceable in practice on any skill that already existed.
  if (args.entryOnly) {
    if (!existsSync(join(skillDir, "SKILL.md"))) fail(`--entry-only needs skills/${name}/SKILL.md to exist`);
    console.log(`  = skills/${name}/SKILL.md (left untouched)`);
  } else {
    if (existsSync(skillDir) && !args.force) {
      fail(`${name} already exists. Pass --entry-only to just register it, or --force to overwrite the body.`);
    }
    mkdirSync(skillDir, { recursive: true });
    writeFileSync(
      join(skillDir, "SKILL.md"),
      skillTemplate({ name, description, blurb, adaptedFrom: args.adaptedFrom, pairs: args.pairs })
    );
    console.log(`  + skills/${name}/SKILL.md`);

    if (args.kit) {
      mkdirSync(join(skillDir, "scripts"), { recursive: true });
      writeFileSync(join(skillDir, "scripts", "run.mjs"), KIT_STUB);
      console.log(`  + skills/${name}/scripts/run.mjs`);
    }
  }

  // Registry: update in place if present, else append. Key order matches the existing entries.
  const registryPath = join(root, "registry.json");
  const registry = JSON.parse(readFileSync(registryPath, "utf8"));
  const idx = registry.skills.findIndex((s) => s.name === name);
  const prev = idx >= 0 ? registry.skills[idx] : {};
  const entry = {
    name,
    category,
    adaptedFrom: args.adaptedFrom ?? prev.adaptedFrom ?? "original",
    blurb,
    pairsWith: args.pairs.length ? args.pairs : prev.pairsWith ?? [],
  };
  // Proof of use. Carried forward on re-register so editing a blurb never silently resets a
  // skill's verification status. Stamped by `lint-skill.mjs --stamp-verified`, never here.
  if (args.verifiedBy || prev.verifiedBy) entry.verifiedBy = args.verifiedBy ?? prev.verifiedBy;
  if (args.lastVerified || prev.lastVerified) entry.lastVerified = args.lastVerified ?? prev.lastVerified;
  if (idx >= 0) {
    registry.skills[idx] = entry;
    console.log(`  ~ registry.json (updated ${name})`);
  } else {
    registry.skills.push(entry);
    console.log(`  + registry.json (added ${name}, now ${registry.skills.length} skills)`);
  }
  writeFileSync(registryPath, JSON.stringify(registry, null, 2) + "\n");

  console.log(`
  Next:
    1. Write the body. The template is a skeleton, not the thinking.
    2. node scripts/lint-skill.mjs ${name}
    3. node install.mjs add ${name}
    4. Restart Claude Code and prove the trigger fires from a sloppy phrase.
`);
}

main();
