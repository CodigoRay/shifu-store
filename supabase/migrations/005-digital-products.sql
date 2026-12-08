-- Digital products and launch pricing for Shifu Store.
-- Run in Supabase SQL Editor before publishing the first ebook.

alter table public.products
  add column if not exists digital_file_path text,
  add column if not exists compare_at_price_usd numeric(10,2);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'digital-products',
  'digital-products',
  false,
  4194304,
  array['application/pdf']
)
on conflict (id) do update
set public = false,
    file_size_limit = 4194304,
    allowed_mime_types = array['application/pdf'];

-- The bucket is private. Uploads and signed download URLs are created server-side
-- with SUPABASE_SECRET_KEY after validating the admin session or a paid order.
