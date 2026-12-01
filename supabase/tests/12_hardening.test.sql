-- Hardening: the invite rate limit and the retention sweep.
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);
truncate app.workspaces cascade;

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('99999999-9999-9999-9999-999999999999', 'ria@example.com', '{"full_name":"Ria"}', 'authenticated', 'authenticated');
select set_config('request.jwt.claims', '{"sub":"99999999-9999-9999-9999-999999999999","role":"authenticated"}', true);
create temp table ws as select (public.bootstrap_workspace() ->> 'workspace_id')::uuid as id;
select set_config('t.ws', (select id::text from ws), true);

select is(public.invite(current_setting('t.ws')::uuid, (select array_agg(format('p%s@example.com', g)) from generate_series(1, 20) g)) ->> 'ok', 'true', '20 invites go through');
select is(public.invite(current_setting('t.ws')::uuid, (select array_agg(format('q%s@example.com', g)) from generate_series(1, 20) g)) ->> 'ok', 'true', 'so do 20 more');
select is(public.invite(current_setting('t.ws')::uuid, (select array_agg(format('r%s@example.com', g)) from generate_series(1, 20) g)) ->> 'code', 'rate_limited', 'a batch over 50 in an hour is refused');
select is((select count(*)::int from app.invites where email like 'r%'), 0, 'and nothing from that batch is saved');

select set_config('t.ev', (select count(*)::text from app.events), true);
update app.invites set cancelled_at = now() - interval '100 days' where email = 'p1@example.com';
update app.invites set cancelled_at = now() - interval '10 days' where email = 'p2@example.com';
select app.retention();
select is((select count(*)::int from app.invites where email = 'p1@example.com'), 0, 'an invite cancelled 100 days ago is gone');
select is((select count(*)::int from app.invites where email = 'p2@example.com'), 1, 'one cancelled 10 days ago stays');
select is((select count(*)::int from app.events), current_setting('t.ev')::int, 'activity is never purged');
select * from finish();
rollback;
