-- Make another workspace. It starts empty: you are its owner and it has no demo.
create function public.create_workspace(p_name text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); n text := trim(coalesce(p_name, '')); ws uuid;
begin
  if me is null or not exists (select 1 from app.profiles where id = me) then raise exception 'forbidden' using errcode = '42501'; end if;
  if n = '' or length(n) > 40 then return app.err('name', 'Give it a name of up to 40 characters.'); end if;
  insert into app.workspaces (name, next_number, created_by) values (n, 1, me) returning id into ws;
  insert into app.members (workspace_id, user_id, role) values (ws, me, 'owner');
  perform app.log(ws, null, null, me, 'workspace.created', '{}');
  return app.ok(jsonb_build_object('workspace_id', ws, 'name', n));
end $$;

grant execute on function public.create_workspace(text) to authenticated;
