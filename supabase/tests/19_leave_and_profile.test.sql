-- Leaving a workspace and changing your own name.
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('ffffffff-1111-1111-1111-ffffffffffff', 'owner-l@example.com', '{"full_name":"Olly"}', 'authenticated', 'authenticated'),
  ('ffffffff-2222-2222-2222-ffffffffffff', 'member-l@example.com', '{"full_name":"Mia"}', 'authenticated', 'authenticated');
select set_config('request.jwt.claims', '{"sub":"ffffffff-1111-1111-1111-ffffffffffff","role":"authenticated"}', true);
create temp table ws as select (public.bootstrap_workspace() ->> 'workspace_id')::uuid as id;
insert into app.members (workspace_id, user_id, role) values ((select id from ws), 'ffffffff-2222-2222-2222-ffffffffffff', 'member');

select is(public.leave_workspace((select id from ws)) ->> 'code', 'last_owner', 'the only owner cannot leave');
select set_config('request.jwt.claims', '{"sub":"ffffffff-2222-2222-2222-ffffffffffff","role":"authenticated"}', true);
select public.create_task((select id from ws), 'Mia owns this', p_assign_me => true);
select is(public.set_my_name('  Mia R  ') ->> 'name', 'Mia R', 'a name is trimmed and saved');
select is(public.set_my_name('   ') ->> 'code', 'invalid', 'a blank name is refused');
select is(public.leave_workspace((select id from ws)) ->> 'ok', 'true', 'a member can leave');
select is((select count(*)::int from app.members where user_id = 'ffffffff-2222-2222-2222-ffffffffffff'), 0, 'and is no longer a member');
select is((select count(*)::int from app.tasks where title = 'Mia owns this' and assignee_user_id is null), 1, 'their tasks become unassigned');
select is((select data ->> 'person' from app.events where kind = 'member.left'), 'Mia R', 'Activity records it');
select * from finish();
rollback;
