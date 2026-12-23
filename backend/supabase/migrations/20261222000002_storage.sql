-- Private bucket for prescription photos in transit. Never make this public.
-- No storage.objects policies are created, so only the backend's secret key can read it;
-- phones can only write to the single path named in their signed upload URL.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('prescription-uploads', 'prescription-uploads', false, 6291456, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
