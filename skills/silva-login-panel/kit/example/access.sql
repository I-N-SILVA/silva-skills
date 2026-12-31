create function pg_temp.ok(what text, yes boolean) returns void language plpgsql as $$ begin if yes is not true then raise exception 'FAILED: %', what; end if; raise notice 'ok  %', what; end $$;
create function pg_temp.fails(what text, q text) returns void language plpgsql as $$ begin begin execute q; exception when others then raise notice 'ok  % (%)', what, sqlerrm; return; end; raise exception 'FAILED, it was allowed: %', what; end $$;
create function pg_temp.login(mail text) returns void language sql security definer as $$ select set_config('test.uid', coalesce((select id::text from auth.users where email = mail), ''), false) $$;
create function pg_temp.team(n text) returns uuid language sql security definer as $$ select id from public.teams where name = n $$;
create function pg_temp.agent(n text) returns uuid language sql security definer as $$ select id from public.agents where name = n $$;
create function pg_temp.join(mail text, token text) returns void language sql security definer as $$ insert into auth.users (email, encrypted_password, raw_user_meta_data) values (mail, 'x', jsonb_build_object('invite', token)) $$;
grant execute on all functions in schema pg_temp to public; create temp table keep (k text primary key, v text); grant all on keep to public;
insert into public.agents (name, phone, team_id, stage, stage_since, since, spent) values ('Ana Souza', '14075550100', pg_temp.team('First Team'), 3, now() - interval '15 days', now() - interval '40 days', '{"1":5,"2":20}'), ('Bia Lima', '14075550101', pg_temp.team('Second Team'), 1, now() - interval '5 days', now() - interval '5 days', '{}');
insert into public.agent_notes select id, 'nota secreta' from public.agents;
insert into keep values ('admin', private.new_invite('admin', null, null, 'Admin'));

set role anon; select set_config('test.uid', '', false);
select pg_temp.fails('a visitor cannot read ' || t, 'select * from public.' || t) from unnest(array['agents', 'agent_notes', 'contacts', 'members', 'teams', 'stage_events']) t;
select pg_temp.fails('a visitor cannot make a link', $$select public.invite_staff('admin', null, 'x')$$); select pg_temp.fails('nor reach the private part', 'select * from private.invites');
select pg_temp.ok('a good link says who it is for', public.invite_info((select v from keep where k = 'admin')) ->> 'name' = 'Admin'); select pg_temp.ok('a made up link says nothing', public.invite_info('nope') is null and public.invite_info(null) is null);
select pg_temp.fails('nobody gets an account without a link', $$select pg_temp.join('stranger@x.test', null)$$); select pg_temp.fails('or with a made up one', $$select pg_temp.join('stranger@x.test', 'abc')$$);
select pg_temp.join('admin@x.test', (select v from keep where k = 'admin')); select pg_temp.fails('a link works once', $$select pg_temp.join('two@x.test', (select v from keep where k = 'admin'))$$);

select pg_temp.login('admin@x.test'); set role authenticated;
insert into keep values ('lia', public.invite_staff('leader', pg_temp.team('First Team'), 'Lia')), ('wes', public.invite_staff('leader', pg_temp.team('Second Team'), 'Wes'));
select pg_temp.fails('a leader needs an agency', $$select public.invite_staff('leader', null, 'x')$$); reset role; select pg_temp.join('lia@x.test', (select v from keep where k = 'lia')); select pg_temp.join('wes@x.test', (select v from keep where k = 'wes'));

select pg_temp.login('lia@x.test'); set role authenticated;
insert into keep values ('old', public.invite_agent(pg_temp.agent('Ana Souza'))); insert into keep values ('ana', public.invite_agent(pg_temp.agent('Ana Souza')));
select pg_temp.fails('a leader cannot invite another agency''s person', $$select public.invite_agent(pg_temp.agent('Bia Lima'))$$); select pg_temp.fails('or make staff', $$select public.invite_staff('admin', null, 'x')$$);
reset role; select pg_temp.fails('a newer link cancels the older one', $$select pg_temp.join('ana@x.test', (select v from keep where k = 'old'))$$); select pg_temp.join('ana@x.test', (select v from keep where k = 'ana'));
select pg_temp.ok('the login is tied to the right person', (select u.email from public.agents a join auth.users u on u.id = a.user_id where a.name = 'Ana Souza') = 'ana@x.test');
update private.invites set expires_at = now(); insert into keep values ('late', private.new_invite('admin', null, null, 'Late')); update private.invites set expires_at = now() - interval '1 second'; select pg_temp.fails('an expired link does nothing', $$select pg_temp.join('late@x.test', (select v from keep where k = 'late'))$$);

select pg_temp.login('ana@x.test'); set role authenticated;
select pg_temp.ok('an agent sees only their own row', (select array_agg(name) from public.agents) = array['Ana Souza']); select pg_temp.ok('and never the notes', (select count(*) from public.agent_notes) = 0); select pg_temp.ok('or the contacts', (select count(*) from public.contacts) = 0);
update public.agents set stage = 9; select pg_temp.ok('an agent cannot move themselves', (select stage from public.agents) = 3); select pg_temp.fails('or make themselves admin', $$update public.members set access = 'admin'$$); select pg_temp.fails('or make links', $$select public.invite_agent(pg_temp.agent('Ana Souza'))$$);
select public.ask_next_stage(); select pg_temp.ok('an agent can say they finished', (select asked from public.agents));

