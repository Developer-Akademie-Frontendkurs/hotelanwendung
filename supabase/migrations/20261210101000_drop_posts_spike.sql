-- posts (E36) - remove the course spike.
--
-- The table only existed for the Supabase tutorial views, which are gone now. As planned in E36:
-- `git rm` of the views plus this drop migration; no domain table is touched.

drop table if exists public.posts;
