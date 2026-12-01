-- Rename an agent. The name is what people see on tasks and in Activity, so it stays readable: lowercase, 1 to 40 characters.
-- A name you set is kept. Agents that name themselves after their client only do so while they still have an automatic name.
create function public.rename_agent(p_ws uuid, p_agent uuid, p_name text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_member(p_ws); a app.agents := app.agent_in(p_ws, p_agent); n text := lower(trim(coalesce(p_name, '')));
begin
  if a.id is null then return app.err('not_found', 'No such agent.'); end if;
  if n !~ '^[a-z0-9][a-z0-9._-]{0,39}$' then
    return app.err('invalid', 'A name is 1 to 40 characters: letters, numbers, dots, dashes and underscores.');
  end if;
  if n = a.name then return app.ok(jsonb_build_object('name', n)); end if;
  if exists (select 1 from app.agents where workspace_id = p_ws and name = n and id <> a.id) then
    return app.err('taken', n || ' is already an agent here.', 'Pick another name.');
  end if;
  update app.agents set name = n, auto_name = false where id = a.id;
  perform app.log(p_ws, null, a.id, me, 'agent.renamed', jsonb_build_object('from', a.name, 'to', n));
  return app.ok(jsonb_build_object('name', n));
end $$;

grant execute on function public.rename_agent(uuid, uuid, text) to authenticated;
