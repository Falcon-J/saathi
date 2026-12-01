-- Due dates. A task can have a due day (no time), set from Edit task. update_task takes due: '2026-12-31', or '' to clear.
-- Home rows and the task page carry it. Whether it is overdue is decided where the person is, in their own day.
alter table app.tasks add column due_on date;

create or replace function public.update_task(p_ws uuid, p_task text, p_patch jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_member(p_ws); t app.tasks; k text; v text; fields text[] := '{}'; n app.tasks;
begin
  if jsonb_typeof(p_patch) is distinct from 'object' then return app.err('invalid', 'Nothing to change.'); end if;
  for k in select jsonb_object_keys(p_patch) loop
    if k <> all (array['title', 'done_when', 'scope', 'details', 'priority', 'assignee', 'due']) then
      return app.err('invalid', 'You can''t change ' || k || '.');
    end if;
  end loop;
  select * into t from app.tasks where id = app.find_task(p_ws, p_task) for update;
  if t.id is null then return app.err('not_found', 'No task ' || coalesce(p_task, '') || '.'); end if;
  if t.status = 'done' then return app.err('done', app.ref(t.id) || ' is done, so it can''t be edited.'); end if;
  if t.status in ('working', 'question') and exists (select 1 from jsonb_object_keys(p_patch) x where x not in ('priority', 'due')) then
    return app.err('held', app.ref(t.id) || ' is being worked on, so only its priority and due date can change.', 'Stop the agent first.');
  end if;
  n := t;
  if p_patch ? 'title' then
    v := trim(p_patch ->> 'title');
    if length(coalesce(v, '')) not between 1 and 200 then return app.err('invalid', 'A title is 1 to 200 characters.'); end if;
    n.title := v;
  end if;
  if p_patch ? 'done_when' then
    v := nullif(trim(p_patch ->> 'done_when'), '');
    if length(v) > 1000 then return app.err('invalid', 'Done when is at most 1000 characters.'); end if;
    n.done_when := v;
  end if;
  if p_patch ? 'scope' then
    v := nullif(trim(p_patch ->> 'scope'), '');
    if length(v) > 200 then return app.err('invalid', 'Scope is at most 200 characters.'); end if;
    n.scope := v;
  end if;
  if p_patch ? 'details' then
    v := nullif(trim(p_patch ->> 'details'), '');
    if length(v) > 4000 then return app.err('invalid', 'Details are at most 4000 characters.'); end if;
    n.details := v;
  end if;
  if p_patch ? 'priority' then
    if jsonb_typeof(p_patch -> 'priority') <> 'number' or (p_patch ->> 'priority')::numeric not between 0 and 4
       or (p_patch ->> 'priority')::numeric <> trunc((p_patch ->> 'priority')::numeric) then
      return app.err('invalid', 'Priority is 0 to 4.');
    end if;
    n.priority := (p_patch ->> 'priority')::smallint;
  end if;
  if p_patch ? 'due' then
    v := nullif(trim(p_patch ->> 'due'), '');
    if v is null then n.due_on := null;
    elsif v !~ '^\d{4}-\d{2}-\d{2}$' then return app.err('invalid', 'A due date looks like 2026-12-31.');
    else
      begin n.due_on := v::date; exception when others then return app.err('invalid', 'That is not a real date.'); end;
    end if;
  end if;
  if p_patch ? 'assignee' then
    v := p_patch ->> 'assignee';
    n.assignee_agent_id := null; n.assignee_user_id := null;
    if v = 'me' then n.assignee_user_id := me;
    elsif v like 'user:%' then
      if substr(v, 6) !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
         or not exists (select 1 from app.members where workspace_id = p_ws and user_id = substr(v, 6)::uuid) then
        return app.err('not_found', 'That person isn''t in this workspace.');
      end if;
      n.assignee_user_id := substr(v, 6)::uuid;
    elsif v <> 'none' then
      if v !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
         or not exists (select 1 from app.agents where id = v::uuid and workspace_id = p_ws and revoked_at is null) then
        return app.err('not_found', 'No such agent in this workspace.');
      end if;
      n.assignee_agent_id := v::uuid;
    end if;
  end if;
  select coalesce(array_agg(f order by o), '{}') into fields from (values
    (1, 'title', t.title is distinct from n.title), (2, 'done_when', t.done_when is distinct from n.done_when),
    (3, 'scope', t.scope is distinct from n.scope), (4, 'priority', t.priority is distinct from n.priority),
    (5, 'details', t.details is distinct from n.details),
    (6, 'assignee', (t.assignee_agent_id, t.assignee_user_id) is distinct from (n.assignee_agent_id, n.assignee_user_id)),
    (7, 'due', t.due_on is distinct from n.due_on)
  ) c(o, f, hit) where hit;
  if cardinality(fields) = 0 then return app.ok(jsonb_build_object('changed', false)); end if;
  update app.tasks set title = n.title, done_when = n.done_when, scope = n.scope, details = n.details, priority = n.priority, due_on = n.due_on,
                       assignee_agent_id = n.assignee_agent_id, assignee_user_id = n.assignee_user_id,
                       version = version + 1, updated_at = now()
   where id = t.id;
  perform app.log(p_ws, t.id, null, me, 'task.edited', jsonb_build_object('fields', to_jsonb(fields)));
  return app.ok(jsonb_build_object('changed', true));
end $$;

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
      'people', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'me', p.id = me) order by p.name)
                          from app.members m join app.profiles p on p.id = m.user_id where m.workspace_id = p_ws), '[]'),
      'tasks', coalesce(jsonb_agg(jsonb_build_object(
        'ref', t.ref, 'title', t.title, 'group', t.grp, 'status', t.status,
        'agent', (select name from app.agents a where a.id = coalesce(t.holder_agent_id, t.assignee_agent_id)),
        'priority', t.priority, 'mine', coalesce(t.assignee_user_id = me, false),
        'person', (select p.name from app.profiles p where p.id = t.assignee_user_id), 'created_at', t.created_at, 'due', t.due_on,
        'steps_done', t.steps_done, 'steps_total', jsonb_array_length(t.steps),
        'waits_on', case when t.status = 'waiting' then app.neighbour(t.id, true) ->> 'ref' end,
        'done_at', t.done_at, 'updated_at', t.updated_at)
        order by array_position(array['you', 'work', 'wait', 'done'], t.grp),
                 case when t.grp in ('you', 'done') then coalesce(t.done_at, t.updated_at) end desc nulls last, t.number), '[]'))
    from t
  );
end $$;

create or replace function public.task_view(p_ws uuid, p_task text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := app.require_member(p_ws); t app.tasks;
begin
  select * into t from app.tasks where id = app.find_task(p_ws, p_task);
  if t.id is null then return app.err('not_found', 'No task ' || coalesce(p_task, '') || '.'); end if;
  return app.ok(jsonb_build_object('task', app.task_card(t.id) || jsonb_build_object(
    'group', app.group_of(t.status),
    'agent', (select name from app.agents a where a.id = coalesce(t.holder_agent_id, t.assignee_agent_id)),
    'assignee', case when t.assignee_user_id = me then 'me' when t.assignee_user_id is not null then 'user:' || t.assignee_user_id
                     else t.assignee_agent_id::text end,
    'person', (select p.name from app.profiles p where p.id = t.assignee_user_id),
    'steps', t.steps, 'steps_done', t.steps_done, 'steps_total', jsonb_array_length(t.steps), 'step_now', t.step_now,
    'due', t.due_on, 'created_at', t.created_at, 'updated_at', t.updated_at, 'done_at', t.done_at, 'cancelled_at', t.cancelled_at,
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
