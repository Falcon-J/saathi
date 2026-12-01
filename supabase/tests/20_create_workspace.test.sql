-- A second workspace: its name rules, that you own it, and that it starts empty.
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('99999999-1111-1111-1111-999999999999', 'two-ws@example.com', '{"full_name":"Two"}', 'authenticated', 'authenticated');
select set_config('request.jwt.claims', '{"sub":"99999999-1111-1111-1111-999999999999","role":"authenticated"}', true);
select public.bootstrap_workspace();
create temp table made as select public.create_workspace('  Side project ') as r;

select is((select r ->> 'name' from made), 'Side project', 'the name is trimmed');
select is((select role from app.members where workspace_id = ((select r ->> 'workspace_id' from made)::uuid) and user_id = '99999999-1111-1111-1111-999999999999'), 'owner', 'you own it');
select is((select count(*)::int from app.tasks where workspace_id = ((select r ->> 'workspace_id' from made)::uuid)), 0, 'and it starts empty');
select is(public.create_workspace('   ') ->> 'code', 'name', 'a blank name is refused');
select is((select count(*)::int from jsonb_array_elements(public.whoami() -> 'workspaces')), 2, 'both show in whoami');
select * from finish();
rollback;
