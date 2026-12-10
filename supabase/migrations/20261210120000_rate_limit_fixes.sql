-- Two rate limit fixes found by the battle test (tests/load).

-- 1. retry_after is never more than the 60 second window. When many calls from one agent arrive together, the window
--    can start a moment after a later call began, which made retry_after 61.
create or replace function app.agent_gate(a app.agents) returns jsonb
language sql stable set search_path = '' as $$
  select case
    when a.id is null then app.err('unauthorized', 'The key is missing, wrong or revoked.', 'Ask a person in the workspace for a new key.')
    when a.rate_count > 120 then app.err('rate_limited', 'Too many calls in the last minute.', 'Wait and try again.',
      jsonb_build_object('retry_after', least(60, greatest(1, ceil(60 - extract(epoch from now() - a.rate_window))))::int))
  end
$$;

-- 2. /mcp asks agent_caps before every request to list the right tools, and that counted as a call. Each MCP request
--    cost two of the 120 calls a minute, so an agent was limited to about 60. Looking at caps no longer counts;
--    the tool call or agent_hello that follows still does.
create or replace function public.agent_caps(p_key text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a app.agents;
begin
  if p_key is not null and p_key ~ '^sk_live_[A-Za-z0-9]{32}$' then
    select g.* into a from app.agents g join app.agent_keys k on k.agent_id = g.id
     where k.hash = app.key_hash(p_key) and k.revoked_at is null and g.revoked_at is null;
  end if;
  if a.id is null then return app.err('unauthorized', 'The key is missing, wrong or revoked.'); end if;
  return app.ok(jsonb_build_object('can_plan', a.can_plan));
end $$;
