-- Settings and invites: who may change what, the invite lifecycle, and the last-owner rule.
begin;
create extension if not exists pgtap with schema extensions;
select plan(27);
truncate app.workspaces cascade;

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('99999999-9999-9999-9999-999999999999', 'ria@example.com', '{"full_name":"Ria"}', 'authenticated', 'authenticated'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'sam@example.com', '{"full_name":"Sam"}', 'authenticated', 'authenticated'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'other@example.com', '{}', 'authenticated', 'authenticated');
create function pg_temp.as_user(u text) returns void language sql as $$ select set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', u), true) $$;
select pg_temp.as_user('99999999-9999-9999-9999-999999999999');
create temp table ws as select (public.bootstrap_workspace() ->> 'workspace_id')::uuid as id;
select set_config('t.ws', (select id::text from ws), true);
create function pg_temp.w() returns uuid language sql as $$ select current_setting('t.ws')::uuid $$;
create function pg_temp.sv() returns jsonb language sql as $$ select public.settings_view(pg_temp.w()) $$;

select is(pg_temp.sv() ->> 'role', 'owner', 'the creator is an owner');
select is(jsonb_array_length(pg_temp.sv() -> 'people'), 1, 'and the only person');
select is(public.rename_workspace(pg_temp.w(), '  Saathi Labs ') ->> 'name', 'Saathi Labs', 'rename trims the name');
select is(public.rename_workspace(pg_temp.w(), '   ') ->> 'code', 'name', 'an empty name is refused');

select is(public.invite(pg_temp.w(), array['not-an-email']) ->> 'message', '"not-an-email" isn''t a full email address.', 'a typo names the bad address');
select is(public.invite(pg_temp.w(), array[]::text[]) ->> 'code', 'empty', 'no emails is refused');
select is(public.invite(pg_temp.w(), array['ria@example.com']) ->> 'code', 'member', 'someone already in the workspace is refused');
create temp table inv as select public.invite(pg_temp.w(), array['Sam@Example.com', 'sam@example.com']) as r;
select is(jsonb_array_length((select r -> 'invites' from inv)), 1, 'a repeated email makes one invite, lower-cased');
select is(jsonb_array_length(pg_temp.sv() -> 'invites'), 1, 'it shows in the open invites');
select is((pg_temp.sv() #>> '{invites,0,days_left}')::int, 7, 'with 7 days left');
select set_config('t.tok', (select r #>> '{invites,0,token}' from inv), true);
select is(public.invite_view(current_setting('t.tok')) ->> 'state', 'valid', 'the link is valid');
select is(public.invite_view('nope') ->> 'state', 'unknown', 'a made-up link is unknown');

select pg_temp.as_user('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');
select is(public.accept_invite(current_setting('t.tok')) ->> 'code', 'wrong_email', 'the wrong email cannot accept');
select pg_temp.as_user('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
select is(public.accept_invite(current_setting('t.tok')) ->> 'ok', 'true', 'the right email joins');
select is(jsonb_array_length(pg_temp.sv() -> 'people'), 2, 'and now two people share the workspace');
select throws_ok($$ select public.invite(pg_temp.w(), array['x@example.com']) $$, '42501', 'forbidden', 'a member cannot invite');
select is(public.accept_invite(current_setting('t.tok')) ->> 'code', 'used', 'a link works once');

select pg_temp.as_user('99999999-9999-9999-9999-999999999999');
select is(public.set_role(pg_temp.w(), '99999999-9999-9999-9999-999999999999', 'member') ->> 'code', 'last_owner', 'the only owner cannot step down');
select is(public.set_role(pg_temp.w(), 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'owner') ->> 'ok', 'true', 'an owner can promote a member');
select is(public.remove_member(pg_temp.w(), 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa') ->> 'ok', 'true', 'and remove one while another owner stays');
select is(jsonb_array_length(pg_temp.sv() -> 'people'), 1, 'who is gone from the list');
select is(public.remove_member(pg_temp.w(), '99999999-9999-9999-9999-999999999999') ->> 'code', 'last_owner', 'the last owner cannot be removed');

select set_config('t.id', (select public.invite(pg_temp.w(), array['other@example.com']) #>> '{invites,0,token}'), true);
select is(public.cancel_invite(pg_temp.w(), (pg_temp.sv() #>> '{invites,0,id}')::uuid) ->> 'ok', 'true', 'an invite can be cancelled');
select pg_temp.as_user('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');
select is(public.accept_invite(current_setting('t.id')) ->> 'code', 'cancelled', 'and then it cannot be accepted');

select pg_temp.as_user('99999999-9999-9999-9999-999999999999');
select set_config('t.id', (select public.invite(pg_temp.w(), array['other@example.com']) #>> '{invites,0,token}'), true);
update app.invites set expires_at = now() - interval '1 minute' where email = 'other@example.com' and cancelled_at is null;
select is(public.invite_view(current_setting('t.id')) ->> 'state', 'expired', 'an invite ends after its 7 days');
select is(has_function_privilege('authenticated', 'public.invite_view(text)', 'execute'), false, 'invite_view is for the server only');

select pg_temp.as_user('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');
select throws_ok($$ select public.settings_view(pg_temp.w()) $$, '42501', 'forbidden', 'an outsider cannot read settings');
select * from finish();
rollback;
