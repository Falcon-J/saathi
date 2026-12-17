-- Two fewer database writes or round trips per MCP request.

-- 1. agent_hello says whether the key can plan, so /mcp no longer calls agent_caps before every request.
--    agent_caps stays until the deploy that stops calling it is live everywhere; a later migration drops it.
create or replace function public.agent_hello(p_key text, p_client text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  a app.agents := app.agent_auth(p_key);
  gate jsonb := app.agent_gate(a);
begin
  if gate is not null then return gate; end if;
  -- Two new agents from the same client can race for one name; the loser keeps its name until its next call.
  begin
    perform app.name_agent(a, p_client, null);
  exception when unique_violation then null;
  end;
  return app.ok(jsonb_build_object('can_plan', a.can_plan));
end $$;

-- 2. A key's last_used_at is shown to the minute, so it is written at most once a minute instead of on every call.
--    The agent row still changes on every call: it carries the rate limit window.
create or replace function app.agent_auth(p_key text) returns app.agents
language plpgsql set search_path = '' as $$
declare a app.agents;
begin
  if p_key is null or p_key !~ '^sk_live_[A-Za-z0-9]{32}$' then return null; end if;
  update app.agents g
     set last_seen_at = now(),
         rate_window = case when g.rate_window is null or g.rate_window <= now() - interval '1 minute' then now() else g.rate_window end,
         rate_count  = case when g.rate_window is null or g.rate_window <= now() - interval '1 minute' then 1 else g.rate_count + 1 end
    from app.agent_keys k
   where k.hash = app.key_hash(p_key) and k.revoked_at is null and k.agent_id = g.id and g.revoked_at is null
  returning g.* into a;
  if a.id is not null then
    update app.agent_keys set last_used_at = now()
     where agent_id = a.id and revoked_at is null and (last_used_at is null or last_used_at < now() - interval '1 minute');
  end if;
  return a;
end $$;
