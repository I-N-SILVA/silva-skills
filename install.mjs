#!/usr/bin/env node
// silva-skills installer. Copies a skill from this registry into an agent skills dir, bundling
// the shared CONVENTIONS.md so the skill stays self-contained (the spice travels with it).
//
// For the standard, public path use the skills.sh CLI instead, which works for anyone:
//   npx skills add I-N-SILVA/silva-skills --skill silva-grill
// This installer exists for the one thing that CLI cannot do: bundle CONVENTIONS.md into each
// installed skill, and install a whole profile in one shot.
//
//   node install.mjs list                        # show available skills + profiles
//   node install.mjs add <name> [more...]        # into ./.claude/skills (this project)
//   node install.mjs add <name> --global         # into ~/.claude/skills (every session)
//   node install.mjs add --profile ship          # install a whole lane
//   node install.mjs cost                        # what your installed set costs in context
//   node install.mjs add <name> --from <url>     # install from a hosted r/ endpoint (no clone)
//
// Scope note: project-scoped is the DEFAULT and global is opt-in, which is the reverse of how
// this used to work. Every globally installed skill spends the session's skill-listing budget on
// its description whether or not it ever fires, so a big global set makes every session worse.
// Install globally only what genuinely fires on any repo (the `core` profile).
//
import { readFileSync, mkdirSync, cpSync, copyFileSync, existsSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";

const ROOT = dirname(fileURLToPath(import.meta.url));
const registry = JSON.parse(readFileSync(join(ROOT, "registry.json"), "utf8"));
const [cmd, ...rest] = process.argv.slice(2);

const flagValue = (flag) => {
  const i = rest.indexOf(flag);
  return i >= 0 && rest[i + 1] && !rest[i + 1].startsWith("--") ? rest[i + 1] : undefined;
};

const fromUrl = flagValue("--from");
const profileName = flagValue("--profile");
const valueFlags = new Set(["--from", "--profile"]);
// Positional skill names: drop flags and any value that follows a value-taking flag.
const names = rest.filter(
  (a, i) => !a.startsWith("--") && !(i > 0 && valueFlags.has(rest[i - 1]))
);

const global = rest.includes("--global") || rest.includes("-g");
const dest = global
  ? join(homedir(), ".claude", "skills")
  : join(process.cwd(), ".claude", "skills");

// Rough token estimate. Descriptions are the part loaded into EVERY session (the skill listing);
// bodies only load when a skill actually fires. 1 token per 4 chars is the usual English rule.
const tokens = (chars) => Math.round(chars / 4);

// Descriptions come in three YAML shapes: inline, folded (>) and literal (|). All three cost the
// same resident tokens. Reading only the first line under-reports block-form skills (which are
// exactly the long ones), and reading to end-of-frontmatter over-reports by swallowing later keys.
function skillDescription(src) {
  const fm = src.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? src;
  const line = fm.match(/^description:(.*)$/m);
  if (!line) return "";
  const value = line[1].trim();
  if (value && !/^[>|][-+]?\d*$/.test(value)) return value;
  const after = fm.slice(fm.indexOf(line[0]) + line[0].length + 1);
  const body = [];
  for (const l of after.split("\n")) {
    if (l.trim() === "") { body.push(""); continue; }
    if (!/^[ \t]/.test(l)) break; // dedent ends the block
    body.push(l.trim());
  }
  return body.join(" ").replace(/\s+/g, " ").trim();
}


function resolveProfile(name) {
  const profile = registry.profiles?.[name];
  if (!profile) {
    const known = Object.keys(registry.profiles ?? {}).join(", ");
    console.error(`\n  x unknown profile: ${name}\n    known profiles: ${known}\n`);
    process.exit(1);
  }
  const missing = profile.skills.filter((n) => !existsSync(join(ROOT, "skills", n)));
  const present = profile.skills.filter((n) => existsSync(join(ROOT, "skills", n)));
  if (missing.length) {
    console.log(`  ! profile "${name}" references skills not built yet, skipping: ${missing.join(", ")}`);
  }
  return present;
}

function list() {
  console.log(`\nsilva-skills v${registry.version} - ${registry.skills.length} skills\n`);
  for (const s of registry.skills) {
    const stamp = s.lastVerified ? `verified ${s.lastVerified}` : "unverified";
    console.log(`  ${s.name.padEnd(24)} [${stamp}]`);
    console.log(`  ${" ".repeat(24)} ${s.blurb.slice(0, 96)}${s.blurb.length > 96 ? "..." : ""}`);
  }
  console.log(`\nProfiles (install a lane, not the whole registry):\n`);
  for (const [name, p] of Object.entries(registry.profiles ?? {})) {
    const built = p.skills.filter((n) => existsSync(join(ROOT, "skills", n)));
    console.log(`  --profile ${name.padEnd(10)} ${p.blurb}`);
    console.log(`  ${" ".repeat(20)} ${built.join(", ")}`);
  }
  console.log(`\nadapted, reskinned, and wired to your workflows. See CONVENTIONS.md.\n`);
}

// What the installed set costs in permanent context. Every installed skill's description sits in
// the session's skill listing whether or not it fires, so this is the number that matters.
function cost() {
  const scopes = [
    ["global", join(homedir(), ".claude", "skills")],
    ["project", join(process.cwd(), ".claude", "skills")],
  ];
  let grand = 0;
  for (const [label, dir] of scopes) {
    if (!existsSync(dir)) {
      console.log(`\n  ${label}: none installed (${dir.replace(homedir(), "~")})`);
      continue;
    }
    const rows = [];
    const broken = [];
    for (const name of readdirSync(dir)) {
      const entry = join(dir, name);
      const skillFile = join(entry, "SKILL.md");
      // The skills.sh CLI symlinks rather than copies by default, so an uninstalled or moved
      // source leaves a dangling link here. statSync throws on those, and a broken skill is
      // worth reporting anyway: it is listing cost with nothing behind it.
      try {
        if (!statSync(entry).isDirectory()) continue;
      } catch {
        broken.push(name);
        continue;
      }
      if (!existsSync(skillFile)) {
        broken.push(name);
        continue;
      }
      const src = readFileSync(skillFile, "utf8");
      const desc = skillDescription(src);
      rows.push([name, tokens(desc.length), tokens(src.length)]);
    }
    rows.sort((a, b) => b[1] - a[1]);
    const listed = rows.reduce((n, r) => n + r[1], 0);
    grand += listed;
    console.log(`\n  ${label} (${dir.replace(homedir(), "~")}) - ${rows.length} skills`);
    console.log(`  ${"skill".padEnd(26)} ${"listing".padStart(8)} ${"body".padStart(8)}`);
    for (const [name, d, b] of rows) {
      console.log(`  ${name.padEnd(26)} ${String(d).padStart(8)} ${String(b).padStart(8)}`);
    }
    console.log(`  ${"".padEnd(26)} ${String(listed).padStart(8)} tokens always resident`);
    if (broken.length) {
      console.log(`\n  x ${broken.length} broken install(s) in ${label}: ${broken.join(", ")}`);
      console.log(`    Dangling symlink or no SKILL.md. Remove them: npx skills remove <name>`);
    }
  }
  // Claude Code budgets roughly 1% of the context window for the skill listing. Past it,
  // listings get truncated and skills silently stop triggering. The window matters a lot: the
  // same installed set is 2x over budget on a 200k session and comfortable on a 1M one, so
  // report against the window you actually run.
  const window = Number(flagValue("--window") ?? 200_000);
  const BUDGET = Math.round(window * 0.01);
  console.log(`\n  total always-resident: ${grand} tokens`);
  console.log(`  skill-listing budget:  ~${BUDGET} tokens (1% of a ${Math.round(window / 1000)}k window)`);
  if (grand > BUDGET) {
    console.log(`  x OVER BUDGET by ${grand - BUDGET}. Listings get truncated and skills stop firing.`);
    console.log(`    Move project-specific skills out of global: node install.mjs add <name> (no --global)`);
    console.log(`    On a 1M-context session instead: node install.mjs cost --window 1000000`);
  } else {
    console.log(`  o within budget (${Math.round((grand / BUDGET) * 100)}% used)`);
  }
  console.log();
}

function add(targets) {
  if (targets.includes("all")) {
    console.error(`
  x "add all" is gone on purpose.

    Installing every skill globally spends your whole skill-listing budget on descriptions
    the session will never use, which degrades every session. Install a lane instead:

${Object.entries(registry.profiles ?? {})
  .map(([n, p]) => `      node install.mjs add --profile ${n.padEnd(9)} # ${p.blurb}`)
  .join("\n")}

    Check what you are already paying: node install.mjs cost
`);
    process.exit(1);
  }

  mkdirSync(dest, { recursive: true });
  let installed = 0;
  let listingTokens = 0;
  for (const name of targets) {
    const src = join(ROOT, "skills", name);
    if (!existsSync(src)) {
      console.error(`  x unknown skill: ${name}`);
      continue;
    }
    const out = join(dest, name);
    cpSync(src, out, { recursive: true });
    copyFileSync(join(ROOT, "CONVENTIONS.md"), join(out, "CONVENTIONS.md")); // spice travels with it
    const desc = skillDescription(readFileSync(join(src, "SKILL.md"), "utf8"));
    listingTokens += tokens(desc.length);
    installed++;
    console.log(`  o ${name} -> ${out.replace(homedir(), "~")}`);
  }
  if (!installed) process.exit(1);
  console.log(
    `\n  ${installed} skill(s) installed ${global ? "GLOBALLY (every session pays for these)" : "into this project only"}.`
  );
  console.log(`  ~${listingTokens} tokens added to the skill listing. Audit the total: node install.mjs cost`);
  console.log(`  Restart Claude Code (or reload skills) to pick them up.\n`);
}

// Remote install from a hosted r/ endpoint. Fetches r/<name>.json, writes the
// files, and drops CONVENTIONS.md alongside so the spice travels.
async function addFromUrl(targets, base) {
  const root = base.replace(/\/+$/, "");
  const index = await (await fetch(`${root}/index.json`)).json();
  const conventions = index.conventionsContent ?? "";

  let wanted = targets;
  if (profileName) {
    const profile = index.profiles?.[profileName];
    if (!profile) {
      console.error(`\n  x unknown profile "${profileName}" at ${root}\n`);
      process.exit(1);
    }
    wanted = profile.skills.filter((n) => index.skills.some((s) => s.name === n));
  }
  if (targets.includes("all")) {
    console.error(`\n  x "add all" is gone on purpose. Use --profile <name>.\n`);
    process.exit(1);
  }
  if (!wanted.length) {
    console.error(`\n  x nothing to install. Pass skill names or --profile <name>.\n`);
    process.exit(1);
  }

  mkdirSync(dest, { recursive: true });
  for (const name of wanted) {
    const res = await fetch(`${root}/${name}.json`);
    if (!res.ok) {
      console.error(`  x unknown skill at ${root}: ${name}`);
      continue;
    }
    const payload = await res.json();
    const out = join(dest, name);
    for (const file of payload.files) {
      const abs = join(out, file.path);
      mkdirSync(dirname(abs), { recursive: true });
      writeFileSync(abs, file.content);
    }
    if (conventions) writeFileSync(join(out, "CONVENTIONS.md"), conventions);
    console.log(`  o ${name} (${payload.fileCount} files) -> ${out.replace(homedir(), "~")}`);
  }
  console.log(`\n  Restart Claude Code (or reload skills) to pick them up.\n`);
}

const USAGE = `
Usage:
  node install.mjs list
  node install.mjs cost
  node install.mjs add <name> [more...]        # project-scoped (default)
  node install.mjs add <name> --global         # every session pays for it
  node install.mjs add --profile <name>        # ${Object.keys(registry.profiles ?? {}).join(" | ")}
  node install.mjs add <name> --from <url>

Public path (works for anyone, no clone):
  npx skills add I-N-SILVA/silva-skills --skill <name>
`;

if (cmd === "list") list();
else if (cmd === "cost") cost();
else if (cmd === "add" && fromUrl) await addFromUrl(names, fromUrl);
else if (cmd === "add" && profileName) add(resolveProfile(profileName));
else if (cmd === "add" && names.length) add(names);
else {
  console.log(USAGE);
  process.exit(names.length ? 0 : 1);
}
