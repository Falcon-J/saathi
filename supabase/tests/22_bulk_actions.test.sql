-- Bulk change and cancel: all or nothing, same rules as one task.
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('77777777-1111-1111-1111-777777777777', 'bulk@example.com', '{"full_name":"Bulk"}', 'authenticated', 'authenticated');
select set_config('request.jwt.claims', '{"sub":"77777777-1111-1111-1111-777777777777","role":"authenticated"}', true);
create temp table ws as select (public.bootstrap_workspace() ->> 'workspace_id')::uuid as id;
select public.create_task((select id from ws), 'One');   -- SAA-3
select public.create_task((select id from ws), 'Two');   -- SAA-4

select is(public.bulk_update_tasks((select id from ws), array['SAA-3', 'SAA-4'], '{"priority":4}') ->> 'count', '2', 'both are changed');
select is((select count(*)::int from app.tasks where title in ('One', 'Two') and priority = 4), 2, 'and both are urgent');
select is(public.bulk_update_tasks((select id from ws), array['SAA-3', 'SAA-99'], '{"priority":1}') ->> 'code', 'failed', 'one bad task fails the whole change');
select is((select priority::int from app.tasks where title = 'One'), 4, 'and the first is left as it was');
select is(public.bulk_update_tasks((select id from ws), '{}', '{"priority":1}') ->> 'code', 'invalid', 'an empty pick is refused');
select is(public.bulk_cancel_tasks((select id from ws), array['SAA-3', 'SAA-4']) ->> 'count', '2', 'both can be cancelled');
select is((select count(*)::int from app.tasks where title in ('One', 'Two') and cancelled_at is not null), 2, 'and are marked cancelled');
select * from finish();
rollback;
