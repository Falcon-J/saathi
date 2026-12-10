-- Rate limit fixes: retry_after stays within the 60 second window, and looking up capabilities is not a call.
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('eeeeeeee-1111-1111-1111-eeeeeeeeeeee', 'rate@example.com', '{"full_name":"Rae"}', 'authenticated', 'authenticated');
select set_config('request.jwt.claims', '{"sub":"eeeeeeee-1111-1111-1111-eeeeeeeeeeee","role":"authenticated"}', true);
create temp table ws as select (public.bootstrap_workspace() ->> 'workspace_id')::uuid as id;
create temp table ag as select r ->> 'key' as key, (r ->> 'agent_id')::uuid as id from (select public.create_agent((select id from ws)) as r) x;

update app.agents set rate_count = 500, rate_window = now() + interval '1 second' where id = (select id from ag);
select is(public.agent_get_task((select key from ag), 'SAA-1') ->> 'code', 'rate_limited', 'a busy agent is limited');
select is((public.agent_get_task((select key from ag), 'SAA-1') -> 'retry_after')::int, 60, 'retry_after is capped at the 60 second window');

update app.agents set rate_count = 5, rate_window = now() where id = (select id from ag);
select is(public.agent_caps((select key from ag)) ->> 'ok', 'true', 'caps work for a good key');
select is((select rate_count from app.agents where id = (select id from ag)), 5, 'and are not counted as a call');

select * from finish();
rollback;
