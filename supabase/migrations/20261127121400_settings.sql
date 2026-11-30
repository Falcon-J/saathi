-- Settings and invites: the workspace name, people and roles, and invite links.
-- Owners change things; every member can read. An invite link carries a random token that is stored only as a hash.
-- Invites are links to copy. Saathi sends no email for them yet.

create function public.settings_view(p_ws uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := app.require_member(p_ws);
begin
  return app.ok(jsonb_build_object(
    'name', (select w.name from app.workspaces w where w.id = p_ws),
    'role', (select m.role from app.members m where m.workspace_id = p_ws and m.user_id = me),
    'people', coalesce((select jsonb_agg(jsonb_build_object('id', m.user_id, 'name', pr.name, 'email', coalesce(u.email, ''), 'role', m.role, 'me', m.user_id = me)
                                         order by (m.role = 'owner') desc, m.joined_at)
                          from app.members m join app.profiles pr on pr.id = m.user_id join auth.users u on u.id = m.user_id
                         where m.workspace_id = p_ws), '[]'),
    'invites', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'email', i.email, 'sent_at', i.created_at, 'expires_at', i.expires_at,
                                                               'days_left', greatest(ceil(extract(epoch from i.expires_at - now()) / 86400), 0)::int)
                                           order by i.created_at desc)
                           from app.invites i where i.workspace_id = p_ws and i.accepted_at is null and i.cancelled_at is null), '[]')));
end $$;

