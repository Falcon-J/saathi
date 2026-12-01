-- Planner permission: workers read and comment, only an owner-approved agent creates, edits and links tasks.
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('88888888-1111-1111-1111-888888888888', 'plan@example.com', '{"full_name":"Plan"}', 'authenticated', 'authenticated');
select set_config('request.jwt.claims', '{"sub":"88888888-1111-1111-1111-888888888888","role":"authenticated"}', true);
create temp table ws as select (public.bootstrap_workspace() ->> 'workspace_id')::uuid as id;
create temp table a as select public.create_agent((select id from ws)) as r;
create temp table k as select r ->> 'key' as key, (r ->> 'agent_id')::uuid as id from a;

select is(public.agent_caps((select key from k)) ->> 'can_plan', 'false', 'a new agent can not plan');
select is(public.agent_create_task((select key from k), 'Nope') ->> 'code', 'forbidden', 'so create_task is refused');
select is(public.agent_add_comment((select key from k), 'SAA-1', 'Looks risky.') ->> 'ok', 'true', 'but any agent can comment');
select is((select count(*)::int from app.events where kind = 'task.commented' and agent_id = (select id from k)), 1, 'and the comment shows the agent');
select is(jsonb_array_length(public.agent_list_tasks((select key from k)) -> 'tasks') > 0, true, 'any agent can list tasks');

select public.set_agent_can_plan((select id from ws), (select id from k), true);
select is(public.agent_caps((select key from k)) ->> 'can_plan', 'true', 'an owner can let it plan');
create temp table made as select public.agent_create_task((select key from k), 'Plan it', 'It is planned.', null, 1::smallint, null, array['SAA-1']) as r;
select is((select r ->> 'ok' from made), 'true', 'a planner creates a task');
select is((select count(*)::int from app.task_links l join app.tasks t on t.id = l.after_id where t.title = 'Plan it'), 1, 'and its waits_on is linked');
select is(public.agent_update_task((select key from k), (select r ->> 'ref' from made), '{"title":"Plan it well"}') ->> 'changed', 'true', 'it can edit a task nobody started');
select is(public.agent_update_task((select key from k), (select r ->> 'ref' from made), '{"cancel":true}') ->> 'cancelled', 'true', 'and cancel it');
select is(public.agent_update_task((select key from k), 'SAA-99', '{"title":"x"}') ->> 'ok', 'false', 'a missing task is an error');
select is(public.agent_link_tasks((select key from k), 'SAA-1', 'SAA-1') ->> 'ok', 'false', 'a task can not wait on itself');
select is((select e ->> 'can_plan' from jsonb_array_elements(public.agents_view((select id from ws)) -> 'agents') e where e ->> 'id' = (select id::text from k)), 'true', 'the agents page sees the permission');
select is(public.agents_view((select id from ws)) ->> 'owner', 'true', 'and whether you are an owner');
select * from finish();
rollback;
