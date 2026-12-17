-- agent_hello reports can_plan, and a key's last_used_at is written at most once a minute.
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('99999999-2222-2222-2222-999999999999', 'hello@example.com', '{"full_name":"Hello"}', 'authenticated', 'authenticated');
select set_config('request.jwt.claims', '{"sub":"99999999-2222-2222-2222-999999999999","role":"authenticated"}', true);
create temp table ws as select (public.bootstrap_workspace() ->> 'workspace_id')::uuid as id;
create temp table a as select public.create_agent((select id from ws)) as r;
create temp table k as select r ->> 'key' as key, (r ->> 'agent_id')::uuid as id from a;

select is(public.agent_hello((select key from k)) ->> 'can_plan', 'false', 'hello says a new agent can not plan');
select public.set_agent_can_plan((select id from ws), (select id from k), true);
select is(public.agent_hello((select key from k)) ->> 'can_plan', 'true', 'and that it can once an owner allows it');

update app.agent_keys set last_used_at = now() - interval '30 seconds' where agent_id = (select id from k);
create temp table before as select last_used_at as at from app.agent_keys where agent_id = (select id from k) and revoked_at is null;
select public.agent_hello((select key from k));
select is((select last_used_at from app.agent_keys where agent_id = (select id from k) and revoked_at is null),
          (select at from before), 'a call within the minute does not rewrite last_used_at');

update app.agent_keys set last_used_at = now() - interval '2 minutes' where agent_id = (select id from k);
select public.agent_hello((select key from k));
select is((select last_used_at from app.agent_keys where agent_id = (select id from k) and revoked_at is null), now(),
          'a call after a minute does');
select is((select last_seen_at from app.agents where id = (select id from k)), now(), 'the agent is still seen on every call');

select * from finish();
rollback;
