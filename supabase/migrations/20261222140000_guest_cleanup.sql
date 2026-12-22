-- Guests are anonymous sign-ins (see "Try it without an account"). Delete the ones older than 7 days, with their workspaces.
-- A guest that ended up tied to someone else's data (a foreign key refuses the delete) is skipped and left alone.
create function app.cleanup_guests() returns integer
language plpgsql security definer set search_path = '' as $$
declare u uuid; n integer := 0;
begin
  for u in select id from auth.users where is_anonymous and created_at < now() - interval '7 days' limit 500 loop
    begin
      delete from app.workspaces where created_by = u;
      delete from auth.users where id = u;
      n := n + 1;
    exception when foreign_key_violation then
      null; -- the block's changes roll back, so a skipped guest keeps its workspaces
    end;
  end loop;
  return n;
end $$;

revoke all on function app.cleanup_guests() from public, anon, authenticated;
select cron.schedule('saathi-guest-cleanup', '41 3 * * *', 'select app.cleanup_guests()');

-- Guests can't invite. The page already refuses, and this makes the database refuse too, so calling `invite` or
-- `resend_invite` straight over the API with a guest session creates no invite link either.
create function app.no_guest_invites() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from auth.users where id = new.invited_by and is_anonymous) then
    raise exception 'Sign in with GitHub or email to invite people.' using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function app.no_guest_invites() from public, anon, authenticated;
create trigger no_guest_invites before insert or update of token_hash, invited_by on app.invites
  for each row execute function app.no_guest_invites();
