-- An agent's icon and color: saved, validated, reset, listed by name, and who may change them.
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);
truncate app.workspaces cascade; -- local e2e runs leave workspaces behind

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('99999999-9999-9999-9999-999999999999', 'look@example.com', '{"full_name":"Ria"}', 'authenticated', 'authenticated'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'outsider@example.com', '{}', 'authenticated', 'authenticated');
select set_config('request.jwt.claims', '{"sub":"99999999-9999-9999-9999-999999999999","role":"authenticated"}', true);
create temp table ws as select (public.bootstrap_workspace() ->> 'workspace_id')::uuid as id;
create temp table k as select (r ->> 'agent_id')::uuid as id from (select public.create_agent((select id from ws)) as r) x;
select set_config('t.ws', (select id::text from ws), true);
select set_config('t.agent', (select id::text from k), true);

select is((select e ->> 'icon' from jsonb_array_elements(public.agents_view((select id from ws)) -> 'agents') e where e ->> 'id' = (select id::text from k)), null,
          'a new agent has the default look');
select is(public.agent_looks((select id from ws)), '{}'::jsonb, 'and is left out of the looks');

select is(public.set_agent_look((select id from ws), (select id from k), 'zap', 'amber') ->> 'ok', 'true', 'a look is saved');
select is((select e ->> 'color' from jsonb_array_elements(public.agents_view((select id from ws)) -> 'agents') e where e ->> 'id' = (select id::text from k)), 'amber',
          'and shows in the list');
select is(public.agent_looks((select id from ws)) -> (select name from app.agents where id = (select id from k)), '{"icon":"zap","color":"amber"}'::jsonb,
          'and in the looks by name');
select is((select count(*)::int from app.events where agent_id = (select id from k) and kind = 'agent.look'), 1, 'one event is written');

select is(public.set_agent_look((select id from ws), (select id from k), 'zap', 'chartreuse') ->> 'code', 'invalid', 'an unknown color is refused');
select is(public.set_agent_look((select id from ws), (select id from k), 'Not An Icon', null) ->> 'code', 'invalid', 'a badly formed icon is refused');

select public.set_agent_look((select id from ws), (select id from k), null, null);
select is(public.agent_looks((select id from ws)), '{}'::jsonb, 'null and null put it back to the default');

select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);
set local role authenticated;
select throws_ok(format('select public.set_agent_look(%L, %L, %L, %L)', current_setting('t.ws'), current_setting('t.agent'), 'zap', 'red'), '42501', 'forbidden',
                 'an outsider cannot change it');
select throws_ok(format('select public.agent_looks(%L)', current_setting('t.ws')), '42501', 'forbidden', 'or read the looks');
reset role;
select * from finish();
rollback;
