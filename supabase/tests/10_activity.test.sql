-- The Activity feed's read: order, filters, search, keyset paging and who may read it.
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);
truncate app.workspaces cascade;

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('99999999-9999-9999-9999-999999999999', 'act@example.com', '{"full_name":"Ria"}', 'authenticated', 'authenticated'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'outsider@example.com', '{}', 'authenticated', 'authenticated');
select set_config('request.jwt.claims', '{"sub":"99999999-9999-9999-9999-999999999999","role":"authenticated"}', true);
create temp table ws as select (public.bootstrap_workspace() ->> 'workspace_id')::uuid as id;
create function pg_temp.v(p_before bigint default null, p_what text[] default null, p_who text default null, p_q text default null)
  returns jsonb language sql as $$ select public.activity_page((select id from ws), p_before, p_what, p_who, p_q) $$;

select is(jsonb_array_length(pg_temp.v() -> 'events'), 4, 'a new workspace has four events');
select is(pg_temp.v() #>> '{events,3,kind}', 'workspace.created', 'newest first, so the oldest is last');
select is(pg_temp.v() #>> '{events,0,who}', 'Ria', 'a person event names the person');
select is((pg_temp.v() #>> '{events,0,me}')::boolean, true, 'and says it was you');

select app.log((select id from ws), null, (select id from app.agents where workspace_id = (select id from ws) limit 1), null, 'task.silent', '{}');
select is(pg_temp.v(p_what => array['problem']) #>> '{events,0,who_kind}', 'agent', 'an agent event is marked as an agent');
select is(jsonb_array_length(pg_temp.v(p_who => 'people') -> 'events'), 4, 'the People filter leaves out the agent event');
select is(jsonb_array_length(pg_temp.v(p_q => 'typo') -> 'events'), 1, 'search finds a task by its title');

select public.create_task((select id from ws), 'Task ' || g, 'Done.') from generate_series(1, 50) g;
select is(pg_temp.v() -> 'more', 'true', 'more than 50 events says there are more');
select is(jsonb_array_length(pg_temp.v((pg_temp.v() #>> '{events,49,id}')::bigint) -> 'events'), 5, 'the cursor returns the rest, and nothing twice');

select is(pg_temp.v() #>> '{since,problems}' is not null, true, 'the Since counts are always sent');
select set_config('t.ws', (select id::text from ws), true);
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);
set local role authenticated;
select throws_ok(format('select public.activity_page(%L)', current_setting('t.ws')), '42501', 'forbidden', 'an outsider cannot read it');
reset role;
select * from finish();
rollback;
