-- Run once in the Supabase SQL editor before deploying API v2.
create extension if not exists pgcrypto;

create table if not exists public.series_sources (
  id uuid primary key default gen_random_uuid(),
  source text not null check (source in ('mangapill', 'asura', 'webtoon')),
  canonical_url text not null,
  title text not null,
  cover_url text,
  latest_chapter text,
  latest_chapter_url text,
  last_successful_check timestamptz,
  last_attempted_check timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (source, canonical_url)
);

alter table public.saved_manga add column if not exists id uuid default gen_random_uuid();
alter table public."reReads" add column if not exists id uuid default gen_random_uuid();
alter table public.saved_manga add column if not exists series_id uuid;
alter table public."reReads" add column if not exists series_id uuid;
alter table public.saved_manga alter column current_chapter type text using current_chapter::text;
alter table public."reReads" alter column current_chapter type text using current_chapter::text;

update public.saved_manga set chapter_link = 'https://www.mangapill.com' || chapter_link where chapter_link like '/%';
update public."reReads" set chapter_link = 'https://www.mangapill.com' || chapter_link where chapter_link like '/%';

create unique index if not exists saved_manga_id_key on public.saved_manga(id);
create unique index if not exists rereads_id_key on public."reReads"(id);

-- Existing records are Mangapill chapter links. Extract the stable numeric series id.
insert into public.series_sources (source, canonical_url, title, cover_url)
select distinct on (substring(chapter_link from '/chapters/([0-9]+)-'))
  'mangapill',
  'https://www.mangapill.com/manga/' || substring(chapter_link from '/chapters/([0-9]+)-'),
  name,
  cover_link
from (
  select name, chapter_link, cover_link from public.saved_manga
  union all
  select name, chapter_link, cover_link from public."reReads"
) legacy
where chapter_link ~ '/chapters/[0-9]+-'
on conflict (source, canonical_url) do nothing;

update public.saved_manga item
set series_id = series.id
from public.series_sources series
where item.series_id is null
  and series.source = 'mangapill'
  and series.canonical_url = 'https://www.mangapill.com/manga/' || substring(item.chapter_link from '/chapters/([0-9]+)-');

update public."reReads" item
set series_id = series.id
from public.series_sources series
where item.series_id is null
  and series.source = 'mangapill'
  and series.canonical_url = 'https://www.mangapill.com/manga/' || substring(item.chapter_link from '/chapters/([0-9]+)-');

alter table public.saved_manga drop constraint if exists saved_manga_series_id_fkey;
alter table public.saved_manga add constraint saved_manga_series_id_fkey foreign key (series_id) references public.series_sources(id);
alter table public."reReads" drop constraint if exists rereads_series_id_fkey;
alter table public."reReads" add constraint rereads_series_id_fkey foreign key (series_id) references public.series_sources(id);

create index if not exists saved_manga_user_id_idx on public.saved_manga(user_id);
create index if not exists rereads_user_id_idx on public."reReads"(user_id);
create index if not exists series_sources_last_check_idx on public.series_sources(last_successful_check);

-- Older app versions could save the same series more than once. Keep the row
-- with the greatest numeric chapter progress before enforcing uniqueness.
with ranked as (
  select
    id,
    row_number() over (
      partition by user_id, series_id
      order by
        case
          when current_chapter ~ '^[0-9]+(\.[0-9]+)?$' then current_chapter::numeric
          else null
        end desc nulls last,
        current_chapter desc nulls last,
        id
    ) as duplicate_rank
  from public.saved_manga
  where series_id is not null
)
delete from public.saved_manga item
using ranked
where item.id = ranked.id
  and ranked.duplicate_rank > 1;

with ranked as (
  select
    id,
    row_number() over (
      partition by user_id, series_id
      order by
        case
          when current_chapter ~ '^[0-9]+(\.[0-9]+)?$' then current_chapter::numeric
          else null
        end desc nulls last,
        current_chapter desc nulls last,
        id
    ) as duplicate_rank
  from public."reReads"
  where series_id is not null
)
delete from public."reReads" item
using ranked
where item.id = ranked.id
  and ranked.duplicate_rank > 1;

create unique index if not exists saved_manga_user_series_key on public.saved_manga(user_id, series_id) where series_id is not null;
create unique index if not exists rereads_user_series_key on public."reReads"(user_id, series_id) where series_id is not null;

alter table public.series_sources enable row level security;
-- No client policy is intentional: series metadata is accessed through the authenticated API.

