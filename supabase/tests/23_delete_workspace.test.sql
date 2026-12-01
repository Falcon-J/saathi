-- Deleting a workspace: owners only, the name must match, and everything under it goes.
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('66666666-1111-1111-1111-666666666666', 'del-owner@example.com', '{"full_name":"Del"}', 'authenticated', 'authenticated'),
  ('66666666-2222-2222-2222-666666666666', 'del-member@example.com', '{"full_name":"Mem"}', 'authenticated', 'authenticated');
select set_config('request.jwt.claims', '{"sub":"66666666-1111-1111-1111-666666666666","role":"authenticated"}', true);
create temp table ws as select (public.bootstrap_workspace() ->> 'workspace_id')::uuid as id;
select set_config('t.ws', (select id::text from ws), true);
insert into app.members (workspace_id, user_id, role) values ((select id from ws), '66666666-2222-2222-2222-666666666666', 'member');
select public.create_task((select id from ws), 'Goes too');
select public.create_agent((select id from ws));

select is(public.delete_workspace((select id from ws), 'wrong name') ->> 'code', 'name', 'the wrong name is refused');
select is((select count(*)::int from app.workspaces where id = (select id from ws)), 1, 'and nothing is deleted');
select set_config('request.jwt.claims', '{"sub":"66666666-2222-2222-2222-666666666666","role":"authenticated"}', true);
select throws_ok(format($q$select public.delete_workspace(%L::uuid, %L)$q$, current_setting('t.ws'), (select name from app.workspaces where id = (select id from ws))), '42501', 'forbidden', 'a member cannot delete it');
select set_config('request.jwt.claims', '{"sub":"66666666-1111-1111-1111-666666666666","role":"authenticated"}', true);
select is(public.delete_workspace((select id from ws), (select '  ' || name || ' ' from app.workspaces where id = (select id from ws))) ->> 'ok', 'true', 'the owner can, with the name typed');
select is((select count(*)::int from app.tasks where workspace_id = (select id from ws)) + (select count(*)::int from app.agents where workspace_id = (select id from ws)), 0, 'its tasks and agents go with it');
select is((select count(*)::int from app.members where workspace_id = (select id from ws)), 0, 'and its people are no longer members');
select * from finish();
rollback;
