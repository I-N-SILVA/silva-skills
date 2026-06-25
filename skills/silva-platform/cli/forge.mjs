#!/usr/bin/env node
/**
 * forge. A zero-dependency domain generator for the silva-platform
 * architecture. Scaffolds a full feature (type + service + validator + test,
 * optionally a vendor adapter) following the BaseDomainService pattern, so
 * new features look like every other feature. The platform answer to Plyaz's
 * `pnpm generate`.
 *
 * Usage:
 *   forge feature <name> [--dir <root>] [--with-adapter] [--dry] [--force]
 *   forge service <name>  [...same flags]   (service + validator only)
 *   forge type <name>     [...same flags]   (type only)
 *   forge list                              (show what each command emits)
 *   forge undo [--dir <root>]               (remove files from the last run)
 *   forge help
 *
 * Names accept any casing: "campaign", "campaigns", "user-profile",
 * "userProfile" all normalize correctly.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const TPL = join(HERE, 'templates');
const MANIFEST = '.forge-manifest.json';

// ── casing ───────────────────────────────────────────────────────────────
function toWords(input) {
  return String(input)
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean)
    .map((w) => w.toLowerCase());
}
function singularize(word) {
  if (/ies$/.test(word) && word.length > 4) return word.replace(/ies$/, 'y');
  if (/(ses|xes|zes|ches|shes)$/.test(word)) return word.replace(/es$/, '');
  if (/ss$/.test(word)) return word;
  // Only strip a bare trailing 's' when the stem stays >= 4 chars, so acronyms
  // and short words survive: cms -> cms, news -> news, users -> user.
  if (/s$/.test(word) && word.length - 1 >= 4) return word.replace(/s$/, '');
  return word;
}
function pluralize(word) {
  if (/s$/.test(word)) return word; // already plural / acronym ending in s (cms, news)
  if (/[^aeiou]y$/.test(word)) return word.replace(/y$/, 'ies');
  if (/(x|z|ch|sh)$/.test(word)) return `${word}es`;
  return `${word}s`;
}
const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1);

function names(input) {
  const raw = toWords(input);
  if (raw.length === 0) throw new Error('empty name');
  const sing = [...raw.slice(0, -1), singularize(raw[raw.length - 1])];
  const plur = [...sing.slice(0, -1), pluralize(sing[sing.length - 1])];
  const Pascal = (ws) => ws.map(cap).join('');
  const camel = (ws) => { const p = Pascal(ws); return p.charAt(0).toLowerCase() + p.slice(1); };
  return {
    Name: Pascal(sing),
    name: camel(sing),
    Names: Pascal(plur),
    names: camel(plur),
    key: camel(plur),
    kebab: sing.join('-'),
    kebabPlural: plur.join('-'),
    CONST: sing.join('_').toUpperCase(),
  };
}

// ── rendering ──────────────────────────────────────────────────────────────
function render(templateFile, vars) {
  let text = readFileSync(join(TPL, templateFile), 'utf8');
  for (const [k, v] of Object.entries(vars)) {
    text = text.replaceAll(`{{${k}}}`, v);
  }
  const leftover = text.match(/\{\{(\w+)\}\}/);
  if (leftover) throw new Error(`unreplaced placeholder {{${leftover[1]}}} in ${templateFile}`);
  return text;
}

// ── file plan ────────────────────────────────────────────────────────────
// Each item carries a `layer`: shared (always), backend (NestJS controller +
// module), frontend (React hook). `feature` emits the full stack; flags trim it.
function planFor(command, n, flags = {}) {
  const all = {
    type: { tpl: 'type.ts.tmpl', out: `packages/types/src/${n.kebab}.ts`, layer: 'shared' },
    service: { tpl: 'service.ts.tmpl', out: `packages/core/src/domain/${n.kebab}/${n.Name}Service.ts`, layer: 'shared' },
    validator: { tpl: 'validator.ts.tmpl', out: `packages/core/src/domain/${n.kebab}/${n.Name}Validator.ts`, layer: 'shared' },
    controller: { tpl: 'controller.ts.tmpl', out: `packages/core/src/backend/${n.kebab}/${n.Name}Controller.ts`, layer: 'backend' },
    module: { tpl: 'module.ts.tmpl', out: `packages/core/src/backend/${n.kebab}/${n.Name}Module.ts`, layer: 'backend' },
    hook: { tpl: 'hook.ts.tmpl', out: `packages/core/src/frontend/${n.kebab}/use${n.Names}.ts`, layer: 'frontend' },
    test: { tpl: 'test.ts.tmpl', out: `packages/core/tests/${n.kebab}.test.ts`, layer: 'shared' },
  };
  if (command === 'type') return [all.type];
  if (command === 'service') return [all.type, all.service, all.validator];
  if (command === 'feature') {
    let plan = [all.type, all.service, all.validator, all.controller, all.module, all.hook, all.test];
    if (flags.backendOnly) plan = plan.filter((p) => p.layer !== 'frontend');
    if (flags.frontendOnly) plan = plan.filter((p) => p.layer !== 'backend');
    return plan;
  }
  throw new Error(`unknown command: ${command}`);
}

// ── commands ───────────────────────────────────────────────────────────────
function generate(command, rawName, flags) {
  const n = names(rawName);
  const root = flags.dir ?? '.';
  const plan = planFor(command, n, flags);
  if (flags.withAdapter && command !== 'type') {
    plan.push({ tpl: 'adapter.ts.tmpl', out: `packages/${n.kebab}/src/Base${n.Name}Adapter.ts` });
  }

  const written = [];
  for (const { tpl, out } of plan) {
    const abs = join(root, out);
    const content = render(tpl, n);
    if (flags.dry) {
      console.log(`would create  ${out}`);
      continue;
    }
    if (existsSync(abs) && !flags.force) {
      console.log(`skip (exists) ${out}   [--force to overwrite]`);
      continue;
    }
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, content);
    written.push(out);
    console.log(`created       ${out}`);
  }

  if (!flags.dry && written.length > 0) {
    writeFileSync(join(root, MANIFEST), JSON.stringify({ command, name: rawName, files: written, at: new Date().toISOString() }, null, 2));
    const has = (suffix) => written.some((f) => f.endsWith(suffix));

    console.log(`\nNext: register the service in Core.initialize():\n`);
    console.log(`  import { ${n.Name}Service, ${n.CONST}_SERVICE_KEY } from '@yourorg/core/domain/${n.kebab}/${n.Name}Service';`);
    console.log(`  Core.initialize({ services: [`);
    console.log(`    { key: ${n.CONST}_SERVICE_KEY, factory: () => new ${n.Name}Service() },`);
    console.log(`  ] });`);

    if (has(`${n.Name}Module.ts`)) {
      console.log(`\nBackend: import the module in your Nest AppModule:`);
      console.log(`  import { ${n.Name}Module } from '@yourorg/core/backend/${n.kebab}/${n.Name}Module';`);
      console.log(`  @Module({ imports: [${n.Name}Module] }) // routes: /api/v1/${n.key}`);
    }
    if (has(`use${n.Names}.ts`)) {
      console.log(`\nFrontend: consume in a page (component stays presentational):`);
      console.log(`  const { ${n.names}, isLoading } = use${n.Names}();`);
    }
    console.log(`\nAdd the @yourorg/types/${n.kebab} subpath export, then run the generated test.`);
  }
  return written;
}

// ── adapter command (vendor adapter for an existing domain) ───────────────
function adapterVars(vendor, domain) {
  const v = names(vendor);
  const d = names(domain);
  return {
    Vendor: v.Name, vendor: v.name, kebabVendor: v.kebab,
    Domain: d.Name, domain: d.name, Domains: d.Names, domains: d.names,
    kebabDomain: d.kebab, CONST: d.CONST,
  };
}

function generateAdapter(vendor, domain, flags) {
  const vars = adapterVars(vendor, domain);
  const root = flags.dir ?? '.';
  const base = `packages/${vars.kebabDomain}`;
  const plan = [
    { tpl: 'adapter-vendor/index.ts.tmpl', out: `${base}/src/adapters/${vars.kebabVendor}/index.ts` },
    { tpl: 'adapter-vendor/client.ts.tmpl', out: `${base}/src/adapters/${vars.kebabVendor}/client.ts` },
    { tpl: 'adapter-vendor/mappers.ts.tmpl', out: `${base}/src/adapters/${vars.kebabVendor}/mappers.ts` },
    { tpl: 'adapter-vendor/contract.test.ts.tmpl', out: `${base}/tests/${vars.kebabVendor}.contract.test.ts` },
  ];

  const written = [];
  for (const { tpl, out } of plan) {
    const abs = join(root, out);
    const content = render(tpl, vars);
    if (flags.dry) { console.log(`would create  ${out}`); continue; }
    if (existsSync(abs) && !flags.force) { console.log(`skip (exists) ${out}   [--force to overwrite]`); continue; }
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, content);
    written.push(out);
    console.log(`created       ${out}`);
  }

  if (!flags.dry && written.length > 0) {
    writeFileSync(join(root, MANIFEST), JSON.stringify({ command: 'adapter', name: `${vendor} for ${domain}`, files: written, at: new Date().toISOString() }, null, 2));
    console.log(`\nNext: add a branch to your init${vars.Domain}() resolver so ${vars.CONST}_PROVIDER=${vars.vendor} picks it:`);
    console.log(`  case '${vars.vendor}': {`);
    console.log(`    const { ${vars.Vendor}${vars.Domain}Adapter } = await import('./adapters/${vars.kebabVendor}/index.js');`);
    console.log(`    return new ${vars.Vendor}${vars.Domain}Adapter({ baseUrl: requireEnv('${vars.CONST}_BASE_URL'), token: requireEnv('${vars.CONST}_TOKEN') });`);
    console.log(`  }`);
    console.log(`\nThe generated contract test runs the shared ${vars.CONST}_CONTRACT spec against this adapter.`);
    console.log(`Requires a Base${vars.Domain}Adapter (run: forge feature ${vars.kebabDomain} --with-adapter).`);
  }
  return written;
}

function undo(flags) {
  const root = flags.dir ?? '.';
  const path = join(root, MANIFEST);
  if (!existsSync(path)) {
    console.log('nothing to undo (no .forge-manifest.json)');
    return;
  }
  const manifest = JSON.parse(readFileSync(path, 'utf8'));
  for (const f of manifest.files ?? []) {
    const abs = join(root, f);
    if (existsSync(abs)) {
      rmSync(abs);
      console.log(`removed  ${f}`);
    }
  }
  rmSync(path);
  console.log(`\nrolled back ${manifest.files?.length ?? 0} file(s) from "${manifest.command} ${manifest.name}"`);
}

function list() {
  console.log(`forge commands:\n`);
  console.log(`  feature <name>            full stack: type + service + validator + controller + module + hook + test`);
  console.log(`  service <name>            type + service + validator`);
  console.log(`  type <name>               type only`);
  console.log(`  adapter <vendor> --for <domain>   vendor adapter (client + mappers + index + contract test)`);
  console.log(`  undo                      remove files from the last generation`);
  console.log(`\nflags: --dir <root>  --backend-only  --frontend-only  --with-adapter  --dry  --force`);
  console.log(`\nexamples:`);
  console.log(`  forge feature campaign --with-adapter`);
  console.log(`  forge adapter sanity --for cms`);
}

function help() {
  console.log(readFileSync(join(HERE, 'README.md'), 'utf8'));
}

// ── arg parsing ──────────────────────────────────────────────────────────
function parse(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--dry') flags.dry = true;
    else if (a === '--force') flags.force = true;
    else if (a === '--with-adapter') flags.withAdapter = true;
    else if (a === '--backend-only') flags.backendOnly = true;
    else if (a === '--frontend-only') flags.frontendOnly = true;
    else if (a === '--dir') flags.dir = argv[++i];
    else if (a === '--for') flags.for = argv[++i];
    else positional.push(a);
  }
  return { positional, flags };
}

function main() {
  const { positional, flags } = parse(process.argv.slice(2));
  const [command, name] = positional;
  try {
    switch (command) {
      case 'feature':
      case 'service':
      case 'type':
        if (!name) throw new Error(`usage: forge ${command} <name>`);
        generate(command, name, flags);
        break;
      case 'adapter':
        if (!name) throw new Error('usage: forge adapter <vendor> --for <domain>');
        if (!flags.for) throw new Error('forge adapter needs --for <domain> (e.g. forge adapter sanity --for cms)');
        generateAdapter(name, flags.for, flags);
        break;
      case 'undo':
        undo(flags);
        break;
      case 'list':
        list();
        break;
      case 'help':
      case undefined:
        list();
        break;
      default:
        throw new Error(`unknown command "${command}". Run "forge list".`);
    }
  } catch (err) {
    console.error(`forge error: ${err instanceof Error ? err.message : String(err)}`);
    process.exitCode = 1;
  }
}

// Export internals for tests; run main only when invoked directly.
export { names, render, generate, generateAdapter, undo, planFor };
if (process.argv[1] && process.argv[1].endsWith('forge.mjs')) main();
