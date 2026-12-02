-- RLS policies decide which rows a signed-in anonymous user may access.
-- These grants allow the authenticated role to reach the tables so those policies can run.
grant usage on schema public to authenticated;
grant select, insert, delete on public.support_threads to authenticated;
grant select, insert, delete on public.support_replies to authenticated;
