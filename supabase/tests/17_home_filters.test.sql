-- Home's rows carry what the list filters and sorts on, and the agent pickers leave out revoked agents.
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('eeeeeeee-1111-1111-1111-eeeeeeeeeeee', 'filters@example.com', '{"full_name":"Fil"}', 'authenticated', 'authenticated');
select set_config('request.jwt.claims', '{"sub":"eeeeeeee-1111-1111-1111-eeeeeeeeeeee","role":"authenticated"}', true);
create temp table ws as select (public.bootstrap_workspace() ->> 'workspace_id')::uuid as id;
create temp table k as select (r ->> 'agent_id')::uuid as id from (select public.create_agent((select id from ws)) as r) x;
select public.create_task((select id from ws), 'Mine', p_priority => 4::smallint, p_assign_me => true); -- SAA-3
create temp table row3 as select t as t from jsonb_array_elements(public.home_view((select id from ws)) -> 'tasks') t where t ->> 'ref' = 'SAA-3';

select is((select (t ->> 'priority')::int from row3), 4, 'a row has its priority');
select is((select (t ->> 'mine')::boolean from row3), true, 'and says it is yours');
select is((select (t ->> 'mine')::boolean from jsonb_array_elements(public.home_view((select id from ws)) -> 'tasks') t where t ->> 'ref' = 'SAA-1'), false, 'other tasks are not');
select ok((select t ->> 'created_at' is not null from row3), 'and when it was made');
select public.revoke_key((select id from ws), (select id from k));
select is((select count(*)::int from jsonb_array_elements(public.home_view((select id from ws)) -> 'agents') a where a ->> 'id' = (select id::text from k)), 0, 'a revoked agent leaves the pickers');
select * from finish();
rollback;
