#!/usr/bin/env node
// Run a site against a real Postgres on this Mac, with no Supabase account. Only for building and testing.
//   node kits/login-panel/local.mjs <site folder> <1-login.sql> <2-yours.sql> [--port 4680]
// Needs Docker. It speaks just enough of Supabase for login.js: select, insert, update, delete, upsert, rpc, sign up, sign in.
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { spawn, execFileSync } from "node:child_process"; import { fileURLToPath } from "node:url";
const args = process.argv.slice(2), at = args.indexOf("--port"), port = at < 0 ? 4680 : +args.splice(at, 2)[1], [site, ...files] = args, here = path.dirname(fileURLToPath(import.meta.url)), box = `login-panel-${port}`;
if (!site || !files.length) { console.error("node kits/login-panel/local.mjs <site folder> <file.sql> [more.sql] [--port 4680]"); process.exit(1); }
const stop = () => { try { execFileSync("docker", ["rm", "-f", box], { stdio: "ignore" }); } catch {} }; process.on("SIGINT", () => process.exit()); process.on("SIGTERM", () => process.exit()); process.on("exit", stop); stop();
execFileSync("docker", ["run", "-d", "--rm", "--name", box, "-e", "POSTGRES_PASSWORD=test", "postgres:17-alpine"], { stdio: "ignore" });
const sql = (text) => new Promise((yes, no) => { const p = spawn("docker", ["exec", "-i", box, "psql", "-XqAt", "-v", "ON_ERROR_STOP=1", "-v", "VERBOSITY=verbose", "-h", "127.0.0.1", "-U", "postgres"]); let out = "", err = ""; p.stdout.on("data", (d) => out += d); p.stderr.on("data", (d) => err += d); p.on("close", (c) => { if (!c) return yes(out.trim()); const m = /ERROR:\s+(\w+): (.*)/.exec(err); no(Object.assign(new Error(m?.[2] ?? err), { code: m?.[1] })); }); p.stdin.end(text); });
for (let i = 0; i < 80; i++) { try { await sql("select 1"); break; } catch { await new Promise((r) => setTimeout(r, 400)); } }
await sql([path.join(here, "tests/stub.sql"), ...files].map((f) => fs.readFileSync(f, "utf8")).join("\n") + "\ncreate role supabase_auth_admin nologin; grant usage on schema auth, extensions to supabase_auth_admin; grant all on all tables in schema auth to supabase_auth_admin;");
const first = await sql("select private.new_invite('admin', null, null, 'Primeiro acesso')");

