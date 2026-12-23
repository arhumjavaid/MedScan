-- MediScan core schema: medicine catalogue, scan jobs (no prescription content), rate limits.
create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;

-- array_to_string/lower over arrays is not IMMUTABLE by default, so wrap it for the generated column.
create or replace function public.lower_array(p text[]) returns text[]
language sql immutable parallel safe
as $$ select coalesce(array_agg(lower(btrim(x))), '{}') from unnest(p) as x $$;

create table public.medicines (
  id uuid primary key default gen_random_uuid(),
  brand_name text not null check (btrim(brand_name) <> ''),
  generic_name text,
  strength text,
  dosage_form text,
  manufacturer text,
  registration_number text,
  alternative_names text[] not null default '{}',
  -- Provenance: every record says where it came from. Synthetic records are flagged.
  source text not null,
  is_demo boolean not null default false,
  last_verified_at timestamptz,
  created_at timestamptz not null default now(),
  alternative_names_lower text[] generated always as (public.lower_array(alternative_names)) stored,
  constraint verified_unless_demo check (is_demo or last_verified_at is not null),
  constraint medicines_identity unique nulls not distinct (brand_name, strength, dosage_form, manufacturer)
);

create index medicines_brand_idx on public.medicines (lower(brand_name));
create index medicines_generic_idx on public.medicines (lower(generic_name));
create index medicines_strength_idx on public.medicines (strength);
create index medicines_brand_trgm on public.medicines using gin (lower(brand_name) extensions.gin_trgm_ops);
create index medicines_generic_trgm on public.medicines using gin (lower(generic_name) extensions.gin_trgm_ops);
create index medicines_alt_idx on public.medicines using gin (alternative_names_lower);

-- One row per scan attempt. Deliberately holds no prescription content.
create table public.scan_jobs (
  id uuid primary key,
  object_path text not null,
  stage text not null default 'awaiting_upload'
    check (stage in ('awaiting_upload', 'reading', 'matching', 'finishing', 'done', 'failed')),
  created_at timestamptz not null default now()
);
create index scan_jobs_created_idx on public.scan_jobs (created_at);

create table public.rate_limits (
  bucket text not null,
  window_start timestamptz not null,
  hits int not null default 1,
  primary key (bucket, window_start)
);

-- Everything goes through the backend. No policies means anon/authenticated can read nothing.
alter table public.medicines enable row level security;
alter table public.scan_jobs enable row level security;
alter table public.rate_limits enable row level security;
revoke all on public.medicines, public.scan_jobs, public.rate_limits from anon, authenticated;
grant all on public.medicines, public.scan_jobs, public.rate_limits to service_role;

-- Candidates for every written name in one round trip.
create or replace function public.match_medicines(p_names text[])
returns table (
  query_index int, brand_name text, generic_name text, strength text, dosage_form text,
  manufacturer text, is_demo boolean, is_exact boolean, similarity real
)
language sql stable set search_path = public, extensions
as $$
  select (q.ord - 1)::int, c.*
  from unnest(p_names) with ordinality as q(name, ord)
  cross join lateral (
    select m.brand_name, m.generic_name, m.strength, m.dosage_form, m.manufacturer, m.is_demo,
      (lower(m.brand_name) = lower(q.name) or lower(m.generic_name) = lower(q.name)
        or m.alternative_names_lower @> array[lower(q.name)]) is true as is_exact,
      greatest(similarity(lower(m.brand_name), lower(q.name)),
               coalesce(similarity(lower(m.generic_name), lower(q.name)), 0)) as sim
    from medicines m
    where lower(m.brand_name) = lower(q.name)
       or lower(m.generic_name) = lower(q.name)
       or m.alternative_names_lower @> array[lower(q.name)]
       or lower(m.brand_name) % lower(q.name)
       or lower(m.generic_name) % lower(q.name)
    order by is_exact desc, sim desc, m.brand_name, m.strength
    limit 40
  ) c
$$;

create or replace function public.search_medicines(p_query text, p_limit int)
returns table (
  id uuid, brand_name text, generic_name text, strength text, dosage_form text,
  manufacturer text, is_demo boolean
)
language sql stable set search_path = public, extensions
as $$
  select m.id, m.brand_name, m.generic_name, m.strength, m.dosage_form, m.manufacturer, m.is_demo
  from medicines m
  where lower(m.brand_name) % lower(p_query)
     or lower(m.generic_name) % lower(p_query)
     or starts_with(lower(m.brand_name), lower(p_query))
     or starts_with(lower(m.generic_name), lower(p_query))
     or m.alternative_names_lower @> array[lower(p_query)]
  order by starts_with(lower(m.brand_name), lower(p_query)) desc,
           similarity(lower(m.brand_name), lower(p_query)) desc, m.brand_name, m.strength
  limit least(p_limit, 50)
$$;

create or replace function public.create_scan(p_id uuid, p_path text)
returns table (id uuid) language sql set search_path = public
as $$ insert into scan_jobs (id, object_path) values (p_id, p_path) returning scan_jobs.id $$;

-- Atomic claim: only one request can ever start a given scan, so double submits never double-bill.
create or replace function public.claim_scan(p_id uuid)
returns table (object_path text) language sql set search_path = public
as $$
  update scan_jobs set stage = 'reading'
  where id = p_id and stage = 'awaiting_upload' and created_at > now() - interval '30 minutes'
  returning scan_jobs.object_path
$$;

create or replace function public.set_scan_stage(p_id uuid, p_stage text)
returns table (id uuid) language sql set search_path = public
as $$ update scan_jobs set stage = p_stage where scan_jobs.id = p_id returning scan_jobs.id $$;

create or replace function public.get_scan_stage(p_id uuid)
returns table (stage text) language sql stable set search_path = public
as $$ select stage from scan_jobs where id = p_id $$;

-- Signed upload URLs live for 2 hours, so anything older than 3 hours can no longer be written to.
create or replace function public.expired_scans()
returns table (id uuid, object_path text) language sql stable set search_path = public
as $$ select id, object_path from scan_jobs where created_at < now() - interval '3 hours' order by created_at limit 100 $$;

create or replace function public.delete_scans(p_ids uuid[])
returns table (id uuid) language sql set search_path = public
as $$
  delete from rate_limits where window_start < now() - interval '2 days';
  delete from scan_jobs where scan_jobs.id = any(p_ids) returning scan_jobs.id
$$;

create or replace function public.hit_rate_limit(p_bucket text, p_window_seconds int, p_max int)
returns table (allowed boolean) language sql set search_path = public
as $$
  insert into rate_limits (bucket, window_start)
  values (p_bucket, to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds))
  on conflict (bucket, window_start) do update set hits = rate_limits.hits + 1
  returning hits <= p_max
$$;

create or replace function public.catalogue_info()
returns table (total int, demo int) language sql stable set search_path = public
as $$ select count(*)::int, (count(*) filter (where is_demo))::int from medicines $$;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on all functions in schema public to service_role;
