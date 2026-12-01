-- An agent's icon and color. Both are optional: null means the default look (its initial on the neutral tile).
alter table app.agents
  add column icon text check (icon ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(icon) <= 40),
  add column color text check (color in ('gray', 'red', 'orange', 'amber', 'green', 'teal', 'blue', 'indigo', 'purple', 'pink'));

-- Save an agent's look. Both null puts it back to the default.
create function public.set_agent_look(p_ws uuid, p_agent uuid, p_icon text, p_color text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_member(p_ws); a app.agents := app.agent_in(p_ws, p_agent);
begin
  if a.id is null then return app.err('not_found', 'No such agent.'); end if;
  if p_icon is not null and (p_icon !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(p_icon) > 40) then return app.err('invalid', 'Pick an icon from the list.'); end if;
  if p_color is not null and p_color not in ('gray', 'red', 'orange', 'amber', 'green', 'teal', 'blue', 'indigo', 'purple', 'pink') then
    return app.err('invalid', 'Pick a color from the list.');
  end if;
  if a.icon is not distinct from p_icon and a.color is not distinct from p_color then return app.ok(); end if;
  update app.agents set icon = p_icon, color = p_color where id = a.id;
  perform app.log(p_ws, null, a.id, me, 'agent.look', jsonb_build_object('icon', p_icon, 'color', p_color));
  return app.ok();
end $$;

-- Every agent's look by name, for avatars on pages that only carry the agent's name. Default looks are left out.
create function public.agent_looks(p_ws uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := app.require_member(p_ws);
begin
  perform me;
  return coalesce((select jsonb_object_agg(a.name, jsonb_build_object('icon', a.icon, 'color', a.color))
                     from app.agents a where a.workspace_id = p_ws and (a.icon is not null or a.color is not null)), '{}');
end $$;

grant execute on function public.set_agent_look(uuid, uuid, text, text), public.agent_looks(uuid) to authenticated;

-- agents_view gains each agent's icon and color.
create or replace function public.agents_view(p_ws uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := app.require_member(p_ws);
begin
  return app.ok(jsonb_build_object('agents', coalesce((select jsonb_agg(jsonb_build_object(
      'id', a.id, 'name', a.name, 'icon', a.icon, 'color', a.color, 'client', a.client, 'host', a.host, 'max_at_once', a.max_at_once,
      'paused', a.paused_at is not null, 'seen_at', a.last_seen_at, 'listening', a.listening_until > now(), 'created_at', a.created_at,
      'holding', coalesce((select jsonb_agg(jsonb_build_object('ref', app.ref(t.id), 'title', t.title, 'status', t.status, 'silent_at', t.silent_at,
                                                               'steps_done', t.steps_done, 'steps_total', jsonb_array_length(t.steps)) order by t.number)
                            from app.tasks t where t.holder_agent_id = a.id and t.status in ('working', 'question')), '[]'),
      'key', (select jsonb_build_object('last4', k.last4, 'created_at', k.created_at, 'used_at', k.last_used_at)
                from app.agent_keys k where k.agent_id = a.id and k.revoked_at is null order by k.created_at desc limit 1),
      'done_today', (select count(*) from app.events e where e.agent_id = a.id and e.kind = 'task.approved' and e.created_at > date_trunc('day', now())),
      'recent', coalesce((select jsonb_agg(jsonb_build_object('at', e.created_at, 'kind', e.kind, 'data', e.data,
                                                              'task', app.ref(e.task_id), 'me', e.user_id = me) order by e.id)
                           from (select * from app.events where agent_id = a.id order by id desc limit 6) e), '[]'))
      order by a.created_at)
    from app.agents a where a.workspace_id = p_ws and a.revoked_at is null), '[]')));
end $$;
