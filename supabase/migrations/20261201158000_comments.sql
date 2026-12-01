-- Comments on a task. A comment is an event on the task, so it shows in the task's history and in Activity with no new table.
create function public.add_comment(p_ws uuid, p_task text, p_text text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_member(p_ws); tid uuid := app.find_task(p_ws, p_task); n text := trim(coalesce(p_text, ''));
begin
  if tid is null then return app.err('not_found', 'No task ' || coalesce(p_task, '') || '.'); end if;
  if length(n) not between 1 and 2000 then return app.err('invalid', 'A comment is 1 to 2000 characters.'); end if;
  perform app.log(p_ws, tid, null, me, 'task.commented', jsonb_build_object('text', n));
  return app.ok();
end $$;

grant execute on function public.add_comment(uuid, text, text) to authenticated;

create or replace function app.event_group(p_kind text) returns text
language sql immutable set search_path = '' as $$
  select case p_kind
    when 'task.approved' then 'approve' when 'task.sent_back' then 'approve' when 'task.answered' then 'approve'
    when 'task.submitted' then 'finish'
    when 'task.question' then 'ask'
    when 'task.silent' then 'problem' when 'task.released' then 'problem'
    when 'task.claimed' then 'work' when 'task.progress' then 'work'
    when 'task.created' then 'create' when 'task.linked' then 'create' when 'task.unlinked' then 'create' when 'workspace.created' then 'create'
    when 'task.edited' then 'create' when 'task.commented' then 'create' when 'task.completed' then 'approve' when 'task.cancelled' then 'problem'
    else 'access' end
$$;
