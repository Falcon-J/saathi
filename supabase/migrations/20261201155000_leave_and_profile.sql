-- Leave a workspace, and change your own display name.
create function public.leave_workspace(p_ws uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_member(p_ws); r text;
begin
  perform 1 from app.members where workspace_id = p_ws and role = 'owner' for update; -- two owners can't leave at once
  select role into r from app.members where workspace_id = p_ws and user_id = me;
  if r = 'owner' and (select count(*) from app.members where workspace_id = p_ws and role = 'owner') = 1 then
    return app.err('last_owner', 'You are the only owner. Make someone else an owner first.');
  end if;
  perform app.log(p_ws, null, null, me, 'member.left', jsonb_build_object('person', (select name from app.profiles where id = me)));
  delete from app.members where workspace_id = p_ws and user_id = me; -- tasks assigned to you become unassigned
  return app.ok();
end $$;

create function public.set_my_name(p_name text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare n text := trim(coalesce(p_name, ''));
begin
  if auth.uid() is null then raise exception 'forbidden' using errcode = '42501'; end if;
  if length(n) not between 1 and 80 then return app.err('invalid', 'Use 1 to 80 characters for your name.'); end if;
  update app.profiles set name = n where id = auth.uid();
  return app.ok(jsonb_build_object('name', n));
end $$;

grant execute on function public.leave_workspace(uuid), public.set_my_name(text) to authenticated;
