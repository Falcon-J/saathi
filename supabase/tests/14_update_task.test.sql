-- Edit a task in place: fields, validation, the rule for held and finished work, and who may edit.
begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('bbbbbbbb-1111-1111-1111-bbbbbbbbbbbb', 'edit@example.com', '{"full_name":"Edie"}', 'authenticated', 'authenticated'),
  ('bbbbbbbb-2222-2222-2222-bbbbbbbbbbbb', 'edit-out@example.com', '{}', 'authenticated', 'authenticated');
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-1111-1111-1111-bbbbbbbbbbbb","role":"authenticated"}', true);
create temp table ws as select (public.bootstrap_workspace() ->> 'workspace_id')::uuid as id;
create temp table k as select (r ->> 'agent_id')::uuid as id, r ->> 'key' as key from (select public.create_agent((select id from ws)) as r) x;
select set_config('t.ws', (select id::text from ws), true);
select set_config('t.agent', (select id::text from k), true);
select public.create_task((select id from ws), 'Fix the typo', 'README is right', p_priority => 1::smallint);
create temp table ref as select max(number) as n from app.tasks where workspace_id = (select id from ws);
select set_config('t.ref', 'SAA-' || (select n from ref), true);

-- Every field can change, and history records which.
select is(public.update_task((select id from ws), current_setting('t.ref'),
  '{"title":"Fix the typos","done_when":"README and docs are right","scope":"docs/","priority":3,"details":"See #4"}') ->> 'ok', 'true', 'a task is edited');
select is((select title || '|' || done_when || '|' || scope || '|' || priority || '|' || details from app.tasks where number = (select n from ref) and workspace_id = (select id from ws)),
          'Fix the typos|README and docs are right|docs/|3|See #4', 'every field is saved');
select is((select data -> 'fields' from app.events where kind = 'task.edited' and task_id = (select id from app.tasks where number = (select n from ref) and workspace_id = (select id from ws))),
          '["title","done_when","scope","priority","details"]'::jsonb, 'history names the fields');
select is(public.update_task((select id from ws), current_setting('t.ref'), '{"title":"Fix the typos"}') ->> 'changed', 'false', 'saving the same thing changes nothing');
select is(public.update_task((select id from ws), current_setting('t.ref'), '{"scope":""}') ->> 'ok', 'true', 'an empty field clears it');
select is((select scope from app.tasks where number = (select n from ref) and workspace_id = (select id from ws)), null, 'to null');

-- Validation.
select is(public.update_task((select id from ws), current_setting('t.ref'), '{"title":"  "}') ->> 'code', 'invalid', 'a title is required');
select is(public.update_task((select id from ws), current_setting('t.ref'), '{"priority":9}') ->> 'code', 'invalid', 'priority is 0 to 4');
select is(public.update_task((select id from ws), current_setting('t.ref'), '{"nope":1}') ->> 'code', 'invalid', 'unknown fields are refused');
select is(public.update_task((select id from ws), current_setting('t.ref'), '{"assignee":"00000000-0000-0000-0000-000000000000"}') ->> 'code', 'not_found', 'the agent must be in the workspace');

-- Assignee: an agent, me, or nobody.
select is(public.update_task((select id from ws), current_setting('t.ref'), jsonb_build_object('assignee', current_setting('t.agent'))) ->> 'ok', 'true', 'give it to an agent');
select is((select assignee_agent_id::text from app.tasks where number = (select n from ref) and workspace_id = (select id from ws)), current_setting('t.agent'), 'which sticks');
select public.update_task((select id from ws), current_setting('t.ref'), '{"assignee":"me"}');
select is((select assignee_user_id is not null and assignee_agent_id is null from app.tasks where number = (select n from ref) and workspace_id = (select id from ws)), true, 'me replaces the agent');

-- Held work: only priority moves. Stop the agent to change the rest.
select public.update_task((select id from ws), current_setting('t.ref'), jsonb_build_object('assignee', current_setting('t.agent')));
select public.agent_next_task((select key from k), current_setting('t.ref'));
select is(public.update_task((select id from ws), current_setting('t.ref'), '{"title":"New"}') ->> 'code', 'held', 'an agent is working on it, so the words are fixed');
select is(public.update_task((select id from ws), current_setting('t.ref'), '{"priority":4}') ->> 'ok', 'true', 'but priority can change');

-- Done work is closed.
update app.tasks set status = 'done', done_at = now(), holder_agent_id = null, lease_until = null where number = (select n from ref) and workspace_id = (select id from ws);
select is(public.update_task((select id from ws), current_setting('t.ref'), '{"priority":1}') ->> 'code', 'done', 'a finished task is closed');

select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-2222-2222-2222-bbbbbbbbbbbb","role":"authenticated"}', true);
set local role authenticated;
select throws_ok(format('select public.update_task(%L, %L, %L)', current_setting('t.ws'), current_setting('t.ref'), '{"priority":2}'), '42501', 'forbidden', 'an outsider cannot edit');
reset role;
select * from finish();
rollback;
