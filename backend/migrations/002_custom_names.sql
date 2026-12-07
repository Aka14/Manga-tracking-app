-- Per-user display names. Run once in the Supabase SQL editor before deploying.
alter table public.saved_manga add column if not exists custom_name text;
alter table public."reReads" add column if not exists custom_name text;

alter table public.saved_manga drop constraint if exists saved_manga_custom_name_length;
alter table public.saved_manga add constraint saved_manga_custom_name_length
  check (custom_name is null or length(btrim(custom_name)) between 1 and 120);

alter table public."reReads" drop constraint if exists rereads_custom_name_length;
alter table public."reReads" add constraint rereads_custom_name_length
  check (custom_name is null or length(btrim(custom_name)) between 1 and 120);
