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