const lit = (v) => `$q$${String(v).replaceAll("$q$", "")}$q$`, id = (s) => { if (!/^\w+$/.test(s)) throw new Error("bad name"); return `"${s}"`; }, b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const as = (req, query) => { let uid = ""; try { uid = JSON.parse(Buffer.from(req.headers.authorization.split(".")[1], "base64url")).sub ?? ""; } catch {} return sql(`begin; set local role ${uid ? "authenticated" : "anon"}; set local test.uid = ${lit(uid).replace(/^\$q\$|\$q\$$/g, "'")}; set local "request.headers" = '{"x-forwarded-for":"127.0.0.1"}'; ${query}; commit;`); };
const session = async (mail) => { const u = JSON.parse(await sql(`select row_to_json(x) from (select id, email from auth.users where email = ${lit(mail)}) x`)), exp = Math.floor(Date.now() / 1e3) + 3600; return { access_token: `${b64({ alg: "none" })}.${b64({ sub: u.id, exp })}.x`, token_type: "bearer", expires_in: 3600, expires_at: exp, refresh_token: u.email, user: { ...u, aud: "authenticated", app_metadata: {}, user_metadata: {} } }; };
const auth = async (what, body, url) => {
  if (what === "signup") { try { await sql(`set role supabase_auth_admin; insert into auth.users (email, encrypted_password, raw_user_meta_data) values (${lit(body.email)}, extensions.crypt(${lit(body.password)}, extensions.gen_salt('bf')), ${lit(JSON.stringify(body.data ?? {}))}::jsonb)`); } catch (e) { return e.code === "23505" ? [422, { msg: "User already registered" }] : [500, { msg: "Database error saving new user" }]; } return [200, await session(body.email)]; }
  if (what === "token" && url.searchParams.get("grant_type") === "refresh_token") return [200, await session(body.refresh_token)];
  if (what === "token") return (await sql(`select count(*) from auth.users where email = ${lit(body.email)} and encrypted_password = extensions.crypt(${lit(body.password)}, encrypted_password)`)) === "1" ? [200, await session(body.email)] : [400, { msg: "Invalid login credentials" }];
  return [204, null];
};
const rest = async (req, url, body) => {
  const parts = url.pathname.split("/").slice(3), P = url.searchParams, want = req.headers.prefer ?? "", one = /pgrst\.object/.test(req.headers.accept ?? "");
  if (parts[0] === "rpc") { const r = await as(req, `select to_json(public.${id(parts[1])}(${Object.entries(body ?? {}).map(([k, v]) => `${id(k)} => ${v === null ? "null" : lit(v)}`)}))`); return [200, r ? JSON.parse(r) : null]; }
  const t = id(parts[0]), where = [...P].filter(([k]) => !["select", "order", "offset", "limit", "columns", "on_conflict"].includes(k)).map(([k, v]) => { if (!v.startsWith("eq.")) throw new Error(`only eq is supported here: ${v}`); return `${id(k)} = ${lit(v.slice(3))}`; }).join(" and ") || "true";
  const cols = (P.get("select") || "*").match(/\w+\([^)]*\)|[^,]+/g).map((c) => { c = c.trim(); const e = /^(\w+)\((.*)\)$/.exec(c); return e ? `(select row_to_json(e) from (select ${e[2]} from public.${id(e[1])} z where z.agent_id = t.id) e) as ${id(e[1])}` : c === "*" ? "t.*" : `t.${id(c)}`; }).join(", ");
  const give = /return=representation/.test(want), json = body && lit(JSON.stringify([].concat(body))), names = body && [...new Set([].concat(body).flatMap(Object.keys))].map(id); let q;
  if (req.method === "GET") q = `select ${cols} from public.${t} t where ${where} ${P.get("order") ? `order by ${P.get("order").split(",").map((o) => id(o.split(".")[0]) + (o.endsWith(".desc") ? " desc" : ""))}` : ""} limit ${+(P.get("limit") ?? 1000)} offset ${+(P.get("offset") ?? 0)}`;
  else {
    if (req.method === "POST") { q = `insert into public.${t} as t (${names}) select ${names} from json_populate_recordset(null::public.${t}, ${json})`; if (/merge-duplicates/.test(want)) q += ` on conflict (${await sql(`select string_agg(quote_ident(attname), ',') from pg_index join pg_attribute on attrelid = indrelid and attnum = any(indkey) where indisprimary and indrelid = 'public.${t}'::regclass`)}) do update set ${names.map((n) => `${n} = excluded.${n}`)}`; }
    if (req.method === "PATCH") q = `update public.${t} t set ${names.map((n) => `${n} = j.${n}`)} from json_populate_recordset(null::public.${t}, ${json}) j where ${where.replace(/^"/, 't."')}`;
    if (req.method === "DELETE") q = `delete from public.${t} t where ${where}`;
    if (!give) { await as(req, q); return [req.method === "POST" ? 201 : 204, null]; } q += ` returning ${cols}`;
  }
  const rows = JSON.parse(await as(req, `with r as (${q}) select coalesce(json_agg(r), '[]') from r`)); if (!one) return [200, rows]; return rows.length === 1 ? [200, rows[0]] : [406, { code: "PGRST116", message: "not one row" }];
};
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2" }, root = path.resolve(site);
http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${port}`), say = (code, body) => { res.writeHead(code, { "content-type": "application/json" }); res.end(body === null || code === 204 ? undefined : JSON.stringify(body)); };
  try {
    if (/^\/(rest|auth)\/v1\//.test(url.pathname)) { let raw = ""; for await (const d of req) raw += d; const body = raw ? JSON.parse(raw) : null; return say(...(await (url.pathname.startsWith("/auth") ? auth(url.pathname.split("/")[3], body, url) : rest(req, url, body)))); }
    if (url.pathname === "/config.js") { res.writeHead(200, { "content-type": "text/javascript" }); return res.end(`export const SUPABASE_URL = location.origin; export const SUPABASE_KEY = "local";`); }
    let file = path.join(root, decodeURIComponent(url.pathname)); if (!file.startsWith(root)) return say(403, {}); if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html"); if (!fs.existsSync(file)) return say(404, {}); res.writeHead(200, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream" }); fs.createReadStream(file).pipe(res);
  } catch (e) { say(e.code === "42501" ? 403 : 400, { code: e.code, message: e.message }); }
}).listen(port, "127.0.0.1", () => console.log(`Open http://localhost:${port}/\nFirst admin: #convite=${first}`));
