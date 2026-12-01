-- Rename an agent: the name rules, clashes, revoked agents, and who may.
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('dddddddd-1111-1111-1111-dddddddddddd', 'rename@example.com', '{"full_name":"Ren"}', 'authenticated', 'authenticated'),
  ('dddddddd-2222-2222-2222-dddddddddddd', 'rename-out@example.com', '{}', 'authenticated', 'authenticated');
select set_config('request.jwt.claims', '{"sub":"dddddddd-1111-1111-1111-dddddddddddd","role":"authenticated"}', true);
create temp table ws as select (public.bootstrap_workspace() ->> 'workspace_id')::uuid as id;
create temp table k1 as select (r ->> 'agent_id')::uuid as id from (select public.create_agent((select id from ws)) as r) x;
create temp table k2 as select (r ->> 'agent_id')::uuid as id from (select public.create_agent((select id from ws)) as r) x;
select set_config('t.ws', (select id::text from ws), true);
select set_config('t.agent', (select id::text from k1), true);

select is(public.rename_agent((select id from ws), (select id from k1), '  Reviewer-1 ') ->> 'name', 'reviewer-1', 'a name is trimmed and lowercased');
select is((select name || auto_name::text from app.agents where id = (select id from k1)), 'reviewer-1false', 'and kept as set by a person');
select is((select data ->> 'from' from app.events where kind = 'agent.renamed'), 'agent-1', 'Activity records the old name');
select is(public.rename_agent((select id from ws), (select id from k1), 'Bad Name!') ->> 'code', 'invalid', 'spaces and symbols are refused');
select is(public.rename_agent((select id from ws), (select id from k1), '') ->> 'code', 'invalid', 'a name is required');
select is(public.rename_agent((select id from ws), (select id from k2), 'reviewer-1') ->> 'code', 'taken', 'two agents can''t share a name');
select public.revoke_key((select id from ws), (select id from k2));
select is(public.rename_agent((select id from ws), (select id from k2), 'other') ->> 'code', 'not_found', 'a revoked agent can''t be renamed');

select set_config('request.jwt.claims', '{"sub":"dddddddd-2222-2222-2222-dddddddddddd","role":"authenticated"}', true);
set local role authenticated;
select throws_ok(format('select public.rename_agent(%L, %L, %L)', current_setting('t.ws'), current_setting('t.agent'), 'x'), '42501', 'forbidden', 'an outsider cannot rename');
reset role;
select * from finish();
rollback;
