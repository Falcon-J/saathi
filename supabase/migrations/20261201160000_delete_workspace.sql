-- An owner can delete a workspace, which removes its tasks, agents, people, invites and history. The name must be typed to match.
create function public.delete_workspace(p_ws uuid, p_name text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare w app.workspaces;
begin
  perform app.require_member(p_ws, true);
  select * into w from app.workspaces where id = p_ws for update;
  if trim(coalesce(p_name, '')) is distinct from w.name then
    return app.err('name', 'Type the workspace name exactly to delete it.');
  end if;
  delete from app.workspaces where id = p_ws;
  return app.ok();
end $$;

grant execute on function public.delete_workspace(uuid, text) to authenticated;
