-- The Plan page: every task with what it waits on, in one read. The map and the phone list are built from it.
-- Every open task and the 200 newest done ones. A task that waits on an older done one just doesn't show that link.
-- Unlocks is the same links read the other way, so only Waits is sent.
create function public.plan_view(p_ws uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := app.require_member(p_ws);
begin
  perform me;
  return app.ok(jsonb_build_object(
    'agents', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'name', a.name) order by a.name)
                          from app.agents a where a.workspace_id = p_ws and a.revoked_at is null), '[]'),
    'tasks', coalesce((select jsonb_agg(jsonb_build_object(
        'ref', app.ref(t.id), 'title', t.title, 'group', app.group_of(t.status), 'status', t.status,
        'agent', (select a.name from app.agents a where a.id = coalesce(t.holder_agent_id, t.assignee_agent_id)),
        'steps_done', t.steps_done, 'steps_total', jsonb_array_length(t.steps), 'done_when', t.done_when,
        'waits', coalesce((select jsonb_agg(app.ref(l.before_id) order by b.number)
                             from app.task_links l join app.tasks b on b.id = l.before_id where l.after_id = t.id), '[]')) order by t.number)
                        from (select * from app.tasks where workspace_id = p_ws and status <> 'done'
                              union all
                              (select * from app.tasks where workspace_id = p_ws and status = 'done' order by number desc limit 200)) t), '[]')));
end $$;

grant execute on function public.plan_view(uuid) to authenticated;
