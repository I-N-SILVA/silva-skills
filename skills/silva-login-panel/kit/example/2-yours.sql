-- Example second file: people moving through stages, private notes, a public contact form. Swap in your own tables.
insert into public.teams (name) values ('First Team'), ('Second Team'), ('Third Team');

create table public.agents (
  id uuid primary key default gen_random_uuid(), user_id uuid unique references auth.users on delete set null, old_id text unique,
  name text not null check (length(name) between 1 and 120), phone text check (phone ~ '^[0-9]{8,15}$'),
  team_id uuid not null references public.teams, roles text[] not null default '{}' check (roles <@ array['Connectors', 'Builder', 'Master Builder', 'Agency Builder']),
  stage smallint not null default 0 check (stage between 0 and 9), since timestamptz not null default now(), stage_since timestamptz not null default now(),
  spent jsonb not null default '{}', plan smallint not null default 0 check (plan between 0 and 8), asked boolean not null default false,
  photo text check (length(photo) < 60000 and photo like 'data:image/%'), check (plan = 0 or stage = 9));
create index agents_team on public.agents (team_id, stage);
create table public.agent_notes (agent_id uuid primary key references public.agents on delete cascade, body text not null default '' check (length(body) <= 5000), updated_at timestamptz not null default now());
create table public.stage_events (id bigint generated always as identity primary key, agent_id uuid not null references public.agents on delete cascade, from_stage smallint not null, to_stage smallint not null, at timestamptz not null default now(), by_user uuid);
create index stage_events_agent on public.stage_events (agent_id);
create table public.contacts (id uuid primary key default gen_random_uuid(), name text not null check (length(name) between 2 and 120), phone text not null check (phone ~ '^[0-9]{8,15}$'), state text not null default '' check (length(state) <= 60), stage smallint not null default 0 check (stage between 0 and 9), team_id uuid references public.teams on delete set null, status text not null default 'new' check (status in ('new', 'joined', 'closed')), created_at timestamptz not null default now());
create index contacts_recent on public.contacts (created_at);
create table private.knocks (who text not null, at timestamptz not null default now()); create index knocks_recent on private.knocks (at);

create function private.runs_agent(agent uuid) returns boolean language sql stable security definer set search_path = '' as $$ select coalesce((select private.runs(team_id) from public.agents where id = agent), false) $$;
create or replace function private.joined(p_user uuid, p_person uuid) returns void language sql security definer set search_path = '' as $$ update public.agents set user_id = p_user where id = p_person and user_id is null $$;

-- Moving stage, the same rules as the page
create function private.on_stage() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.stage = old.stage then return new; end if;
  new.spent := (select coalesce(jsonb_object_agg(k, v), '{}') from jsonb_each(old.spent) as e(k, v) where k::int < new.stage);
  if old.stage > 0 and new.stage > old.stage then new.spent := new.spent || jsonb_build_object(old.stage::text, greatest(0, floor(extract(epoch from now() - old.stage_since) / 86400))::int); end if;
  new.stage_since := now(); new.asked := false; if new.stage < 9 then new.plan := 0; end if;
  insert into public.stage_events (agent_id, from_stage, to_stage, by_user) values (new.id, old.stage, new.stage, auth.uid()); return new;
end $$;
create trigger on_stage before update of stage on public.agents for each row execute function private.on_stage();
-- Moving someone to another agency moves their login too. Deleting them deletes it.
create function private.on_agent_change() returns trigger language plpgsql security definer set search_path = '' as $$
begin if tg_op = 'DELETE' then delete from auth.users where id = old.user_id; else update public.members set team_id = new.team_id where user_id = new.user_id and access = 'member'; end if; return null; end $$;
create trigger on_agent_moved after update of team_id on public.agents for each row when (old.team_id is distinct from new.team_id) execute function private.on_agent_change();
create trigger on_agent_gone after delete on public.agents for each row when (old.user_id is not null) execute function private.on_agent_change();

create function public.ask_next_stage() returns void language sql security definer set search_path = '' as $$ update public.agents set asked = true where user_id = (select auth.uid()) and stage < 9 $$;
create function public.invite_agent(p_agent uuid) returns text language plpgsql security definer set search_path = '' as $$
declare a public.agents;
begin
  select * into a from public.agents where id = p_agent; if not found or not private.runs(a.team_id) then raise exception 'not_allowed'; end if;
  if a.user_id is not null then return public.invite_again(a.user_id); end if; return private.new_invite('member', a.team_id, a.id, a.name);
end $$;
-- The form on the website. Five an hour from one place, and the same phone twice in a day counts once.
create function public.send_contact(p_name text, p_phone text, p_state text, p_stage integer) returns void language plpgsql security definer set search_path = '' as $$
declare h json := nullif(current_setting('request.headers', true), '')::json; place text := private.hash(coalesce(h ->> 'cf-connecting-ip', h ->> 'x-forwarded-for', ''));
begin
  delete from private.knocks where at < now() - interval '1 hour';
  if (select count(*) from private.knocks where who = place) >= 5 or (select count(*) from private.knocks) >= 200 then raise exception 'too_many'; end if;
  insert into private.knocks (who) values (place);
  if exists (select from public.contacts where phone = p_phone and status = 'new' and created_at > now() - interval '1 day') then return; end if;
  insert into public.contacts (name, phone, state, stage) values (trim(p_name), p_phone, trim(coalesce(p_state, '')), p_stage);
end $$;

select private.close_all();
grant execute on function private.runs_agent to authenticated; grant execute on function public.ask_next_stage, public.invite_agent to authenticated; grant execute on function public.send_contact to anon, authenticated;
grant select, insert, delete on public.agents to authenticated; grant update (name, phone, team_id, roles, stage, plan, asked, since, photo) on public.agents to authenticated;
grant select, insert, update on public.agent_notes to authenticated; grant select on public.stage_events to authenticated; grant select, update (status, team_id) on public.contacts to authenticated;
create policy "see own row" on public.agents for select to authenticated using (user_id = (select auth.uid()));
create policy "leaders run their team" on public.agents for all to authenticated using (private.runs(team_id)) with check (private.runs(team_id));
create policy "leaders write notes" on public.agent_notes for all to authenticated using (private.runs_agent(agent_id)) with check (private.runs_agent(agent_id));
create policy "leaders see history" on public.stage_events for select to authenticated using (private.runs_agent(agent_id));
-- A new contact has no agency. Any leader can take it, and then only that agency sees it.
create policy "leaders see contacts" on public.contacts for select to authenticated using (private.runs(team_id) or (team_id is null and private.access() in ('admin', 'leader')));
create policy "leaders take contacts" on public.contacts for update to authenticated using (private.runs(team_id) or (team_id is null and private.access() in ('admin', 'leader'))) with check (private.runs(team_id) or private.access() = 'admin');
