-- Each Home row also carries its priority (0 to 4), whether it is yours and when it was made, so the list can filter and sort.
-- The agents for the dialogs leave out revoked ones, which can't take a task.
create or replace function public.home_view(p_ws uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := app.require_member(p_ws); seen timestamptz;
begin
  select last_visit_at into seen from app.members where workspace_id = p_ws and user_id = me;
  return (
    with t as (
      select t.*, w.prefix || '-' || t.number as ref, app.group_of(t.status) as grp
        from app.tasks t join app.workspaces w on w.id = t.workspace_id
       where t.workspace_id = p_ws and (t.status <> 'done' or t.done_at > now() - interval '24 hours')
    )
    select jsonb_build_object(
      'workspace', (select jsonb_build_object('id', id, 'name', name) from app.workspaces where id = p_ws),
      'since', jsonb_build_object('at', seen,
        'done', (select count(*) from app.tasks d where d.workspace_id = p_ws and d.done_at > seen
                    and not exists (select 1 from app.events a where a.task_id = d.id and a.kind = 'task.approved' and a.user_id = me)),
        'unlocked', (select count(*) from app.events u where u.workspace_id = p_ws and u.kind = 'task.unlocked' and u.created_at > seen
                     and not exists (select 1 from app.events a where a.task_id = app.find_task(p_ws, u.data ->> 'by')
                                                                   and a.kind = 'task.approved' and a.user_id = me))),
      'agents', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'name', a.name) order by a.name)
                          from app.agents a where a.workspace_id = p_ws and a.revoked_at is null), '[]'),
      'tasks', coalesce(jsonb_agg(jsonb_build_object(
        'ref', t.ref, 'title', t.title, 'group', t.grp, 'status', t.status,
        'agent', (select name from app.agents a where a.id = coalesce(t.holder_agent_id, t.assignee_agent_id)),
        'priority', t.priority, 'mine', coalesce(t.assignee_user_id = me, false), 'created_at', t.created_at,
        'steps_done', t.steps_done, 'steps_total', jsonb_array_length(t.steps),
        'waits_on', case when t.status = 'waiting' then app.neighbour(t.id, true) ->> 'ref' end,
        'done_at', t.done_at, 'updated_at', t.updated_at)
        order by array_position(array['you', 'work', 'wait', 'done'], t.grp),
                 case when t.grp in ('you', 'done') then coalesce(t.done_at, t.updated_at) end desc nulls last, t.number), '[]'))
    from t
  );
end $$;

