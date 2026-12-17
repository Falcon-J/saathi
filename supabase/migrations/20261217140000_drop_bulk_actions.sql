-- Bulk actions are gone from Home; nothing calls these now.
drop function public.bulk_update_tasks(uuid, text[], jsonb);
drop function public.bulk_cancel_tasks(uuid, text[]);
