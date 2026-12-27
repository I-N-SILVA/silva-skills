#!/usr/bin/env node
// Drop the silva-immersive kit into a project.
//
//   node scripts/run.mjs --target ./src --flavor astro|next|static [--force]
//
//   astro / vite : copies motion/ (config.ts + runtime.ts) and immersive.css
//   next         : same, plus react/useImmersive.ts
//   static       : copies immersive.js + immersive.css (CDN GSAP, no build step)
//
// Prints the dependency command and the wiring snippet for the chosen flavour.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const KIT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'kit');
const arg = (k, d = '') => {
  const i = process.argv.indexOf(`--${k}`);
  return i > -1 ? process.argv[i + 1] : d;
};
const has = (k) => process.argv.includes(`--${k}`);

const target = arg('target');
const flavor = arg('flavor', 'astro');
if (!target || !['astro', 'next', 'static'].includes(flavor)) {
  console.error('Usage: node scripts/run.mjs --target <dir> --flavor astro|next|static [--force]');
  process.exit(1);
}

const copy = (from, to) => {
  const src = path.join(KIT, from);
  const dest = path.join(target, to);
  if (fs.existsSync(dest) && !has('force')) {
    console.log(`  skip ${to} (exists, pass --force to overwrite)`);
    return;
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
  console.log(`  + ${to}`);
};

try {
  console.log(`silva-immersive -> ${target} (${flavor})`);
  if (flavor === 'static') {
    copy('static/immersive.js', 'immersive.js');
    copy('css/immersive.css', 'immersive.css');
    console.log('\nAdd before </body>:');
    console.log('  <script src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js"></script>');
    console.log('  <script src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/ScrollTrigger.min.js"></script>');
    console.log('  <script src="immersive.js" defer></script>');
  } else {
    copy('motion/config.ts', 'motion/config.ts');
    copy('motion/runtime.ts', 'motion/runtime.ts');
    copy('css/immersive.css', 'styles/immersive.css');
    if (flavor === 'next') copy('react/useImmersive.ts', 'motion/useImmersive.ts');
    console.log('\nInstall: npm i gsap@3.13.0   (bun add gsap@3.13.0 if npm times out)');
    console.log(
      flavor === 'next'
        ? "Wire: in a client layout, `useImmersive()` from './motion/useImmersive'."
        : "Wire: in the layout, <script>import { initImmersive } from '../motion/runtime'; initImmersive();</script>"
    );
  }
  console.log('\nThen: tag elements with data-reveal / data-split / data-clip / data-speed. See references/signature-moves.md');
} catch (err) {
  console.error(`x ${err.message}`);
  process.exit(1);
}
