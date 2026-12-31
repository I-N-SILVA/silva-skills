#!/usr/bin/env node
// One command: a Supabase database, its tables, logins that need no email service, and the site connected to it.
//   node scripts/new-database.mjs <client slug> --name "Client Name" --admin "Name of the first admin" --site https://address --panel painel/ [--region us-east-1]
//   --ref <project>   use a project that already exists   --folder <path>  a project outside clients/ (needs supabase/*.sql and site/config.js)
// The access token comes from supabase.com/dashboard/account/tokens. Ian makes it and pastes it when asked. It is never saved or printed.
// Safe to run twice: files already run are skipped, and it makes a new link for the first admin.
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto"; import readline from "node:readline/promises"; import { fileURLToPath } from "node:url";
const [, , ...a] = process.argv, opt = (n, d) => { const i = a.indexOf(`--${n}`); return i < 0 ? d : a[i + 1]; }, slug = a[0]?.startsWith("--") ? null : a[0], root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const folder = opt("folder", slug && path.join(root, "clients", slug)), name = opt("name", slug), admin = opt("admin"), site = opt("site"), panel = opt("panel", ""), API = process.env.SUPABASE_API ?? "https://api.supabase.com";
const die = (m) => { console.error(m); process.exit(1); }; if (!folder || !admin || !site) die('node scripts/new-database.mjs <slug> --name "Client" --admin "First admin" --site https://address --panel painel/');
const files = fs.readdirSync(path.join(folder, "supabase")).filter((f) => f.endsWith(".sql")).sort(); if (!files.length) die(`No .sql files in ${folder}/supabase`);
const ask = async (q, hide) => { const out = hide ? { write: (s) => process.stdout.write(s.includes(q) ? q : "") } : process.stdout, r = readline.createInterface({ input: process.stdin, output: process.stdout }); if (hide) r._writeToOutput = (s) => out.write(s); const v = await r.question(q); r.close(); if (hide) console.log(); return v.trim(); };
const token = process.env.SUPABASE_ACCESS_TOKEN || await ask("Supabase access token: ", true); if (!token) die("No token, nothing done.");
const call = async (method, p, body) => { const r = await fetch(API + p, { method, headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: body && JSON.stringify(body) }), text = await r.text(); let d; try { d = JSON.parse(text); } catch { d = text; } if (!r.ok) throw new Error(`${method} ${p}: ${r.status} ${d?.message ?? text}`); return d; }, wait = (ms) => new Promise((r) => setTimeout(r, ms)), q = (s) => `'${String(s).replaceAll("'", "''")}'`;

let ref = opt("ref");
if (!ref) {
  const old = (await call("GET", "/v1/projects")).filter((p) => p.name === name); if (old.length) die(`"${name}" already exists (${old[0].ref}). To use it, add: --ref ${old[0].ref}`);
  const orgs = await call("GET", "/v1/organizations"); if (!orgs.length) die("This account has no organization yet. Make one at supabase.com first."); orgs.forEach((o, i) => console.log(`${i + 1}. ${o.name}`)); const org = orgs[orgs.length > 1 ? (await ask("Which organization? ")) - 1 : 0]; if (!org) die("Nothing done.");
  const { plan } = await call("GET", `/v1/organizations/${org.slug}`), region = opt("region", "us-east-1"); console.log(`New database "${name}" in ${region}, ${org.name}, plan: ${plan ?? "unknown"}.${plan === "free" ? "" : " On a paid plan each project adds to the bill."}`); if (!/^y/i.test(await ask("Create it? (y/n) "))) die("Nothing done.");
  // The database password is not needed here, so it is not kept. Reset it in the dashboard if you ever want it.
  ref = (await call("POST", "/v1/projects", { name, organization_slug: org.slug, region, db_pass: crypto.randomBytes(24).toString("base64url") })).ref; process.stdout.write("Starting");
}
for (let i = 0; ; i++) { const up = await call("GET", `/v1/projects/${ref}/health?services=db,auth,rest`).then((s) => s.every((x) => x.status === "ACTIVE_HEALTHY")).catch(() => false); if (up) break; if (i > 60) die(`\n${ref} is still starting. Run this again in a few minutes with --ref ${ref}`); process.stdout.write("."); await wait(5000); }
const run = (query) => call("POST", `/v1/projects/${ref}/database/query`, { query });
await run("create schema if not exists private; create table if not exists private.setup (file text primary key, at timestamptz not null default now());"); const done = new Set((await run("select file from private.setup")).map((r) => r.file));
for (const f of files) { if (done.has(f)) { console.log(`\n${f} was already there`); continue; } await run(`begin;\n${fs.readFileSync(path.join(folder, "supabase", f), "utf8")}\ninsert into private.setup (file) values (${q(f)});\ncommit;`); console.log(`\n${f} done`); }
await call("PATCH", `/v1/projects/${ref}/config/auth`, { site_url: site, disable_signup: false, external_email_enabled: true, mailer_autoconfirm: true, password_min_length: 8 }); // the invite is the check, see 1-login.sql
const keys = await call("GET", `/v1/projects/${ref}/api-keys`), key = (keys.find((k) => k.type === "publishable") ?? keys.find((k) => k.name === "anon"))?.api_key; if (!key) die("No public key on this project. Make one in Settings, API keys, and run this again with --ref " + ref);
const url = process.env.SUPABASE_PROJECT_URL ?? `https://${ref}.supabase.co`, link = (await run("delete from private.invites where access = 'admin' and user_id is null"), await run(`select private.new_invite('admin', null, null, ${q(admin)}) as t`))[0].t;
// the last word belongs to the real thing: ask the database as a visitor would
let seen; for (let i = 0; i < 10 && seen?.name !== admin; i++) { if (i) await wait(3000); seen = await fetch(`${url}/rest/v1/rpc/invite_info`, { method: "POST", headers: { apikey: key, "content-type": "application/json" }, body: JSON.stringify({ token: link }) }).then((r) => r.json()).catch(() => null); }
if (seen?.name !== admin) die(`The tables are in, but the site cannot reach them yet (${JSON.stringify(seen)}). Nothing was connected.`);
const config = path.join(folder, "site", "config.js"); fs.writeFileSync(config, `// The project address and its PUBLIC key. Both are meant to be seen: the rules in supabase/*.sql decide who reads what.\n// Leave both empty to go back to the demonstration. Never put a secret key here.\nexport const SUPABASE_URL = ${JSON.stringify(url)};\nexport const SUPABASE_KEY = ${JSON.stringify(key)};\n`);
console.log(`Connected and answering. Publish the site, then open this once to create the first login (14 days):\n${new URL(`${panel}#convite=${link}`, site.replace(/\/?$/, "/"))}`);
