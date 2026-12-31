-- Logins for any small tool: teams, people, and invite links. No email service needed.
-- An admin or leader makes a link, sends it however they like, and the person picks their own password.
-- Your own tables go in a second file. See kits/login-panel/README.md.
create schema if not exists private;
create extension if not exists pgcrypto with schema extensions;

create table public.teams (id uuid primary key default gen_random_uuid(), name text not null unique check (length(trim(name)) between 1 and 80));
create table public.members (user_id uuid primary key references auth.users on delete cascade, access text not null check (access in ('admin', 'leader', 'member')), team_id uuid references public.teams, name text not null default '' check (length(name) <= 120), email text not null default '', check (access = 'admin' or team_id is not null));
create table private.invites (token_hash text primary key, access text not null, team_id uuid references public.teams on delete cascade, person_id uuid, name text not null default '', user_id uuid references auth.users on delete cascade, expires_at timestamptz not null default now() + interval '14 days');

create function private.access() returns text language sql stable security definer set search_path = '' as $$ select access from public.members where user_id = (select auth.uid()) $$;
create function private.team() returns uuid language sql stable security definer set search_path = '' as $$ select team_id from public.members where user_id = (select auth.uid()) $$;
create function private.runs(team uuid) returns boolean language sql stable security definer set search_path = '' as $$ select coalesce((select access = 'admin' or (access = 'leader' and team_id = team) from public.members where user_id = (select auth.uid())), false) $$;
create function private.hash(token text) returns text language sql immutable set search_path = '' as $$ select encode(sha256(convert_to(token, 'UTF8')), 'hex') $$;

-- Only the secret goes in the link, only its fingerprint stays here. A new link for the same person cancels the old one.
create function private.new_invite(p_access text, p_team uuid, p_person uuid, p_name text, p_user uuid default null) returns text language plpgsql security definer set search_path = '' as $$
declare secret text := encode(extensions.gen_random_bytes(24), 'hex');
begin
  delete from private.invites where expires_at < now() or person_id = p_person or user_id = p_user;
  insert into private.invites (token_hash, access, team_id, person_id, name, user_id) values (private.hash(secret), p_access, p_team, p_person, coalesce(trim(p_name), ''), p_user); return secret;
end $$;

-- What the page shows when the link opens.
create function public.invite_info(token text) returns json language sql stable security definer set search_path = '' as $$ select json_build_object('name', i.name, 'access', i.access, 'again', i.user_id is not null, 'email', coalesce(m.email, '')) from private.invites i left join public.members m on m.user_id = i.user_id where i.token_hash = private.hash(token) and i.expires_at > now() $$;

-- First time in: the account is only created if the link is good. Everybody else is turned away.
create function private.on_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
declare i private.invites;
begin
  delete from private.invites where token_hash = private.hash(coalesce(new.raw_user_meta_data ->> 'invite', '')) and user_id is null and expires_at > now() returning * into i;
  if not found then raise exception 'invite_needed'; end if;
  insert into public.members (user_id, access, team_id, name, email) values (new.id, i.access, i.team_id, i.name, lower(coalesce(new.email, '')));
  perform private.joined(new.id, i.person_id); return new;
end $$;
-- Your project replaces this one to tie the login to its own row.
create function private.joined(p_user uuid, p_person uuid) returns void language sql security definer set search_path = '' as $$ select $$;
create trigger on_new_user after insert on auth.users for each row execute function private.on_new_user();

-- Forgot the password: a leader makes a new link, the person picks a new one, and every open session ends.
create function public.new_password(token text, password text) returns text language plpgsql security definer set search_path = '' as $$
declare who uuid; mail text;
begin
  if length(password) < 8 or octet_length(password) > 72 then raise exception 'weak_password'; end if;
  delete from private.invites where token_hash = private.hash(token) and user_id is not null and expires_at > now() returning user_id into who;
  if not found then raise exception 'invite_needed'; end if;
  update auth.users set encrypted_password = extensions.crypt(password, extensions.gen_salt('bf', 10)), updated_at = now() where id = who returning email into mail;
  delete from auth.sessions where user_id = who; return mail;
end $$;

create function public.invite_staff(p_access text, p_team uuid, p_name text) returns text language plpgsql security definer set search_path = '' as $$
begin
  if private.access() is distinct from 'admin' or p_access not in ('admin', 'leader') or (p_access = 'leader' and p_team is null) then raise exception 'not_allowed'; end if;
  return private.new_invite(p_access, case when p_access = 'leader' then p_team end, null, p_name);
end $$;
create function public.invite_again(p_user uuid) returns text language plpgsql security definer set search_path = '' as $$
declare m public.members;
begin
  select * into m from public.members where user_id = p_user;
  if not found or not (private.access() = 'admin' or (m.access = 'member' and private.runs(m.team_id))) then raise exception 'not_allowed'; end if;
  return private.new_invite(m.access, m.team_id, null, m.name, p_user);
end $$;
create function public.remove_login(p_user uuid) returns void language plpgsql security definer set search_path = '' as $$
declare m public.members;
begin
  select * into m from public.members where user_id = p_user;
  if not found or p_user = auth.uid() or not (private.access() = 'admin' or (m.access = 'member' and private.runs(m.team_id))) then raise exception 'not_allowed'; end if;
  delete from auth.users where id = p_user;
end $$;

-- Call this at the end of the second file. It closes everything, then opens only what is listed.
create function private.close_all() returns void language plpgsql set search_path = '' as $$
declare t text;
begin
  for t in select tablename from pg_catalog.pg_tables where schemaname = 'public' loop execute format('alter table public.%I enable row level security; revoke all on public.%I from anon, authenticated', t, t); end loop;
  revoke all on all functions in schema public from public, anon, authenticated; revoke all on all functions in schema private from public, anon, authenticated; revoke all on schema private from public, anon;
  grant usage on schema private to authenticated; grant execute on function private.access, private.team, private.runs to authenticated;
  grant execute on function public.invite_info, public.new_password to anon, authenticated; grant execute on function public.invite_staff, public.invite_again, public.remove_login to authenticated;
  grant select on public.members to authenticated; grant select, insert, update, delete on public.teams to authenticated;
end $$;
create policy "see teams" on public.teams for select to authenticated using (private.access() = 'admin' or id = (select private.team()));
create policy "admins edit teams" on public.teams for all to authenticated using (private.access() = 'admin') with check (private.access() = 'admin');
create policy "see people" on public.members for select to authenticated using (user_id = (select auth.uid()) or private.runs(team_id) or private.access() = 'admin');
