-- Change or cancel many tasks at once. All or nothing: if one task can't take the change, none do, and the answer names why.
-- Each task goes through the same single-task function, so the same rules and the same Activity lines apply.
create function public.bulk_update_tasks(p_ws uuid, p_tasks text[], p_patch jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r text; res jsonb; n int := 0;
begin
  perform app.require_member(p_ws);
  if p_tasks is null or cardinality(p_tasks) not between 1 and 100 then return app.err('invalid', 'Pick 1 to 100 tasks.'); end if;
  begin
    foreach r in array p_tasks loop
      res := public.update_task(p_ws, r, p_patch);
      if res ->> 'ok' <> 'true' then raise exception '%', res ->> 'message'; end if;
      n := n + 1;
    end loop;
  exception when raise_exception then
    return app.err('failed', sqlerrm, 'Nothing was changed.');
  end;
  return app.ok(jsonb_build_object('count', n));
end $$;

create function public.bulk_cancel_tasks(p_ws uuid, p_tasks text[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r text; res jsonb; n int := 0;
begin
  perform app.require_member(p_ws);
  if p_tasks is null or cardinality(p_tasks) not between 1 and 100 then return app.err('invalid', 'Pick 1 to 100 tasks.'); end if;
  begin
    foreach r in array p_tasks loop
      res := public.cancel_task(p_ws, r);
      if res ->> 'ok' <> 'true' then raise exception '%', res ->> 'message'; end if;
      n := n + 1;
    end loop;
  exception when raise_exception then
    return app.err('failed', sqlerrm, 'Nothing was cancelled.');
  end;
  return app.ok(jsonb_build_object('count', n));
end $$;

grant execute on function public.bulk_update_tasks(uuid, text[], jsonb), public.bulk_cancel_tasks(uuid, text[]) to authenticated;
