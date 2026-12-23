-- Names that were read clearly but are not in the catalogue. Reviewed by hand in the Supabase Table Editor.
-- Holds the name only: nothing links a row to a scan, a photo, a person or the rest of the prescription.
create table public.missing_medicines (
  id uuid primary key default gen_random_uuid(),
  name text not null check (btrim(name) <> ''),
  times_seen int not null default 1,
  ingredient text,
  strength text,
  dosage_form text,
  manufacturer text,
  registration_number text,
  source_link text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  reviewed_at timestamptz,
  medicine_id uuid
);
create unique index missing_medicines_name_idx on public.missing_medicines (lower(name));
comment on table public.missing_medicines is 'Fill in ingredient and source_link, then set status to approved or rejected.';

alter table public.missing_medicines enable row level security;
revoke all on public.missing_medicines from anon, authenticated;
grant all on public.missing_medicines to service_role;

-- Approving copies the row into the catalogue. Editing it later updates that copy, and un-approving removes it.
create or replace function public.apply_medicine_review() returns trigger
language plpgsql set search_path = public
as $$
begin
  if tg_op = 'UPDATE' and old.medicine_id is not null then
    delete from medicines where id = old.medicine_id;
  end if;
  new.medicine_id := null;
  new.reviewed_at := case when new.status = 'pending' then null else now() end;
  if new.status = 'approved' then
    if coalesce(btrim(new.ingredient), '') = '' then
      raise exception 'Fill in ingredient before approving %.', new.name;
    end if;
    if coalesce(new.source_link, '') !~* '^https?://[^[:space:]]+$' then
      raise exception 'Fill in source_link with a web address before approving %.', new.name;
    end if;
    insert into medicines (brand_name, generic_name, strength, dosage_form, manufacturer, registration_number, source, last_verified_at)
    values (btrim(new.name), btrim(new.ingredient), nullif(btrim(new.strength), ''), nullif(btrim(new.dosage_form), ''),
            nullif(btrim(new.manufacturer), ''), nullif(btrim(new.registration_number), ''), 'Reviewed: ' || new.source_link, now())
    returning id into new.medicine_id;
  end if;
  return new;
end $$;

create trigger missing_medicines_review
  before insert or update of name, ingredient, strength, dosage_form, manufacturer, registration_number, source_link, status
  on public.missing_medicines for each row execute function public.apply_medicine_review();

create or replace function public.record_missing_medicines(p_names text[])
returns table (id uuid) language sql set search_path = public
as $$
  insert into missing_medicines (name)
  select distinct on (lower(n)) n from unnest(p_names) as n order by lower(n)
  on conflict (lower(name)) do update set times_seen = missing_medicines.times_seen + 1, last_seen = now()
  returning missing_medicines.id
$$;

-- Same daily cleanup as before, plus unreviewed names that only one scan ever produced.
create or replace function public.delete_scans(p_ids uuid[])
returns table (id uuid) language sql set search_path = public
as $$
  delete from rate_limits where window_start < now() - interval '2 days';
  delete from missing_medicines where status = 'pending' and times_seen = 1 and last_seen < now() - interval '30 days';
  delete from scan_jobs where scan_jobs.id = any(p_ids) returning scan_jobs.id
$$;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on all functions in schema public to service_role;
