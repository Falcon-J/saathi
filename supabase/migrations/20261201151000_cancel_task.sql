-- Cancel a task, and let a person finish a task that is theirs.
-- A cancelled task is closed without approval: status done, cancelled_at set, done_at left empty. That keeps it out of
-- Home's "done today", out of the catch-up count and the Plan map, and an agent can't claim it.
alter table app.tasks add column cancelled_at timestamptz;

-- Everything that waited on this task has one less thing to wait for. Returns the refs that became Ready.
create function app.unlock_after(p_task app.tasks, p_by uuid) returns jsonb
language plpgsql set search_path = '' as $$
declare unlocked jsonb;
begin
  with u as (
    update app.tasks c
       set waits_left = c.waits_left - 1,
           status = case when c.waits_left = 1 then 'ready' else c.status end,
           updated_at = now()
      from app.task_links l
     where l.before_id = p_task.id and c.id = l.after_id and c.waits_left > 0
    returning c.id, c.status
  )
  select coalesce(jsonb_agg(app.ref(id)), '[]') into unlocked from u where status = 'ready';
  insert into app.events (workspace_id, task_id, user_id, kind, data)
  select p_task.workspace_id, app.find_task(p_task.workspace_id, r), null, 'task.unlocked', jsonb_build_object('by', app.ref(p_task.id))
    from jsonb_array_elements_text(unlocked) r;
  return unlocked;
end $$;

create function public.cancel_task(p_ws uuid, p_task text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_member(p_ws); t app.tasks; freed text; unlocked jsonb;
begin
  select * into t from app.tasks where id = app.find_task(p_ws, p_task) for update;
  if t.id is null then return app.err('not_found', 'No task ' || coalesce(p_task, '') || '.'); end if;
  if t.status = 'done' then
    return app.err('done', app.ref(t.id) || case when t.cancelled_at is null then ' is done.' else ' is already cancelled.' end);
  end if;
  select name into freed from app.agents where id = t.holder_agent_id;
  if t.status in ('working', 'question') then perform app.release(t.id, 'stopped', t.holder_agent_id, me); end if;
  unlocked := app.unlock_after(t, me);
  delete from app.task_links where before_id = t.id or after_id = t.id; -- a later approval never touches it again
  update app.tasks set status = 'done', waits_left = 0, cancelled_at = now(), done_at = null, holder_agent_id = null,
                       lease_until = null, step_now = null, silent_at = null, version = version + 1, updated_at = now()
   where id = t.id;
  perform app.log(p_ws, t.id, t.holder_agent_id, me, 'task.cancelled',
                  jsonb_strip_nulls(jsonb_build_object('freed', freed, 'unlocked', unlocked)));
  return app.ok(jsonb_build_object('freed', freed, 'unlocked', unlocked));
end $$;

-- "Mark done" for a task that is yours: no agent, no review.
create function public.complete_task(p_ws uuid, p_task text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_member(p_ws); t app.tasks; unlocked jsonb;
begin
  select * into t from app.tasks where id = app.find_task(p_ws, p_task) for update;
  if t.id is null then return app.err('not_found', 'No task ' || coalesce(p_task, '') || '.'); end if;
  if t.assignee_user_id is distinct from me then return app.err('not_yours', app.ref(t.id) || ' isn''t assigned to you.'); end if;
  if t.status = 'waiting' then return app.err('blocked', app.ref(t.id) || ' still waits on other tasks.'); end if;
  if t.status <> 'ready' then return app.err('not_ready', app.ref(t.id) || ' is ' || case when t.status = 'done' then 'already done' else t.status end || '.'); end if;
  update app.tasks set status = 'done', done_at = now(), version = version + 1, updated_at = now() where id = t.id;
  perform app.log(p_ws, t.id, null, me, 'task.completed', '{}');
  unlocked := app.unlock_after(t, me);
  return app.ok(jsonb_build_object('unlocked', unlocked));
end $$;

grant execute on function public.cancel_task(uuid, text), public.complete_task(uuid, text) to authenticated;

-- The Plan map leaves cancelled work out.
create or replace function public.plan_view(p_ws uuid) returns jsonb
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
                              (select * from app.tasks where workspace_id = p_ws and status = 'done' and cancelled_at is null
                                order by number desc limit 200)) t), '[]')));
end $$;

-- The pane says when a task was cancelled.
create or replace function public.task_view(p_ws uuid, p_task text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := app.require_member(p_ws); t app.tasks;
begin
  select * into t from app.tasks where id = app.find_task(p_ws, p_task);
  if t.id is null then return app.err('not_found', 'No task ' || coalesce(p_task, '') || '.'); end if;
  return app.ok(jsonb_build_object('task', app.task_card(t.id) || jsonb_build_object(
    'group', app.group_of(t.status),
    'agent', (select name from app.agents a where a.id = coalesce(t.holder_agent_id, t.assignee_agent_id)),
    'assignee', case when t.assignee_user_id = me then 'me' else t.assignee_agent_id::text end,
    'steps', t.steps, 'steps_done', t.steps_done, 'steps_total', jsonb_array_length(t.steps), 'step_now', t.step_now,
    'created_at', t.created_at, 'updated_at', t.updated_at, 'done_at', t.done_at, 'cancelled_at', t.cancelled_at,
    'approved_by', (select p.name from app.events e join app.profiles p on p.id = e.user_id
                     where e.task_id = t.id and e.kind = 'task.approved' order by e.id desc limit 1),
    'review', case when t.status = 'review' then (
      select jsonb_build_object('summary', s.summary, 'at', s.created_at, 'scope_ok', s.scope_ok,
               'passed', (select count(*) from jsonb_array_elements(s.checks) c where c ->> 'result' = 'pass'),
               'total', jsonb_array_length(s.checks), 'changes', s.changes)
        from app.submissions s where s.task_id = t.id order by s.created_at desc limit 1) end,
    'question', case when t.status = 'question' then (
      select jsonb_build_object('text', q.text, 'options', q.options, 'at', q.created_at)
        from app.questions q where q.task_id = t.id and q.answered_at is null) end,
    'history', coalesce((select jsonb_agg(jsonb_build_object('at', e.created_at, 'kind', e.kind, 'data', e.data,
                           'agent', (select name from app.agents a where a.id = e.agent_id),
                           'by', (select name from app.profiles p where p.id = e.user_id), 'me', e.user_id = me) order by e.id)
                         from (select * from app.events where task_id = t.id and kind <> 'task.progress'
                               order by id desc limit 30) e), '[]'),
    'before', app.neighbour(t.id, true),
    'after', app.neighbour(t.id, false))));
end $$;

-- Cancelling and finishing show on Activity.
create or replace function app.event_group(p_kind text) returns text
language sql immutable set search_path = '' as $$
  select case p_kind
    when 'task.approved' then 'approve' when 'task.sent_back' then 'approve' when 'task.answered' then 'approve'
    when 'task.submitted' then 'finish'
    when 'task.question' then 'ask'
    when 'task.silent' then 'problem' when 'task.released' then 'problem'
    when 'task.claimed' then 'work' when 'task.progress' then 'work'
    when 'task.created' then 'create' when 'task.linked' then 'create' when 'task.unlinked' then 'create' when 'workspace.created' then 'create'
    when 'task.edited' then 'create' when 'task.completed' then 'approve' when 'task.cancelled' then 'problem'
    else 'access' end
$$;
