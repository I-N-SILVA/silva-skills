#!/usr/bin/env node
/**
 * silva-shopify verifier.
 *
 * Catches the theme mistakes `shopify theme check` does not, and works with zero
 * dependencies so it runs anywhere Node 18+ runs.
 *
 *   node verify.mjs [theme-dir]        # default: cwd
 *   node verify.mjs [theme-dir] --json
 *
 * Exit code 1 if any ERROR is found. WARN does not fail the build.
 */

import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, basename, extname } from 'node:path';

const ROOT = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : process.cwd();
const AS_JSON = process.argv.includes('--json');

const findings = [];
const add = (level, file, msg, hint) => findings.push({ level, file, msg, hint });
const err = (f, m, h) => add('ERROR', f, m, h);
const warn = (f, m, h) => add('WARN', f, m, h);

/* ---------------------------------------------------------------- helpers */

function walk(dir) {
  if (!existsSync(dir)) return [];
  const out = [];
  for (const entry of readdirSync(dir)) {
    if (entry.startsWith('.')) continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

const rel = (f) => relative(ROOT, f);

/**
 * Shopify's ceiling is 16 KB *minified*, so comparing raw bytes to it cries wolf
 * at every well-commented file. Strip comments and collapse whitespace for a
 * rough minified size instead. It lands within about 15% of a real minifier,
 * which is close enough to know whether you are near the limit or nowhere near.
 */
const roughMinify = (src) =>
  src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:'"`\\])\/\/[^\n]*/g, '$1')
    .replace(/\n\s*/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim().length;

/** Shopify theme JSON tolerates /* *\/ comments and trailing commas. Strip both. */
function looseJson(raw, file) {
  let s = raw.replace(/^﻿/, '');
  // strip /* ... */ and // ... comments, but not inside strings
  let out = '';
  let inString = false, quote = '', i = 0;
  while (i < s.length) {
    const c = s[i], next = s[i + 1];
    if (inString) {
      out += c;
      if (c === '\\') { out += next ?? ''; i += 2; continue; }
      if (c === quote) inString = false;
      i++; continue;
    }
    if (c === '"' || c === "'") { inString = true; quote = c; out += c; i++; continue; }
    if (c === '/' && next === '*') { const end = s.indexOf('*/', i + 2); i = end === -1 ? s.length : end + 2; continue; }
    if (c === '/' && next === '/') { const end = s.indexOf('\n', i); i = end === -1 ? s.length : end; continue; }
    out += c; i++;
  }
  out = out.replace(/,(\s*[}\]])/g, '$1'); // trailing commas
  try {
    return JSON.parse(out);
  } catch (e) {
    err(file, `invalid JSON: ${e.message}`);
    return null;
  }
}

function extractSchema(source, file) {
  const m = source.match(/\{%-?\s*schema\s*-?%\}([\s\S]*?)\{%-?\s*endschema\s*-?%\}/);
  if (!m) return null;
  return looseJson(m[1], file);
}

function extractTag(source, tag) {
  const re = new RegExp(`\\{%-?\\s*${tag}\\s*-?%\\}([\\s\\S]*?)\\{%-?\\s*end${tag}\\s*-?%\\}`, 'g');
  return [...source.matchAll(re)].map((m) => m[1]);
}

/** Walk every settings array in a schema, including nested block settings. */
function eachSetting(schema, fn) {
  const visit = (node) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node.settings)) node.settings.forEach((s) => fn(s));
    if (Array.isArray(node.blocks)) node.blocks.forEach(visit);
    if (Array.isArray(node.presets)) node.presets.forEach(visit);
  };
  visit(schema);
}

/* ---------------------------------------------------------------- gather */

if (!existsSync(join(ROOT, 'layout', 'theme.liquid'))) {
  err('layout/theme.liquid', 'missing: this does not look like a Shopify theme', 'expected <theme>/layout/theme.liquid');
}

const liquidFiles = ['blocks', 'sections', 'snippets', 'layout', 'templates']
  .flatMap((d) => walk(join(ROOT, d)))
  .filter((f) => extname(f) === '.liquid');

/**
 * Sections the THEME places, not the merchant. These legitimately ship without
 * presets: a layout renders them with {% section %}, a section group lists them,
 * or the storefront fetches them directly (predictive search).
 */