create function public.rename_workspace(p_ws uuid, p_name text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_member(p_ws, true); n text := trim(coalesce(p_name, ''));
begin
  if n = '' or length(n) > 40 then return app.err('name', 'Give it a name of up to 40 characters.'); end if;
  update app.workspaces set name = n where id = p_ws;
  perform app.log(p_ws, null, null, me, 'workspace.renamed', jsonb_build_object('name', n));
  return app.ok(jsonb_build_object('name', n));
end $$;

-- Makes or refreshes one invite per email, and returns the new links' tokens. All or nothing.
create function public.invite(p_ws uuid, p_emails text[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.require_member(p_ws, true);
  list text[]; e text; tok text; out jsonb := '[]';
begin
  select coalesce(array_agg(distinct lower(trim(x))), '{}') into list from unnest(coalesce(p_emails, '{}')) x where trim(x) <> '';
  if cardinality(list) = 0 then return app.err('empty', 'Add at least one email.'); end if;
  if cardinality(list) > 20 then return app.err('too_many', 'Invite up to 20 people at a time.'); end if;
  foreach e in array list loop
    if e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(e) > 200 then
      return app.err('bad_email', format('"%s" isn''t a full email address.', left(e, 80)));
    end if;
    if exists (select 1 from app.members m join auth.users u on u.id = m.user_id where m.workspace_id = p_ws and lower(u.email) = e) then
      return app.err('member', format('%s is already in the workspace.', e));
    end if;
  end loop;
  foreach e in array list loop
    tok := encode(extensions.gen_random_bytes(24), 'hex');
    insert into app.invites (workspace_id, email, token_hash, invited_by) values (p_ws, e, app.key_hash(tok), me)
    on conflict (workspace_id, email) where accepted_at is null and cancelled_at is null
    do update set token_hash = excluded.token_hash, invited_by = me, created_at = now(), expires_at = now() + interval '7 days';
    perform app.log(p_ws, null, null, me, 'member.invited', jsonb_build_object('email', e));
    out := out || jsonb_build_object('email', e, 'token', tok);
  end loop;
  return app.ok(jsonb_build_object('invites', out));
end $$;

-- A new link and a new 7 days. The old link stops working.
create function public.resend_invite(p_ws uuid, p_invite uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_member(p_ws, true); tok text := encode(extensions.gen_random_bytes(24), 'hex'); i app.invites;
begin
  update app.invites set token_hash = app.key_hash(tok), created_at = now(), expires_at = now() + interval '7 days', invited_by = me
   where id = p_invite and workspace_id = p_ws and accepted_at is null and cancelled_at is null returning * into i;
  if i.id is null then return app.err('gone', 'That invite is no longer open.'); end if;
  return app.ok(jsonb_build_object('email', i.email, 'token', tok));
end $$;

create function public.cancel_invite(p_ws uuid, p_invite uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_member(p_ws, true); i app.invites;
begin
  update app.invites set cancelled_at = now()
   where id = p_invite and workspace_id = p_ws and accepted_at is null and cancelled_at is null returning * into i;
  if i.id is null then return app.err('gone', 'That invite is no longer open.'); end if;
  perform app.log(p_ws, null, null, me, 'member.uninvited', jsonb_build_object('email', i.email));
  return app.ok();
end $$;

create function public.set_role(p_ws uuid, p_user uuid, p_role text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_member(p_ws, true); m app.members;
begin
  if p_role not in ('owner', 'member') then return app.err('role', 'A role is owner or member.'); end if;
  perform 1 from app.members where workspace_id = p_ws and role = 'owner' for update; -- two owners can't step down at once
  select * into m from app.members where workspace_id = p_ws and user_id = p_user for update;
  if m.user_id is null then return app.err('gone', 'That person is not in the workspace.'); end if;
  if m.role = 'owner' and p_role = 'member' and (select count(*) from app.members where workspace_id = p_ws and role = 'owner') = 1 then
    return app.err('last_owner', 'A workspace needs at least one owner.');
  end if;
  update app.members set role = p_role where workspace_id = p_ws and user_id = p_user;
  perform app.log(p_ws, null, null, me, 'member.role', jsonb_build_object('person', (select name from app.profiles where id = p_user), 'role', p_role));
  return app.ok();
end $$;

create function public.remove_member(p_ws uuid, p_user uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_member(p_ws, true); m app.members;
begin
  perform 1 from app.members where workspace_id = p_ws and role = 'owner' for update; -- two owners can't step down at once
  select * into m from app.members where workspace_id = p_ws and user_id = p_user for update;
  if m.user_id is null then return app.err('gone', 'That person is not in the workspace.'); end if;
  if m.role = 'owner' and (select count(*) from app.members where workspace_id = p_ws and role = 'owner') = 1 then
    return app.err('last_owner', 'A workspace needs at least one owner.');
  end if;
  delete from app.members where workspace_id = p_ws and user_id = p_user;
  perform app.log(p_ws, null, null, me, 'member.removed', jsonb_build_object('person', (select name from app.profiles where id = p_user)));
  return app.ok();
end $$;

-- What the invite page shows before anyone signs in. Called with the secret key only, like the agent functions.
create function public.invite_view(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare i app.invites;
begin
  select * into i from app.invites where token_hash = app.key_hash(coalesce(p_token, ''));
  if i.id is null then return app.ok(jsonb_build_object('state', 'unknown')); end if;
  return app.ok(jsonb_build_object(
    'state', case when i.cancelled_at is not null then 'cancelled' when i.accepted_at is not null then 'used'
                  when i.expires_at < now() then 'expired' else 'valid' end,
    'workspace', (select name from app.workspaces where id = i.workspace_id),
    'inviter', (select name from app.profiles where id = i.invited_by),
    'email', i.email));
end $$;

-- Joins the signed-in person if the invite is open and was sent to their email.
create function public.accept_invite(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); i app.invites; mail text;
begin
  if me is null then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into i from app.invites where token_hash = app.key_hash(coalesce(p_token, '')) for update;
  if i.id is null then return app.err('invalid', 'This invite link isn''t valid.'); end if;
  if i.cancelled_at is not null then return app.err('cancelled', 'This invite was cancelled. Ask for a new one.'); end if;
  if i.accepted_at is not null then return app.err('used', 'This invite was already used.'); end if;
  if i.expires_at < now() then return app.err('expired', 'This invite has ended. Ask for a new one.'); end if;
  select email into mail from auth.users where id = me;
  if lower(coalesce(mail, '')) <> lower(i.email) then
    return app.err('wrong_email', format('This invite is for %s. You are signed in as %s.', i.email, coalesce(mail, 'another account')));
  end if;
  insert into app.members (workspace_id, user_id, role) values (i.workspace_id, me, 'member') on conflict do nothing;
  update app.invites set accepted_at = now(), accepted_by = me where id = i.id;
  perform app.log(i.workspace_id, null, null, me, 'member.joined', '{}');
  return app.ok(jsonb_build_object('workspace_id', i.workspace_id));
end $$;

-- A person who has just joined a workspace lands in it: whoami lists the newest workspace first.
create or replace function public.whoami() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'name', p.name,
    'avatar_url', p.avatar_url,
    'workspaces', coalesce((select jsonb_agg(jsonb_build_object('id', w.id, 'name', w.name, 'prefix', w.prefix, 'role', m.role,
                                               'needs_you', (select count(*) from app.tasks t
                                                             where t.workspace_id = w.id and t.status in ('review', 'question')),
                                               'silent', (select count(distinct t.holder_agent_id) from app.tasks t
                                                          where t.workspace_id = w.id and t.silent_at is not null
                                                            and t.status in ('working', 'question')))
                                             order by m.joined_at desc)
                            from app.members m join app.workspaces w on w.id = m.workspace_id
                            where m.user_id = p.id), '[]'))
  from app.profiles p where p.id = auth.uid()
$$;

grant execute on function public.settings_view(uuid), public.rename_workspace(uuid, text), public.invite(uuid, text[]),
  public.resend_invite(uuid, uuid), public.cancel_invite(uuid, uuid), public.set_role(uuid, uuid, text),
  public.remove_member(uuid, uuid), public.accept_invite(text) to authenticated;
grant execute on function public.invite_view(text) to service_role;
