-- Getting started: three steps from what happened, the demo agent's key, and who may use them.
begin;
create extension if not exists pgtap with schema extensions;
select plan(17);
truncate app.workspaces cascade; -- local e2e runs leave workspaces behind

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('99999999-9999-9999-9999-999999999999', 'gs@example.com', '{"full_name":"Ria"}', 'authenticated', 'authenticated'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'outsider@example.com', '{}', 'authenticated', 'authenticated');
select set_config('request.jwt.claims', '{"sub":"99999999-9999-9999-9999-999999999999","role":"authenticated"}', true);
create temp table ws as select (public.bootstrap_workspace() ->> 'workspace_id')::uuid as id;
create function pg_temp.v() returns jsonb language sql as $$ select public.getting_started_view((select id from ws)) $$;

select is(pg_temp.v() -> 'show', 'true'::jsonb, 'a new workspace shows the steps');
select is(pg_temp.v() #>> '{demo,state}', 'idle', 'the sample task has not started');
select is(pg_temp.v() #>> '{demo,ref}', 'SAA-1', 'and it is SAA-1');

create temp table k as select public.start_demo((select id from ws)) ->> 'key' as key;
select ok((select key from k) ~ '^sk_live_[A-Za-z0-9]{32}$', 'the demo agent gets a key');
select is((select count(*)::int from app.agent_keys a join app.agents g on g.id = a.agent_id
            where g.workspace_id = (select id from ws) and g.client = 'demo' and a.revoked_at is null), 1, 'and only one live key');

select public.agent_next_task((select key from k));
select is(pg_temp.v() #>> '{demo,state}', 'working', 'once the agent claims it, it is working');
select is(public.start_demo((select id from ws)) ->> 'code', 'started', 'a run in progress is not started twice');
select is(pg_temp.v() -> 'pending', 'null'::jsonb, 'no real agent is waiting yet');
select public.agent_heartbeat((select key from k), 'SAA-1', 1, '["Find typos","Fix them"]', 1);
select public.agent_submit((select key from k), 'SAA-1', 1, 'Fixed two typos.', '[{"name":"spellcheck","result":"pass"}]');
select is(pg_temp.v() #>> '{demo,state}', 'review', 'its proof needs you');
update app.agent_keys set created_at = now() - interval '1 minute'; -- the fresh-key guard is for two tabs, not a person who sends back
select public.send_back_task((select id from ws), 'SAA-1', 'Look again.');
select is(public.start_demo((select id from ws)) ->> 'code', 'started', 'a reload does not run the demo again');
create temp table k2 as select public.start_demo((select id from ws), true) ->> 'key' as key;
select ok((select key from k2) is not null, 'but Send back does');
select public.agent_next_task((select key from k2));
select public.agent_submit((select key from k2), 'SAA-1', 2, 'Fixed it again.', '[{"name":"spellcheck","result":"pass"}]');
select public.approve_task((select id from ws), 'SAA-1');
select is(pg_temp.v() #>> '{demo,state}', 'done', 'approving finishes step one');
select is(pg_temp.v() -> 'show', 'true'::jsonb, 'the other steps remain');

create temp table pend as select public.create_agent((select id from ws)) ->> 'agent_id' as id;
select is(pg_temp.v() ->> 'pending', (select id from pend), 'a made agent that never called in is offered again');
select public.skip_connect((select id from ws));
select public.create_task((select id from ws), 'Add a health check', 'It returns 200.');
select is(pg_temp.v() -> 'show', 'false'::jsonb, 'skip and a task of your own finish the list');

select set_config('t.ws', (select id::text from ws), true);
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);
set local role authenticated;
select throws_ok(format('select public.start_demo(%L)', current_setting('t.ws')), '42501', 'forbidden', 'an outsider cannot start the demo');
select throws_ok(format('select public.getting_started_view(%L)', current_setting('t.ws')), '42501', 'forbidden', 'or read the steps');
reset role;
select * from finish();
rollback;
