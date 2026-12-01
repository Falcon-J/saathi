-- Hardening: invites are limited to 50 an hour per workspace, and a daily sweep drops data nobody reads again:
-- request receipts after 7 days, activity after 180 days, and closed or expired invites after 30 days.

-- Makes or refreshes one invite per email, and returns the new links' tokens. All or nothing.
create or replace function public.invite(p_ws uuid, p_emails text[]) returns jsonb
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
  if (select count(*) from app.events where workspace_id = p_ws and kind = 'member.invited' and created_at > now() - interval '1 hour') + cardinality(list) > 50 then
    return app.err('rate_limited', 'That is a lot of invites for one hour. Try again later.');
  end if;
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

create function app.retention() returns void
language sql security definer set search_path = '' as $$
  delete from app.receipts where created_at < now() - interval '7 days';
  delete from app.events where created_at < now() - interval '180 days';
  delete from app.invites where coalesce(accepted_at, cancelled_at, expires_at) < now() - interval '30 days';
$$;
revoke all on function app.retention() from public, anon, authenticated;
select cron.schedule('saathi-retention', '17 3 * * *', 'select app.retention()');

grant execute on function public.invite(uuid, text[]) to authenticated;