reset role; select pg_temp.login('wes@x.test'); set role authenticated;
select pg_temp.ok('a leader sees only their agency', (select array_agg(name) from public.agents) = array['Bia Lima'] and (select count(*) from public.agent_notes) = 1 and (select array_agg(name) from public.members) = array['Wes'] and (select count(*) from public.teams) = 1);
select pg_temp.fails('a leader cannot push someone into another agency', format('update public.agents set team_id = %L', pg_temp.team('First Team'))); select pg_temp.fails('or add people there', format('insert into public.agents (name, team_id) values (''Z'', %L)', pg_temp.team('First Team')));
select pg_temp.fails('or reset their password', $$select public.invite_again((select user_id from public.agents limit 1))$$); select pg_temp.fails('or attach a login by hand', $$update public.agents set user_id = auth.uid()$$); select pg_temp.fails('or rename agencies', $$insert into public.teams (name) values ('Nova')$$);
update public.agents set stage = 9; update public.agents set plan = 2; select pg_temp.ok('a leader moves their people', (select stage = 9 and plan = 2 and spent = '{"1":5}' and stage_since > now() - interval '1 minute' from public.agents));
update public.agents set stage = 1; select pg_temp.ok('going back clears the plan and what came after', (select plan = 0 and spent = '{}' from public.agents)); select pg_temp.ok('and the history keeps it', (select count(*) from public.stage_events) = 2); select pg_temp.fails('nobody rewrites the days by hand', $$update public.agents set spent = '{}'$$);
select pg_temp.fails('a photo must be a picture', $$update public.agents set photo = 'javascript:alert(1)'$$);

reset role; select set_config('test.uid', '', false); select set_config('request.headers', '{"cf-connecting-ip":"1.1.1.1"}', false); set role anon;
select public.send_contact(' Caio Reis ', '14075550102', 'Flórida', 3); select public.send_contact('Caio Reis', '14075550102', '', 3); select pg_temp.fails('a bad phone is refused', $$select public.send_contact('Xis', 'abc', '', 0)$$);
select public.send_contact('Dora', '14075550103', null, 0), public.send_contact('Edu', '14075550104', null, 0), public.send_contact('Fia', '14075550105', null, 0); select pg_temp.fails('the sixth in an hour is stopped', $$select public.send_contact('Gil', '14075550106', null, 0)$$);
select set_config('request.headers', '{"cf-connecting-ip":"2.2.2.2"}', false); select public.send_contact('Gil', '14075550106', null, 0); reset role; select pg_temp.ok('the same person twice is one contact', (select count(*) from public.contacts) = 5);
select pg_temp.login('wes@x.test'); set role authenticated; update public.contacts set team_id = private.team(), status = 'joined' where phone = '14075550102'; reset role; select pg_temp.login('lia@x.test'); set role authenticated; select pg_temp.ok('a contact Wes took is no longer shown to Lia', (select count(*) from public.contacts) = 4);

insert into keep values ('again', public.invite_agent(pg_temp.agent('Ana Souza'))); reset role; insert into auth.sessions (user_id) select id from auth.users where email = 'ana@x.test'; select set_config('test.uid', '', false); set role anon;
select pg_temp.ok('the new password link knows who it is', public.invite_info((select v from keep where k = 'again')) ->> 'email' = 'ana@x.test'); select pg_temp.fails('a short password is refused', $$select public.new_password((select v from keep where k = 'again'), 'abc')$$); select pg_temp.fails('it cannot open a second account', $$select pg_temp.join('spy@x.test', (select v from keep where k = 'again'))$$);
select pg_temp.ok('the password changes', public.new_password((select v from keep where k = 'again'), 'uma senha boa') = 'ana@x.test'); select pg_temp.fails('once', $$select public.new_password((select v from keep where k = 'again'), 'outra senha boa')$$);
reset role; select pg_temp.ok('it is stored scrambled, and old sessions end', (select encrypted_password = extensions.crypt('uma senha boa', encrypted_password) from auth.users where email = 'ana@x.test') and (select count(*) from auth.sessions) = 0);

select pg_temp.login('admin@x.test'); set role authenticated; select pg_temp.ok('an admin sees everyone', (select count(*) from public.agents) = 2 and (select count(*) from public.members) = 4);
select pg_temp.fails('an admin cannot lock themselves out', 'select public.remove_login(auth.uid())'); select pg_temp.fails('an agency with people cannot be deleted', $$delete from public.teams where name = 'Second Team'$$); delete from public.teams where name = 'Third Team'; insert into public.teams (name) values ('Nova Capital'); select pg_temp.ok('admins add and remove agencies', (select count(*) from public.teams) = 3);
update public.agents set team_id = pg_temp.team('Nova Capital') where name = 'Ana Souza'; select pg_temp.ok('moving a person moves their login', (select team_id from public.members where email = 'ana@x.test') = pg_temp.team('Nova Capital'));
delete from public.agents where name = 'Ana Souza'; select pg_temp.ok('deleting a person ends their login', (select count(*) from public.members where email = 'ana@x.test') = 0); select public.remove_login((select user_id from public.members where email = 'wes@x.test')); select pg_temp.ok('and an admin can remove a leader', (select count(*) from public.members) = 2);
