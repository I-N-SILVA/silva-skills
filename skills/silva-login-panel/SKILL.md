---
name: silva-login-panel
description: Give a site or MVP a real database and private logins fast, on Supabase, with invite links, passwords, teams and three access levels, no server and no email service. One command creates the database, runs the tables, turns logins on and connects the site. Use when the user says "add a login", "people need to log in", "client portal", "members area", "admin panel", "set up Supabase", "connect a database", "make this MVP real", or turns a local HTML tool into something a team can share. NOT for a site that only needs a contact form, and NOT for payments.
---

# silva-login-panel

From a page that keeps everything in one browser to a tool a team signs in to.

1. Copy `kit/1-login.sql` to `<project>/supabase/`, and `kit/login.js` plus `kit/supabase.js` next to the page's scripts. The page reads `site/config.js`
   (`SUPABASE_URL`, `SUPABASE_KEY`). Empty means demo data in the browser, so there is something to show before any account exists.
2. Write `<project>/supabase/2-yours.sql` from `kit/example/2-yours.sql`: tables, `select private.close_all();`, then only the grants and policies you mean.
   Who sees what is decided there and nowhere else. Policies use `private.access()`, `private.team()`, `private.runs(team_id)`.
3. Copy `kit/example/access.sql` and rewrite it as the list of things nobody should be able to do. Run it in a throwaway Postgres after `kit/tests/stub.sql` and your two files.
4. `node kit/local.mjs <site> <1-login.sql> <2-yours.sql>` serves the site already connected to a real Postgres on this Mac (Docker). Click through every role there.
5. Live: `node scripts/new-database.mjs --folder <project> --name "..." --admin "..." --site https://... --panel panel/`. The user makes the access token and types it in.
   It asks before creating anything, never saves the token, and ends by asking the new database a question as a visitor would.

Rules
- Email confirmation is off on purpose, so the invite link is the proof of who somebody is. The database refuses an account without one. Don't remove that trigger.
- Only the public key goes in the page. A free database pauses after a quiet week and has no automatic backups: give the panel a backup button and say so.
- People's private notes live in their own table, because a person can read their own row.

Proven on a local Postgres and against a mock of the setup API. Not yet run on a real Supabase project: note here what differed the first time.
