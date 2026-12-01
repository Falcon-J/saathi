-- Comments: the length rules, who may write one, and that it lands in the task's history.
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('88888888-1111-1111-1111-888888888888', 'comment@example.com', '{"full_name":"Com"}', 'authenticated', 'authenticated'),
  ('88888888-2222-2222-2222-888888888888', 'comment-out@example.com', '{}', 'authenticated', 'authenticated');
select set_config('request.jwt.claims', '{"sub":"88888888-1111-1111-1111-888888888888","role":"authenticated"}', true);
create temp table ws as select (public.bootstrap_workspace() ->> 'workspace_id')::uuid as id;

select is(public.add_comment((select id from ws), 'SAA-1', '  Looks right to me  ') ->> 'ok', 'true', 'a comment is saved');
select is((select data ->> 'text' from app.events where kind = 'task.commented'), 'Looks right to me', 'trimmed, and on the task');
select is(public.add_comment((select id from ws), 'SAA-1', '   ') ->> 'code', 'invalid', 'an empty comment is refused');
select is(public.add_comment((select id from ws), 'SAA-99', 'Hello') ->> 'code', 'not_found', 'and so is an unknown task');
select set_config('request.jwt.claims', '{"sub":"88888888-2222-2222-2222-888888888888","role":"authenticated"}', true);
select throws_ok($$select public.add_comment('$$ || (select id from ws) || $$'::uuid, 'SAA-1', 'Hi')$$, '42501', 'forbidden', 'a stranger cannot comment');
select * from finish();
rollback;
