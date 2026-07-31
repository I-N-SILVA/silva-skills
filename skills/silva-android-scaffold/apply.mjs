#!/usr/bin/env node
// silva-android-scaffold: clone the bundled Loo Pigeon template into a new app,
// rebranded to a new package id and display name so it compiles under its own namespace.
//
//   node apply.mjs --dest ~/Apps/AcmeFinder --package com.acme.finder --name "Acme Finder"
//
// What it does:
//   1. copies template/ to --dest
//   2. moves the java package dir com/loopigeon/app -> com/acme/finder
//   3. rewrites every text file: package id, display name, and brand identifiers
//   4. renames files whose names carry the old brand (LooPigeonApp.kt -> AcmeFinderApp.kt)
//
// After it runs: cp local.properties.example local.properties, set sdk.dir, then hand to
// silva-android-run to build and screenshot. A scaffold that never compiled is not done.

import { readFileSync, writeFileSync, cpSync, mkdirSync, existsSync, renameSync, readdirSync, statSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";

const ROOT = dirname(fileURLToPath(import.meta.url));
const TEMPLATE = join(ROOT, "template");

function arg(flag) {
  const i = process.argv.indexOf(flag);
  return i >= 0 ? process.argv[i + 1] : undefined;
}
const expand = (p) => (p?.startsWith("~") ? join(homedir(), p.slice(1)) : p);

const dest = expand(arg("--dest"));
const pkg = arg("--package");
const name = arg("--name");

if (!dest || !pkg || !name) {
  console.error('Usage: node apply.mjs --dest <dir> --package <com.x.y> --name "<Display Name>"');
  process.exit(1);
}
if (!/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(pkg)) {
  console.error(`Invalid package id: ${pkg} (want lowercase dotted, e.g. com.acme.finder)`);
  process.exit(1);
}
if (!existsSync(TEMPLATE)) {
  console.error(`Template missing at ${TEMPLATE}. This skill must ship its template/ folder.`);
  process.exit(1);
}

const OLD_PKG = "com.loopigeon.app";
const OLD_PATH = "com/loopigeon/app";
const newPath = pkg.replace(/\./g, "/");
const brandPascal = name.replace(/[^A-Za-z0-9]+/g, "");        // "Acme Finder" -> "AcmeFinder"
const brandLower = brandPascal.toLowerCase();                  // -> "acmefinder"

// Ordered replacements. Longest/most-specific first so nested tokens rewrite cleanly.
const REPLACEMENTS = [
  [OLD_PKG, pkg],
  [OLD_PATH, newPath],
  ["Loo Pigeon", name],
  ["LooPigeon", brandPascal],
  ["loopigeon", brandLower],
  ["Pigeon", brandPascal],
];

const TEXT_EXT = /\.(kt|kts|xml|json|md|pro|properties|gradle|txt|toml)$/i;
const BINARY_SKIP = /\.(jar|png|webp|jpg|jpeg|ttf|otf|so|keystore|ico)$/i;

if (existsSync(dest) && readdirSync(dest).length) {
  console.error(`Destination not empty: ${dest}`);
  process.exit(1);
}
mkdirSync(dest, { recursive: true });
cpSync(TEMPLATE, dest, { recursive: true });

// 1. Move the java package directory.
const javaRoot = join(dest, "app/src/main/java");
const oldPkgDir = join(javaRoot, OLD_PATH);
if (existsSync(oldPkgDir)) {
  const newPkgDir = join(javaRoot, newPath);
  mkdirSync(dirname(newPkgDir), { recursive: true });
  renameSync(oldPkgDir, newPkgDir);
  // clean up now-empty old parents (com/loopigeon)
  let p = dirname(oldPkgDir);
  while (p.startsWith(javaRoot) && existsSync(p) && readdirSync(p).length === 0) {
    rmSync(p, { recursive: true }); p = dirname(p);
  }
}
// Same for the unit-test tree if present.
const testRoot = join(dest, "app/src/test/java");
const oldTestDir = join(testRoot, OLD_PATH);
if (existsSync(oldTestDir)) {
  const newTestDir = join(testRoot, newPath);
  mkdirSync(dirname(newTestDir), { recursive: true });
  renameSync(oldTestDir, newTestDir);
  let p = dirname(oldTestDir);
  while (p.startsWith(testRoot) && existsSync(p) && readdirSync(p).length === 0) {
    rmSync(p, { recursive: true }); p = dirname(p);
  }
}

// 2. Rewrite text file contents, and rename files carrying the old brand.
let rewritten = 0, renamed = 0;
function walk(dir) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) { walk(full); continue; }
    if (BINARY_SKIP.test(entry)) continue;
    if (TEXT_EXT.test(entry)) {
      let txt = readFileSync(full, "utf8");
      const before = txt;
      for (const [from, to] of REPLACEMENTS) txt = txt.split(from).join(to);
      if (txt !== before) { writeFileSync(full, txt); rewritten++; }
    }
    // rename file if its name carries the brand
    let newName = entry;
    for (const [from, to] of [["LooPigeon", brandPascal], ["Pigeon", brandPascal], ["loopigeon", brandLower]]) {
      newName = newName.split(from).join(to);
    }
    if (newName !== entry) { renameSync(full, join(dir, newName)); renamed++; }
  }
}
walk(dest);

console.log(`Generated ${name} at ${dest}`);
console.log(`  package: ${pkg}`);
console.log(`  files rewritten: ${rewritten}, files renamed: ${renamed}`);
console.log(`Next: cp local.properties.example local.properties, set sdk.dir, then run silva-android-run.`);
