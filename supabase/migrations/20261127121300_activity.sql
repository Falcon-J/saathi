-- The Activity page: the workspace's events, newest first, 50 at a time with a keyset cursor.
-- Filters are applied here so paging stays correct. what = groups of kinds, who = people or agents, q = text.
create function app.event_group(p_kind text) returns text
language sql immutable set search_path = '' as $$
  select case p_kind
    when 'task.approved' then 'approve' when 'task.sent_back' then 'approve' when 'task.answered' then 'approve'
    when 'task.submitted' then 'finish'
    when 'task.question' then 'ask'
    when 'task.silent' then 'problem' when 'task.released' then 'problem'
    when 'task.claimed' then 'work' when 'task.progress' then 'work'
    when 'task.created' then 'create' when 'task.linked' then 'create' when 'task.unlinked' then 'create' when 'workspace.created' then 'create'
    else 'access' end
$$;

create function public.activity_page(p_ws uuid, p_before bigint default null, p_what text[] default null,
                                     p_who text default null, p_q text default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := app.require_member(p_ws);
  seen timestamptz;
  rows jsonb;
  n int;
  q text := nullif(trim(coalesce(p_q, '')), '');
begin
  select last_visit_at into seen from app.members where workspace_id = p_ws and user_id = me;
  with e as (
    select ev.id, ev.created_at, ev.kind, ev.data, ev.user_id, ev.task_id,
           coalesce(pr.name, ag.name, 'Saathi') as who, ag.name as agent, t.title,
           case when t.id is null then null else app.ref(t.id) end as ref
      from app.events ev
      left join app.profiles pr on pr.id = ev.user_id
      left join app.agents ag on ag.id = ev.agent_id
      left join app.tasks t on t.id = ev.task_id
     where ev.workspace_id = p_ws
       and (p_before is null or ev.id < p_before)
       and (p_what is null or app.event_group(ev.kind) = any (p_what))
       and (p_who is null or (p_who = 'people') = (ev.user_id is not null))
       and (q is null or concat_ws(' ', coalesce(pr.name, ag.name, 'Saathi'), t.title, app.ref(t.id), ev.data ->> 'note', ev.data ->> 'answer', ev.data ->> 'name') ilike '%' || replace(replace(q, '%', ''), '_', '') || '%')
     order by ev.id desc limit 51)
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', id, 'at', created_at, 'kind', kind, 'what', app.event_group(kind), 'who', who,
           'who_kind', case when user_id is not null then 'person' when who = 'Saathi' then 'saathi' else 'agent' end,
           'me', user_id = me, 'agent', agent, 'ref', ref, 'title', title, 'data', data) order by id desc) filter (where rn <= 50), '[]'), count(*)
    into rows, n from (select e.*, row_number() over (order by id desc) rn from e) x;
  return app.ok(jsonb_build_object(
    'events', rows,
    'more', n > 50,
    'since', jsonb_build_object('at', seen,
       'approved', (select count(*) from app.events where workspace_id = p_ws and created_at > seen and kind = 'task.approved'),
       'finished', (select count(*) from app.events where workspace_id = p_ws and created_at > seen and kind = 'task.submitted'),
       'problems', (select count(*) from app.events where workspace_id = p_ws and created_at > seen and kind in ('task.silent', 'task.released')))));
end $$;

revoke execute on function public.activity_page(uuid, bigint, text[], text, text) from public, anon;
grant execute on function public.activity_page(uuid, bigint, text[], text, text) to authenticated;
