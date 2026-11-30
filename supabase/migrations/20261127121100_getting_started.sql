-- Getting started on Home: three steps, worked out from what already happened, plus the demo agent's key.

alter table app.workspaces add column connect_skipped boolean not null default false;

-- The sample task the demo agent works: the first task assigned to a demo agent.
create function app.demo_task(p_ws uuid) returns app.tasks
language sql stable set search_path = '' as $$
  select t.* from app.tasks t join app.agents a on a.id = t.assignee_agent_id
   where t.workspace_id = p_ws and a.client = 'demo' order by t.number limit 1
$$;

-- show: any step still open. demo: the sample task. connected: the newest real agent that has called in.
create function public.getting_started_view(p_ws uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := app.require_member(p_ws); d app.tasks := app.demo_task(p_ws); skipped boolean; conn text; made boolean; s1 boolean;
begin
  perform me;
  select w.connect_skipped into skipped from app.workspaces w where w.id = p_ws;
  select a.name into conn from app.agents a
   where a.workspace_id = p_ws and a.client <> 'demo' and a.revoked_at is null and a.last_seen_at is not null
   order by a.last_seen_at desc limit 1;
  made := exists (select 1 from app.tasks t where t.workspace_id = p_ws
                    and t.assignee_agent_id is distinct from (select a.id from app.agents a where a.workspace_id = p_ws and a.client = 'demo'));
  s1 := d.id is null or d.status = 'done';
  return app.ok(jsonb_build_object(
    'show', not (s1 and (conn is not null or skipped) and made),
    'connected', conn, 'skipped', skipped, 'made', made,
    -- A real agent that was made but never called in: Connect reuses it with a new key instead of making another.
    'pending', (select a.id from app.agents a where a.workspace_id = p_ws and a.client <> 'demo' and a.revoked_at is null
                   and a.last_seen_at is null order by a.created_at desc limit 1),
    'demo', case when d.id is null then null else jsonb_build_object(
      'state', case d.status when 'working' then 'working' when 'question' then 'working' when 'review' then 'review'
                             when 'done' then 'done' else 'idle' end,
      'ref', app.ref(d.id), 'title', d.title, 'steps', d.steps, 'steps_done', d.steps_done,
      'summary', (select s.summary from app.submissions s where s.task_id = d.id order by s.created_at desc limit 1)) end));
end $$;

-- Start the sample run: the demo agent gets a fresh key, returned once to the server that plays it. Only while the task is Ready.
-- Opening Home starts it once. After that only p_again (Send back) runs it again, so a reload never repeats it.
create function public.start_demo(p_ws uuid, p_again boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_member(p_ws); d app.tasks := app.demo_task(p_ws); a app.agents; k text := app.new_key();
begin
  perform me;
  if d.id is null or d.status <> 'ready'
     or (not p_again and exists (select 1 from app.events e where e.task_id = d.id and e.kind = 'task.claimed')) then
    return app.err('started', 'The demo has already run.');
  end if;
  select * into a from app.agents where id = d.assignee_agent_id for update;
  if a.revoked_at is not null or a.paused_at is not null then return app.err('unavailable', 'The demo agent is off.'); end if;
  -- Two tabs opening Home at once: the first key is still fresh, so the second call leaves it alone.
  if exists (select 1 from app.agent_keys k where k.agent_id = a.id and k.revoked_at is null and k.created_at > now() - interval '30 seconds') then
    return app.err('started', 'The demo is starting.');
  end if;
  update app.agent_keys set revoked_at = now() where agent_id = a.id and revoked_at is null;
  insert into app.agent_keys (agent_id, hash, last4) values (a.id, app.key_hash(k), right(k, 4));
  return app.ok(jsonb_build_object('key', k));
end $$;

-- "Skip for now" on Connect your agent.
create function public.skip_connect(p_ws uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_member(p_ws);
begin
  perform me;
  update app.workspaces set connect_skipped = true where id = p_ws;
  return app.ok();
end $$;

grant execute on function public.getting_started_view(uuid), public.start_demo(uuid, boolean), public.skip_connect(uuid) to authenticated;
