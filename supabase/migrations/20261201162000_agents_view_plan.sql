-- agents_view gains each agent's can_plan and whether you are an owner, so the page can show the planner switch.
create or replace function public.agents_view(p_ws uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := app.require_member(p_ws);
begin
  return app.ok(jsonb_build_object('owner', exists (select 1 from app.members m where m.workspace_id = p_ws and m.user_id = me and m.role = 'owner'), 'agents', coalesce((select jsonb_agg(jsonb_build_object(
      'id', a.id, 'name', a.name, 'icon', a.icon, 'color', a.color, 'can_plan', a.can_plan, 'client', a.client, 'host', a.host, 'max_at_once', a.max_at_once,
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
