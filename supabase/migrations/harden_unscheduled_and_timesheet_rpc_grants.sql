-- Restrict the new RPCs to signed-in users (matches existing RPC convention:
-- anon must not be able to invoke SECURITY DEFINER functions, even though
-- their internal role checks would reject the call anyway).

revoke execute on function public.clock_in_unscheduled(uuid, double precision, double precision, jsonb) from public, anon;
revoke execute on function public.list_clockable_events() from public, anon;
revoke execute on function public.amend_timesheet(uuid, timestamptz, timestamptz, int, text) from public, anon;
revoke execute on function public.create_manual_timesheet(uuid, timestamptz, timestamptz, int, text, uuid) from public, anon;

grant execute on function public.clock_in_unscheduled(uuid, double precision, double precision, jsonb) to authenticated;
grant execute on function public.list_clockable_events() to authenticated;
grant execute on function public.amend_timesheet(uuid, timestamptz, timestamptz, int, text) to authenticated;
grant execute on function public.create_manual_timesheet(uuid, timestamptz, timestamptz, int, text, uuid) to authenticated;
