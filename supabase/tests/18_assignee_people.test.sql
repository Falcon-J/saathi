-- Give a task to another member: who may be picked, and where it shows.
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('ffffffff-1111-1111-1111-ffffffffffff', 'owner-p@example.com', '{"full_name":"Olu"}', 'authenticated', 'authenticated'),
  ('ffffffff-2222-2222-2222-ffffffffffff', 'mate-p@example.com', '{"full_name":"Mira"}', 'authenticated', 'authenticated'),
  ('ffffffff-3333-3333-3333-ffffffffffff', 'out-p@example.com', '{"full_name":"Outi"}', 'authenticated', 'authenticated');
select set_config('request.jwt.claims', '{"sub":"ffffffff-1111-1111-1111-ffffffffffff","role":"authenticated"}', true);
create temp table ws as select (public.bootstrap_workspace() ->> 'workspace_id')::uuid as id;
insert into app.members (workspace_id, user_id) values ((select id from ws), 'ffffffff-2222-2222-2222-ffffffffffff');
select public.create_task((select id from ws), 'Review copy', 'Copy is reviewed'); -- SAA-3

select is(public.update_task((select id from ws), 'SAA-3', '{"assignee":"user:ffffffff-2222-2222-2222-ffffffffffff"}') ->> 'ok', 'true', 'a task goes to a member');
select is(public.update_task((select id from ws), 'SAA-3', '{"assignee":"user:ffffffff-3333-3333-3333-ffffffffffff"}') ->> 'code', 'not_found', 'but not to someone outside the workspace');
select is(public.task_view((select id from ws), 'SAA-3') -> 'task' ->> 'assignee', 'user:ffffffff-2222-2222-2222-ffffffffffff', 'the page says who');
select is(public.task_view((select id from ws), 'SAA-3') -> 'task' ->> 'person', 'Mira', 'by name');
select is((select t ->> 'person' from jsonb_array_elements(public.home_view((select id from ws)) -> 'tasks') t where t ->> 'ref' = 'SAA-3'), 'Mira', 'so does the Home row');
select is((select t ->> 'mine' from jsonb_array_elements(public.home_view((select id from ws)) -> 'tasks') t where t ->> 'ref' = 'SAA-3'), 'false', 'and it is not mine');
select is(jsonb_array_length(public.home_view((select id from ws)) -> 'people'), 2, 'Home lists both members');
select * from finish();
rollback;
