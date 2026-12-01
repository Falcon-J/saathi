-- Cancel a task (frees its agent, unblocks what waited, leaves lists) and finish a task that is yours.
begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('cccccccc-1111-1111-1111-cccccccccccc', 'cancel@example.com', '{"full_name":"Cam"}', 'authenticated', 'authenticated'),
  ('cccccccc-2222-2222-2222-cccccccccccc', 'cancel-out@example.com', '{}', 'authenticated', 'authenticated');
select set_config('request.jwt.claims', '{"sub":"cccccccc-1111-1111-1111-cccccccccccc","role":"authenticated"}', true);
create temp table ws as select (public.bootstrap_workspace() ->> 'workspace_id')::uuid as id;
create temp table k as select (r ->> 'agent_id')::uuid as id, r ->> 'key' as key from (select public.create_agent((select id from ws)) as r) x;
select set_config('t.ws', (select id::text from ws), true);
select public.create_task((select id from ws), 'A', 'a done', p_assignee_agent => (select id from k)); -- SAA-3
select public.create_task((select id from ws), 'B', 'b done', p_waits_on => array['SAA-3']);          -- SAA-4 waits on 3
select public.create_task((select id from ws), 'C', 'c done', p_waits_on => array['SAA-3', 'SAA-1']); -- SAA-5 waits on 3 and 1
select public.create_task((select id from ws), 'Mine', p_assign_me => true);                          -- SAA-6
select public.create_task((select id from ws), 'After mine', 'x', p_waits_on => array['SAA-6']);      -- SAA-7
select public.agent_next_task((select key from k), 'SAA-3');

-- Cancel a held task: the agent is freed, what waited on it moves on, and it leaves the lists.
select is(public.cancel_task((select id from ws), 'SAA-3') ->> 'freed', 'agent-1', 'cancel frees the agent holding it');
select is((select cancelled_at is not null and status = 'done' and done_at is null and holder_agent_id is null from app.tasks where workspace_id = (select id from ws) and number = 3), true, 'it is closed and cancelled');
select is((select status from app.tasks where workspace_id = (select id from ws) and number = 4), 'ready', 'a task that waited only on it is Ready');
select is((select status || waits_left from app.tasks where workspace_id = (select id from ws) and number = 5), 'waiting1', 'one that waits on more keeps waiting');
select is((select count(*)::int from app.task_links where before_id = (select id from app.tasks where workspace_id = (select id from ws) and number = 3) or after_id = (select id from app.tasks where workspace_id = (select id from ws) and number = 3)), 0, 'its links are gone');
select is(public.agent_next_task((select key from k), 'SAA-3') ->> 'code', 'taken', 'an agent can''t claim it');
select is((select count(*)::int from jsonb_array_elements(public.home_view((select id from ws)) -> 'tasks') t where t ->> 'ref' = 'SAA-3'), 0, 'Home doesn''t list it');
select is((select count(*)::int from jsonb_array_elements(public.plan_view((select id from ws)) -> 'tasks') t where t ->> 'ref' = 'SAA-3'), 0, 'neither does Plan');
select is(public.task_view((select id from ws), 'SAA-3') -> 'task' ->> 'cancelled_at' is not null, true, 'the page still opens and says so');
select is(public.cancel_task((select id from ws), 'SAA-3') ->> 'code', 'done', 'cancelling twice says so');
select is(public.cancel_task((select id from ws), 'SAA-99') ->> 'code', 'not_found', 'an unknown task is not found');
select is((select data -> 'unlocked' from app.events where kind = 'task.cancelled' limit 1), '["SAA-4"]'::jsonb, 'history names what it unlocked');

-- Finishing your own task unblocks what waited on it.
select is(public.complete_task((select id from ws), 'SAA-4') ->> 'code', 'not_yours', 'only the assignee can mark it done');
select is(public.complete_task((select id from ws), 'SAA-6') -> 'unlocked', '["SAA-7"]'::jsonb, 'marking your task done unlocks the next');
select is((select status || (done_at is not null) from app.tasks where workspace_id = (select id from ws) and number = 6), 'donetrue', 'and it is done');
select is(public.complete_task((select id from ws), 'SAA-6') ->> 'code', 'not_ready', 'twice is refused');

select set_config('request.jwt.claims', '{"sub":"cccccccc-2222-2222-2222-cccccccccccc","role":"authenticated"}', true);
set local role authenticated;
select throws_ok(format('select public.cancel_task(%L, %L)', current_setting('t.ws'), 'SAA-4'), '42501', 'forbidden', 'an outsider cannot cancel');
reset role;
select * from finish();
rollback;
