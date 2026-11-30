-- The Plan page's read: tasks with what they wait on, and who may read it.
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);
truncate app.workspaces cascade; -- local e2e runs leave workspaces behind

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('99999999-9999-9999-9999-999999999999', 'plan@example.com', '{"full_name":"Ria"}', 'authenticated', 'authenticated'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'outsider@example.com', '{}', 'authenticated', 'authenticated');
select set_config('request.jwt.claims', '{"sub":"99999999-9999-9999-9999-999999999999","role":"authenticated"}', true);
create temp table ws as select (public.bootstrap_workspace() ->> 'workspace_id')::uuid as id;
create function pg_temp.v() returns jsonb language sql as $$ select public.plan_view((select id from ws)) $$;

select is(jsonb_array_length(pg_temp.v() -> 'tasks'), 2, 'a new workspace has its two sample tasks');
select is(pg_temp.v() #>> '{tasks,1,waits}', '["SAA-1"]', 'SAA-2 waits on SAA-1');
select is(pg_temp.v() #>> '{tasks,0,waits}', '[]', 'and SAA-1 waits on nothing');
select is(pg_temp.v() #>> '{tasks,1,group}', 'wait', 'a waiting task is in the Waiting group');
select is(pg_temp.v() #>> '{tasks,0,agent}', 'demo-agent', 'a task shows its agent');
select is(jsonb_array_length(pg_temp.v() -> 'agents'), 1, 'the agents are listed for New task');

select public.create_task((select id from ws), 'Add a health check', 'It returns 200.', p_waits_on => array['SAA-2']);
select is(pg_temp.v() #>> '{tasks,2,waits}', '["SAA-2"]', 'a new task shows the link it was made with');

select set_config('t.ws', (select id::text from ws), true);
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);
set local role authenticated;
select throws_ok(format('select public.plan_view(%L)', current_setting('t.ws')), '42501', 'forbidden', 'an outsider cannot read the plan');
reset role;
select * from finish();
rollback;