const themePlacedSections = new Set(['predictive-search']);
for (const f of walk(join(ROOT, 'layout'))) {
  const src = readFileSync(f, 'utf8');
  for (const m of src.matchAll(/\{%-?\s*sections?\s+'([^']+)'/g)) themePlacedSections.add(m[1]);
}
for (const f of walk(join(ROOT, 'sections'))) {
  if (extname(f) !== '.json') continue;
  const group = looseJson(readFileSync(f, 'utf8'), rel(f));
  for (const sec of Object.values(group?.sections ?? {})) {
    if (sec?.type) themePlacedSections.add(sec.type);
  }
}

const localeSchemaPath = join(ROOT, 'locales', 'en.default.schema.json');
const localeSchema = existsSync(localeSchemaPath)
  ? looseJson(readFileSync(localeSchemaPath, 'utf8'), 'locales/en.default.schema.json')
  : null;
if (!localeSchema) warn('locales/en.default.schema.json', 'no editor locale file, t: keys cannot be verified');

const localePath = join(ROOT, 'locales', 'en.default.json');
const locale = existsSync(localePath) ? looseJson(readFileSync(localePath, 'utf8'), 'locales/en.default.json') : null;

const lookup = (obj, dotted) =>
  dotted.split('.').reduce((acc, k) => (acc && typeof acc === 'object' ? acc[k] : undefined), obj);

/* Cross-file CSS class tracking: which file defines a class, which files use it. */
const classDefinedIn = new Map(); // class -> Set(file)
const classUsedIn = new Map();    // class -> Set(file)
let scopedJsBytes = 0;
let scopedJsMinified = 0;

/** snippet name -> undocumented, and snippet name -> Set(callers passing args) */
const snippetsWithoutDoc = new Set();
const snippetCalledWithArgs = new Map();

/* ---------------------------------------------------------------- per-file */

for (const file of liquidFiles) {
  const source = readFileSync(file, 'utf8');
  const r = rel(file);
  const dir = r.split(/[\\/]/)[0];
  const name = basename(file, '.liquid');
  const isBlock = dir === 'blocks';
  const isSection = dir === 'sections';

  /* --- deprecated + unsafe tags --- */
  if (/\{%-?\s*include\s/.test(source)) {
    err(r, '{% include %} is deprecated and leaks scope', 'use {% render %}');
  }
  for (const m of source.matchAll(/(?:api[_-]?key|secret|access[_-]?token|password)\s*[:=]\s*['"][A-Za-z0-9_\-]{16,}['"]/gi)) {
    err(r, `looks like a hardcoded secret: ${m[0].slice(0, 40)}...`, 'theme source is publicly downloadable');
  }
  /**
   * A file can opt out of a rule with a comment naming it, e.g.
   * {% comment %} verify-ignore: price-division {% endcomment %}
   * Reserved for the cases where the rule is genuinely wrong: JSON-LD wants a
   * decimal price, and the filter API wants whole currency units.
   */
  const ignored = new Set(
    [...source.matchAll(/verify-ignore:\s*([a-z0-9,\s-]+)/gi)]
      .flatMap((m) => m[1].split(/[\s,]+/))
      .filter(Boolean)
  );

  if (!ignored.has('price-division') && /\|\s*divided_by:\s*100\b/.test(source) && /price|amount|total/i.test(source)) {
    warn(r, 'price divided_by: 100 detected', 'use the money filter, cents division breaks currency formatting');
  }

  /* --- who calls which snippet, and with arguments? --- */
  for (const m of source.matchAll(/\{%-?\s*render\s+'([^']+)'([^%]*)-?%\}/g)) {
    if (m[2].includes(',')) {
      if (!snippetCalledWithArgs.has(m[1])) snippetCalledWithArgs.set(m[1], new Set());
      snippetCalledWithArgs.get(m[1]).add(r);
    }
  }

  /* --- scoped JS budget + unguarded selectors --- */
  for (const js of extractTag(source, 'javascript')) {
    scopedJsBytes += Buffer.byteLength(js, 'utf8');
    scopedJsMinified += roughMinify(js);
    // document.querySelector(...).something  with no optional chaining or null check
    for (const m of js.matchAll(/querySelector(?:All)?\([^)]*\)\s*\.(?!then)([A-Za-z_$])/g)) {
      warn(r, `querySelector result used without a null guard near ".${m[1]}"`,
        'bundled JS runs on pages where your markup is absent, use ?. or an early return');
    }
  }

  /* --- CSS class scoping --- */
  for (const css of extractTag(source, 'stylesheet')) {
    for (const m of css.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)) {
      if (!classDefinedIn.has(m[1])) classDefinedIn.set(m[1], new Set());
      classDefinedIn.get(m[1]).add(r);
    }
  }
  /**
   * Everything that is not rendered markup comes out first. Prose in a {% doc %}
   * or {% comment %} routinely mentions tags and class names, and scanning it
   * produces findings about code that does not exist.
   */
  const markup = source
    .replace(/\{%-?\s*stylesheet\s*-?%\}[\s\S]*?\{%-?\s*endstylesheet\s*-?%\}/g, '')
    .replace(/\{%-?\s*javascript\s*-?%\}[\s\S]*?\{%-?\s*endjavascript\s*-?%\}/g, '')
    .replace(/\{%-?\s*schema\s*-?%\}[\s\S]*?\{%-?\s*endschema\s*-?%\}/g, '')
    .replace(/\{%-?\s*doc\s*-?%\}[\s\S]*?\{%-?\s*enddoc\s*-?%\}/g, '')
    .replace(/\{%-?\s*comment\s*-?%\}[\s\S]*?\{%-?\s*endcomment\s*-?%\}/g, '');
  for (const m of markup.matchAll(/class\s*=\s*"([^"{}]*)"/g)) {
    for (const cls of m[1].split(/\s+/).filter(Boolean)) {
      if (!classUsedIn.has(cls)) classUsedIn.set(cls, new Set());
      classUsedIn.get(cls).add(r);
    }
  }

  /**
   * block.<anything else> is almost always someone expecting a static block
   * parameter to arrive namespaced. It does not: parameters are bare variables.
   * `{{ block.color }}` is nil, and nil in an attribute fails silently.
   */
  const BLOCK_PROPS = new Set(['settings', 'id', 'shopify_attributes', 'type', 'blocks', 'index', 'index0']);
  for (const m of source.matchAll(/\bblock\.([a-z_][a-z0-9_]*)/gi)) {
    if (BLOCK_PROPS.has(m[1])) continue;
    err(r, `reads "block.${m[1]}", which is always nil`,
      `static block parameters are bare variables: {{ ${m[1]} }}, not {{ block.${m[1]} }}`);
  }

  /* --- form controls need a label. aria-label is the fallback, not the default --- */
  const labelledIds = new Set([...source.matchAll(/\bfor="([^"]+)"/g)].map((m) => m[1]));
  for (const m of markup.matchAll(/<(input|select|textarea)\b([^>]*)>/gi)) {
    const attrs = m[2];
    if (/type="(hidden|submit|button|image)"/i.test(attrs)) continue;
    if (/aria-label(?:ledby)?=/.test(attrs)) continue;
    const id = attrs.match(/\bid="([^"]+)"/);
    // A snippet whose id is entirely a passed-in variable is labelled by its
    // caller by design. Flagging it would only teach people to duplicate labels.
    const idIsCallerOwned = dir === 'snippets' && id && /^\{\{[^}]+\}\}$/.test(id[1].trim());
    if (idIsCallerOwned) continue;
    if (!id) {
      warn(r, `<${m[1].toLowerCase()}> has no id, so no label can point at it`,
        'every form control needs a unique id and a matching <label for>');
    } else if (!labelledIds.has(id[1])) {
      warn(r, `<${m[1].toLowerCase()} id="${id[1]}"> has no matching <label for>`,
        'Lighthouse accessibility must average 90, and unlabelled controls are the usual reason it does not');
    }
  }

  /* --- LiquidDoc on snippets: only flag snippets callers actually pass arguments to --- */
  if (dir === 'snippets' && !/\{%-?\s*doc\s*-?%\}/.test(source)) {
    snippetsWithoutDoc.add(name);
  }

  /* --- schema checks --- */
  if (!isBlock && !isSection) continue;
  const schema = extractSchema(source, r);
  if (!schema) {
    if (isBlock) err(r, 'theme block has no {% schema %}');
    else warn(r, 'section has no {% schema %}', 'fine for a static include, required to be merchant-editable');
    continue;
  }

  /* presets */
  const isMain = name.startsWith('main-') || themePlacedSections.has(name) ||
                 ['header', 'footer', 'password'].includes(name) ||
                 ['product', 'collection', 'cart', 'article', 'blog', 'search', '404', 'page', 'collections'].includes(name);
  if (!Array.isArray(schema.presets) || schema.presets.length === 0) {
    if (isMain) {
      // main sections are placed by the template, not by the merchant. Expected.
    } else {
      err(r, 'no presets: merchants cannot add this', 'add "presets": [{ "name": "t:..." }]');
    }
  }

  /* both local and theme blocks */
  if (Array.isArray(schema.blocks)) {
    const hasTheme = schema.blocks.some((b) => b?.type === '@theme');
    const hasLocal = schema.blocks.some((b) => b?.type && !String(b.type).startsWith('@'));
    if (hasTheme && hasLocal) {
      err(r, 'declares both @theme blocks and local block types', 'a section supports one model or the other, never both');
    }
    if (isSection && hasTheme && !schema.blocks.some((b) => b?.type === '@app')) {
      warn(r, 'accepts @theme blocks but not @app blocks', 'add { "type": "@app" } so apps can integrate');
    }
  }

  /* content_for expectations */
  const rendersBlocks = /\{%-?\s*content_for\s+['"]blocks['"]/.test(source);
  if (Array.isArray(schema.blocks) && schema.blocks.length > 0 && !rendersBlocks && !/\{%-?\s*for\s+block\s+in\s+section\.blocks/.test(source)) {
    err(r, 'declares blocks but never renders them', "add {% content_for 'blocks' %} or loop section.blocks");
  }
  if (rendersBlocks && (!Array.isArray(schema.blocks) || schema.blocks.length === 0)) {
    err(r, "renders {% content_for 'blocks' %} but the schema declares no blocks");
  }

  /* shopify_attributes on blocks */
  if (isBlock && !/block\.shopify_attributes/.test(source)) {
    err(r, 'missing {{ block.shopify_attributes }}', 'without it the theme editor cannot select or scroll to this block');
  }

  /**
   * A block reaching for the global `product` only works on a product template.
   * Binding it through a closest.product preset makes the same block work in a
   * featured product section or a card.
   */
  if (isBlock && /\bproduct\.[a-z_]/.test(source) && !/block\.settings\.product/.test(source)) {
    warn(r, 'uses the global product object, so it only works on a product template',
      'add a product setting bound with "product": "{{ closest.product }}" in the preset, then read block.settings.product');
  }

  /* enable_on vs disabled_on */
  if (schema.enable_on && schema.disabled_on) {
    err(r, 'has both enable_on and disabled_on', 'pick one');
  }

  /* settings */
  const seenIds = new Set();
  eachSetting(schema, (s) => {
    if (!s || typeof s !== 'object') return;
    const sidebar = s.type === 'header' || s.type === 'paragraph';

    if (!sidebar) {
      if (!s.id) { err(r, `setting of type "${s.type}" has no id`); return; }
      if (seenIds.has(s.id)) err(r, `duplicate setting id "${s.id}"`);
      seenIds.add(s.id);
      if (!s.label) warn(r, `setting "${s.id}" has no label`);
    }

    for (const key of ['label', 'content', 'info', 'placeholder']) {
      const v = s[key];
      if (typeof v !== 'string') continue;
      if (v.startsWith('t:')) {
        if (localeSchema && lookup(localeSchema, v.slice(2)) === undefined) {
          err(r, `t: key not found in locales/en.default.schema.json: ${v}`);
        }
      } else if (key === 'label' && /[a-z]/i.test(v)) {
        warn(r, `setting "${s.id ?? s.type}" has a raw English ${key}: "${v}"`, 'use a t: key so the theme is translatable');
      }
    }

    if (s.type === 'range') {
      const { min, max, step, default: def } = s;
      const nums = [min, max, step].every((n) => typeof n === 'number');
      if (!nums) {
        err(r, `range "${s.id}" must define numeric min, max and step`);
      } else {
        if (step <= 0) err(r, `range "${s.id}" step must be > 0`);
        else {
          const steps = (max - min) / step;
          if (steps > 101) err(r, `range "${s.id}" has ${Math.round(steps)} steps, the limit is 101`);
          if (typeof def !== 'number') err(r, `range "${s.id}" has no numeric default`);
          else if (def < min || def > max) err(r, `range "${s.id}" default ${def} is outside ${min}..${max}`);
          else if (Math.abs(((def - min) / step) - Math.round((def - min) / step)) > 1e-9) {
            err(r, `range "${s.id}" default ${def} does not land on a step of ${step} from ${min}`, 'the theme will fail to load');
          }
        }
      }
    }

    if (s.type === 'richtext' && typeof s.default === 'string' && s.default.trim() && !/^\s*<(p|ul|ol|h[1-6]|blockquote)\b/i.test(s.default)) {
      err(r, `richtext "${s.id}" default must be wrapped in a block tag`, `e.g. "<p>${s.default.slice(0, 24)}</p>"`);
    }

    if (s.type === 'select' || s.type === 'radio') {
      if (!Array.isArray(s.options) || s.options.length === 0) {
        err(r, `${s.type} "${s.id}" has no options`);
      } else if (s.default !== undefined && !s.options.some((o) => o?.value === s.default)) {
        err(r, `${s.type} "${s.id}" default "${s.default}" is not one of its options`);
      }
    }

    if (typeof s.visible_if === 'string') {
      if (!/^\{\{[\s\S]*\}\}$/.test(s.visible_if.trim())) {
        err(r, `visible_if on "${s.id}" must be a {{ ... }} expression`);
      } else if (!/\b(section|block|settings)\.settings\./.test(s.visible_if) && !/\bsettings\./.test(s.visible_if)) {
        warn(r, `visible_if on "${s.id}" references no settings scope`, 'expected section.settings.x, block.settings.x or settings.x');
      }
    }
  });

  /* preset settings must exist */
  const declaredIds = new Set();
  (schema.settings ?? []).forEach((s) => s?.id && declaredIds.add(s.id));
  for (const preset of schema.presets ?? []) {
    for (const key of Object.keys(preset?.settings ?? {})) {
      if (!declaredIds.has(key)) err(r, `preset "${preset.name}" sets unknown setting "${key}"`);
    }
  }
}

/* ---------------------------------------------------------------- theme-wide */

const themeLiquidPath = join(ROOT, 'layout', 'theme.liquid');
if (existsSync(themeLiquidPath)) {
  const t = readFileSync(themeLiquidPath, 'utf8');
  if (!t.includes('content_for_header')) err('layout/theme.liquid', 'missing {{ content_for_header }}', 'breaks apps, analytics and scripts');
  if (!t.includes('content_for_layout')) err('layout/theme.liquid', 'missing {{ content_for_layout }}', 'the page body will never render');
  const hints = [...t.matchAll(/preload_tag|preload:\s*true/g)].length;
  if (hints > 2) warn('layout/theme.liquid', `${hints} resource hints, Shopify recommends at most 2 per template`);
  if (!/<html[^>]*\slang=/.test(t)) err('layout/theme.liquid', '<html> has no lang attribute');
  if (!/skip[-_]?to[-_]?content|skip-link/i.test(t)) warn('layout/theme.liquid', 'no skip link found', 'add a skip-to-content link as the first focusable element');
}

/* snippets that receive arguments but document none */
for (const snippet of snippetsWithoutDoc) {
  const callers = snippetCalledWithArgs.get(snippet);
  if (!callers) continue;
  warn(`snippets/${snippet}.liquid`, `called with arguments from ${[...callers].join(', ')} but has no {% doc %} block`,
    'LiquidDoc gives callers autocomplete and lets theme-check validate the arguments');
}

/* cross-file CSS classes */
for (const [cls, definers] of classDefinedIn) {
  const users = classUsedIn.get(cls);
  if (!users) continue;
  for (const user of users) {
    if (!definers.has(user)) {
      warn(user, `uses class ".${cls}" defined in ${[...definers].join(', ')}`,
        "Shopify's stylesheet subsetting drops CSS for files that did not render, keep classes file-local");
    }
  }
}

/* JS budget: scoped {% javascript %} plus assets/*.js */
let assetJsBytes = 0;
for (const f of walk(join(ROOT, 'assets'))) {
  if (extname(f) === '.js') assetJsBytes += statSync(f).size;
}
const totalJs = scopedJsBytes + assetJsBytes;
const KB = (n) => `${(n / 1024).toFixed(1)} KB`;

let minifiedEstimate = 0;
for (const f of walk(join(ROOT, 'assets'))) {
  if (extname(f) === '.js') minifiedEstimate += roughMinify(readFileSync(f, 'utf8'));
}
minifiedEstimate += scopedJsMinified;

if (minifiedEstimate > 16 * 1024) {
  warn('assets/', `~${KB(minifiedEstimate)} of JS after a rough minify (${KB(totalJs)} raw)`,
    "Shopify's ceiling is 16 KB minified. Move non-critical work behind an interaction.");
}

/* templates reference sections that exist */
for (const f of walk(join(ROOT, 'templates'))) {
  if (extname(f) !== '.json') continue;
  const json = looseJson(readFileSync(f, 'utf8'), rel(f));
  if (!json) continue;
  for (const [key, sec] of Object.entries(json.sections ?? {})) {
    if (!sec?.type) { err(rel(f), `section "${key}" has no type`); continue; }
    if (!existsSync(join(ROOT, 'sections', `${sec.type}.liquid`))) {
      err(rel(f), `section "${key}" points at missing sections/${sec.type}.liquid`);
    }
    for (const [bk, blk] of Object.entries(sec.blocks ?? {})) {
      if (!blk?.type || blk.type.startsWith('@') || blk.type.includes('/')) continue;
      const asTheme = existsSync(join(ROOT, 'blocks', `${blk.type}.liquid`));
      if (!asTheme) warn(rel(f), `block "${bk}" type "${blk.type}" has no blocks/${blk.type}.liquid`, 'fine if it is a section-local block or an app block');
    }
  }
  const order = json.order ?? [];
  for (const id of order) if (!json.sections?.[id]) err(rel(f), `order references unknown section "${id}"`);
  for (const id of Object.keys(json.sections ?? {})) if (!order.includes(id)) warn(rel(f), `section "${id}" is not in order, it will not render`);
}

/* section groups */
for (const f of walk(join(ROOT, 'sections'))) {
  if (extname(f) !== '.json') continue;
  const json = looseJson(readFileSync(f, 'utf8'), rel(f));
  if (!json) continue;
  if (!['header', 'footer', 'aside'].includes(json.type)) {
    err(rel(f), `section group type "${json.type}" must be header, footer or aside`);
  }
}

/**
 * Theme Store shape. These are warnings, not errors: plenty of good themes are
 * never submitted. They are still the industry's definition of complete.
 */
const REQUIRED_TEMPLATES = [
  '404.json', 'article.json', 'blog.json', 'cart.json', 'collection.json',
  'gift_card.liquid', 'index.json', 'list-collections.json', 'page.json',
  'page.contact.json', 'password.json', 'product.json', 'search.json',
];
for (const t of REQUIRED_TEMPLATES) {
  if (!existsSync(join(ROOT, 'templates', t))) {
    warn('templates/', `missing templates/${t}`, 'required by the Theme Store, see references/theme-store.md');
  }
}

/* Files that fail review on sight. */
if (existsSync(join(ROOT, 'templates', 'robots.txt.liquid'))) {
  err('templates/robots.txt.liquid', 'robots.txt.liquid is not allowed in a Theme Store theme');
}
for (const f of [...walk(join(ROOT, 'assets')), ...walk(join(ROOT, 'snippets'))]) {
  if (['.scss', '.sass'].includes(extname(f))) {
    err(rel(f), 'Sass is not allowed', 'ship .css or .css.liquid');
  }
}

/* storefront locale sanity */
if (locale) {
  const used = new Set();
  for (const file of liquidFiles) {
    const src = readFileSync(file, 'utf8');
    for (const m of src.matchAll(/['"]([a-z0-9_]+(?:\.[a-z0-9_]+)+)['"]\s*\|\s*t\b/gi)) used.add(m[1]);
  }
  for (const key of used) {
    if (lookup(locale, key) === undefined) err('locales/en.default.json', `missing storefront translation key: ${key}`);
  }
}

/* ---------------------------------------------------------------- report */

const errors = findings.filter((f) => f.level === 'ERROR');
const warns = findings.filter((f) => f.level === 'WARN');

if (AS_JSON) {
  console.log(JSON.stringify({ root: ROOT, errors: errors.length, warnings: warns.length, findings }, null, 2));
} else {
  const byFile = new Map();
  for (const f of findings) {
    if (!byFile.has(f.file)) byFile.set(f.file, []);
    byFile.get(f.file).push(f);
  }
  console.log(`\nsilva-shopify verify  ${ROOT}`);
  console.log(`${liquidFiles.length} liquid files, ~${KB(totalJs)} JS\n`);
  if (findings.length === 0) console.log('  clean. no errors, no warnings.\n');
  for (const [file, list] of [...byFile].sort()) {
    console.log(`  ${file}`);
    for (const f of list) {
      const tag = f.level === 'ERROR' ? 'ERROR' : ' WARN';
      console.log(`    ${tag}  ${f.msg}`);
      if (f.hint) console.log(`           ${f.hint}`);
    }
    console.log('');
  }
  console.log(`${errors.length} error(s), ${warns.length} warning(s)\n`);
}

process.exit(errors.length > 0 ? 1 : 0);
