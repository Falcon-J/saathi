-- Edit a task in place. p_patch holds only the fields to change:
-- title, done_when, scope, details (text; empty clears), priority (0 to 4), assignee ('none', 'me' or an agent id).
-- A task an agent is working on keeps its words and its agent: only priority moves, so the agent never works from a
-- done-when that changed under it. Stop the agent first to change the rest. A done task is closed.
create function public.update_task(p_ws uuid, p_task text, p_patch jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_member(p_ws); t app.tasks; k text; v text; fields text[] := '{}'; n app.tasks;
begin
  if jsonb_typeof(p_patch) is distinct from 'object' then return app.err('invalid', 'Nothing to change.'); end if;
  for k in select jsonb_object_keys(p_patch) loop
    if k <> all (array['title', 'done_when', 'scope', 'details', 'priority', 'assignee']) then
      return app.err('invalid', 'You can''t change ' || k || '.');
    end if;
  end loop;
  select * into t from app.tasks where id = app.find_task(p_ws, p_task) for update;
  if t.id is null then return app.err('not_found', 'No task ' || coalesce(p_task, '') || '.'); end if;
  if t.status = 'done' then return app.err('done', app.ref(t.id) || ' is done, so it can''t be edited.'); end if;
  if t.status in ('working', 'question') and exists (select 1 from jsonb_object_keys(p_patch) x where x <> 'priority') then
    return app.err('held', app.ref(t.id) || ' is being worked on, so only its priority can change.', 'Stop the agent first.');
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
  if p_patch ? 'assignee' then
    v := p_patch ->> 'assignee';
    n.assignee_agent_id := null; n.assignee_user_id := null;
    if v = 'me' then n.assignee_user_id := me;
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
    (6, 'assignee', (t.assignee_agent_id, t.assignee_user_id) is distinct from (n.assignee_agent_id, n.assignee_user_id))
  ) c(o, f, hit) where hit;
  if cardinality(fields) = 0 then return app.ok(jsonb_build_object('changed', false)); end if;
  update app.tasks set title = n.title, done_when = n.done_when, scope = n.scope, details = n.details, priority = n.priority,
                       assignee_agent_id = n.assignee_agent_id, assignee_user_id = n.assignee_user_id,
                       version = version + 1, updated_at = now()
   where id = t.id;
  perform app.log(p_ws, t.id, null, me, 'task.edited', jsonb_build_object('fields', to_jsonb(fields)));
  return app.ok(jsonb_build_object('changed', true));
end $$;

grant execute on function public.update_task(uuid, text, jsonb) to authenticated;

-- The pane edits what it shows: add the agent id and who it's given to.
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
    'created_at', t.created_at, 'updated_at', t.updated_at, 'done_at', t.done_at,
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

-- Edits show on Activity with the other task changes.
create or replace function app.event_group(p_kind text) returns text
language sql immutable set search_path = '' as $$
  select case p_kind
    when 'task.approved' then 'approve' when 'task.sent_back' then 'approve' when 'task.answered' then 'approve'
    when 'task.submitted' then 'finish'
    when 'task.question' then 'ask'
    when 'task.silent' then 'problem' when 'task.released' then 'problem'
    when 'task.claimed' then 'work' when 'task.progress' then 'work'
    when 'task.created' then 'create' when 'task.linked' then 'create' when 'task.unlinked' then 'create' when 'workspace.created' then 'create'
    when 'task.edited' then 'create'
    else 'access' end
$$;
