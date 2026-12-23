-- A ready-made web search for the reviewer to open. Quoted, so a similar medicine name is not searched instead.
alter table public.missing_medicines add column search_link text generated always as (
  'https://www.google.com/search?q=%22' || regexp_replace(btrim(name), '[[:space:]"&+#%?]+', '+', 'g') || '%22+medicine+ingredient+Pakistan'
) stored;
