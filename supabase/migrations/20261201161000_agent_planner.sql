-- Agents that can read the board, comment, and (only when a person allows it) plan work.
-- Every agent can list tasks and comment. Creating, editing, cancelling and linking tasks needs can_plan, set by an owner,
-- so a leaked worker key can't fill the board. The planning functions only touch tasks nobody is working on.
alter table app.agents add column can_plan boolean not null default false;

create function public.set_agent_can_plan(p_ws uuid, p_agent uuid, p_on boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_member(p_ws, true); a app.agents;
begin
  select * into a from app.agents where id = p_agent and workspace_id = p_ws and revoked_at is null for update;
  if a.id is null then return app.err('not_found', 'No such agent in this workspace.'); end if;
  update app.agents set can_plan = coalesce(p_on, false) where id = a.id;
  perform app.log(p_ws, null, a.id, me, 'agent.permission', jsonb_build_object('name', a.name, 'can_plan', coalesce(p_on, false)));
  return app.ok(jsonb_build_object('can_plan', coalesce(p_on, false)));
end $$;
grant execute on function public.set_agent_can_plan(uuid, uuid, boolean) to authenticated;

-- What this key may do, so /mcp lists only the tools it can use.
create function public.agent_caps(p_key text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a app.agents := app.agent_auth(p_key);
begin
  if a.id is null then return app.err('unauthorized', 'The key is missing, wrong or revoked.'); end if;
  return app.ok(jsonb_build_object('can_plan', a.can_plan));
end $$;

-- Tasks, newest first. status: ready, waiting, working, review, question, done or cancelled. q matches the ref or title.
create function public.agent_list_tasks(p_key text, p_status text default null, p_q text default null, p_limit integer default 20)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare a app.agents := app.agent_auth(p_key); gate jsonb := app.agent_gate(a); q text := lower(trim(coalesce(p_q, '')));
begin
  if gate is not null then return gate; end if;
  if p_status is not null and p_status not in ('ready', 'waiting', 'working', 'review', 'question', 'done', 'cancelled') then
    return app.err('invalid', 'status is one of ready, waiting, working, review, question, done, cancelled.');
  end if;
  return app.ok(jsonb_build_object('tasks', coalesce((
    select jsonb_agg(jsonb_build_object('ref', app.ref(t.id), 'title', t.title,
             'status', case when t.cancelled_at is not null then 'cancelled' else t.status end, 'priority', t.priority,
             'agent', (select name from app.agents g where g.id = coalesce(t.holder_agent_id, t.assignee_agent_id))) order by t.number desc)
      from (select * from app.tasks t
             where t.workspace_id = a.workspace_id
               and (p_status is null or (case when t.cancelled_at is not null then 'cancelled' else t.status end) = p_status)
               and (q = '' or lower(t.title) like '%' || replace(replace(q, '%', ''), '_', '') || '%' or app.ref(t.id) ilike q)
             order by t.number desc limit least(greatest(coalesce(p_limit, 20), 1), 50)) t), '[]')));
end $$;

-- A comment from an agent joins the task's history, named after the agent.
create function public.agent_add_comment(p_key text, p_task text, p_text text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a app.agents := app.agent_auth(p_key); gate jsonb := app.agent_gate(a); tid uuid; n text := trim(coalesce(p_text, ''));
begin
  if gate is not null then return gate; end if;
  select id into tid from app.tasks where workspace_id = a.workspace_id and number = app.parse_ref(p_task);
  if tid is null then return app.err('not_found', 'No task ' || coalesce(p_task, '') || ' in this workspace.'); end if;
  if length(n) not between 1 and 2000 then return app.err('invalid', 'A comment is 1 to 2000 characters.'); end if;
  perform app.log(a.workspace_id, tid, a.id, null, 'task.commented', jsonb_build_object('text', n));
  return app.ok();
end $$;

-- Planning: the same gate for the three functions below.
create function app.planner_gate(a app.agents) returns jsonb
language sql stable set search_path = '' as $$
  select case when not a.can_plan then app.err('forbidden', 'This key can''t plan work.',
           'Ask an owner to allow planning for this agent on the Agents page.') end
$$;

create function public.agent_create_task(
  p_key text, p_title text, p_done_when text default null, p_scope text default null, p_priority smallint default 0,
  p_details text default null, p_waits_on text[] default '{}'
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare a app.agents := app.agent_auth(p_key); gate jsonb := app.agent_gate(a); who uuid; num int; tid uuid; ref text; r jsonb;
begin
  if gate is not null then return gate; end if;
  gate := app.planner_gate(a); if gate is not null then return gate; end if;
  if length(trim(coalesce(p_title, ''))) not between 1 and 200 then return app.err('invalid', 'A title is 1 to 200 characters.'); end if;
  if length(p_details) > 4000 then return app.err('invalid', 'Details are at most 4000 characters.'); end if;
  if coalesce(p_priority, 0) not between 0 and 4 then return app.err('invalid', 'Priority is 0 to 4.'); end if;
  if (select count(*) from app.events where agent_id = a.id and kind = 'task.created' and created_at > now() - interval '1 hour') >= 50 then
    return app.err('limit', 'You have made 50 tasks in the last hour.', 'Wait, or ask a person to add more.');
  end if;
  begin
    for ref in select unnest(coalesce(p_waits_on, '{}')) loop
      if app.find_task(a.workspace_id, ref) is null then raise exception 'No task % in this workspace.', ref; end if;
    end loop;
    who := coalesce(a.created_by, (select created_by from app.workspaces where id = a.workspace_id));
    update app.workspaces set next_number = next_number + 1 where id = a.workspace_id returning next_number - 1 into num;
    insert into app.tasks (workspace_id, number, title, done_when, details, scope, priority, created_by)
    values (a.workspace_id, num, trim(p_title), nullif(trim(p_done_when), ''), nullif(trim(p_details), ''), nullif(trim(p_scope), ''),
            coalesce(p_priority, 0), who) returning id into tid;
    perform app.log(a.workspace_id, tid, a.id, null, 'task.created', '{}');
    for ref in select unnest(coalesce(p_waits_on, '{}')) loop
      r := app.link(a.workspace_id, app.find_task(a.workspace_id, ref), tid, null);
      if not (r ->> 'ok')::boolean then raise exception '%', r ->> 'message'; end if;
    end loop;
  exception when raise_exception then
    return app.err('invalid', sqlerrm, 'Nothing was created.');
  end;
  return app.ok(jsonb_build_object('ref', app.ref(tid)));
end $$;

-- Edit, or cancel, a task nobody is working on. patch: title, done_when, scope, details, priority, or cancel: true.
create function public.agent_update_task(p_key text, p_task text, p_patch jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a app.agents := app.agent_auth(p_key); gate jsonb := app.agent_gate(a); t app.tasks; k text; v text; n app.tasks;
        fields text[] := '{}'; unlocked jsonb;
begin
  if gate is not null then return gate; end if;
  gate := app.planner_gate(a); if gate is not null then return gate; end if;
  if jsonb_typeof(p_patch) is distinct from 'object' then return app.err('invalid', 'Nothing to change.'); end if;
  for k in select jsonb_object_keys(p_patch) loop
    if k <> all (array['title', 'done_when', 'scope', 'details', 'priority', 'cancel']) then return app.err('invalid', 'You can''t change ' || k || '.'); end if;
  end loop;
  select * into t from app.tasks where workspace_id = a.workspace_id and number = app.parse_ref(p_task) for update;
  if t.id is null then return app.err('not_found', 'No task ' || coalesce(p_task, '') || ' in this workspace.'); end if;
  if t.status not in ('ready', 'waiting') then
    return app.err('held', app.ref(t.id) || ' is ' || case when t.status = 'done' then 'closed' else 'already started' end || ', so it can''t be changed here.',
                   'Comment on it, or ask a person.');
  end if;
  if p_patch ->> 'cancel' = 'true' then
    if p_patch ? 'title' or p_patch ? 'done_when' or p_patch ? 'scope' or p_patch ? 'details' or p_patch ? 'priority' then
      return app.err('invalid', 'Cancel on its own, without other changes.');
    end if;
    unlocked := app.unlock_after(t, null);
    delete from app.task_links where before_id = t.id or after_id = t.id;
    update app.tasks set status = 'done', waits_left = 0, cancelled_at = now(), done_at = null, version = version + 1, updated_at = now() where id = t.id;
    perform app.log(a.workspace_id, t.id, a.id, null, 'task.cancelled', jsonb_build_object('unlocked', unlocked));
    return app.ok(jsonb_build_object('cancelled', true, 'unlocked', unlocked));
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
  select coalesce(array_agg(f order by o), '{}') into fields from (values
    (1, 'title', t.title is distinct from n.title), (2, 'done_when', t.done_when is distinct from n.done_when),
    (3, 'scope', t.scope is distinct from n.scope), (4, 'priority', t.priority is distinct from n.priority),
    (5, 'details', t.details is distinct from n.details)) c(o, f, hit) where hit;
  if cardinality(fields) = 0 then return app.ok(jsonb_build_object('changed', false)); end if;
  update app.tasks set title = n.title, done_when = n.done_when, scope = n.scope, details = n.details, priority = n.priority,
                       version = version + 1, updated_at = now() where id = t.id;
  perform app.log(a.workspace_id, t.id, a.id, null, 'task.edited', jsonb_build_object('fields', to_jsonb(fields)));
  return app.ok(jsonb_build_object('changed', true));
end $$;

-- "after waits on before". unlink: true takes the link away again.
create function public.agent_link_tasks(p_key text, p_before text, p_after text, p_unlink boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a app.agents := app.agent_auth(p_key); gate jsonb := app.agent_gate(a); b uuid; f uuid; bt app.tasks;
begin
  if gate is not null then return gate; end if;
  gate := app.planner_gate(a); if gate is not null then return gate; end if;
  b := app.find_task(a.workspace_id, p_before); f := app.find_task(a.workspace_id, p_after);
  if b is null or f is null then return app.err('not_found', 'Both tasks must be in this workspace.'); end if;
  if not coalesce(p_unlink, false) then return app.link(a.workspace_id, b, f, null); end if;
  perform 1 from app.tasks where id in (b, f) order by id for update;
  select * into bt from app.tasks where id = b;
  delete from app.task_links where before_id = b and after_id = f;
  if not found then return app.err('not_found', 'Those tasks aren''t linked.'); end if;
  if bt.status <> 'done' then
    update app.tasks set waits_left = waits_left - 1, status = case when waits_left = 1 then 'ready' else status end, updated_at = now() where id = f;
  end if;
  perform app.log(a.workspace_id, f, a.id, null, 'task.unlinked', jsonb_build_object('waits_on', app.ref(b)));
  return app.ok();
end $$;

grant execute on function public.agent_caps(text), public.agent_list_tasks(text, text, text, integer), public.agent_add_comment(text, text, text),
  public.agent_create_task(text, text, text, text, smallint, text, text[]), public.agent_update_task(text, text, jsonb),
  public.agent_link_tasks(text, text, text, boolean) to service_role;
