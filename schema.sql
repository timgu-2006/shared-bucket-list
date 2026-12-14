-- ============================================================
--  Our Bucket List — Supabase setup
--  Run this whole file ONCE in: Supabase Dashboard → SQL Editor
-- ============================================================

create table if not exists public.bucket_items (
  id           uuid primary key default gen_random_uuid(),
  title        text not null,
  category     text not null default 'Wildcard',
  added_by     text not null default 'Both',
  status       text not null default 'open',       -- 'open' | 'done'
  note         text,
  created_at   timestamptz not null default now(),
  completed_at timestamptz
);

alter table public.bucket_items enable row level security;

-- Anyone with the app's public URL can read/write this list.
-- Fine for a private two-person list (see README "Privacy note").
drop policy if exists "bucket_items_select" on public.bucket_items;
create policy "bucket_items_select" on public.bucket_items for select using (true);

drop policy if exists "bucket_items_insert" on public.bucket_items;
create policy "bucket_items_insert" on public.bucket_items for insert with check (true);

drop policy if exists "bucket_items_update" on public.bucket_items;
create policy "bucket_items_update" on public.bucket_items for update using (true);

drop policy if exists "bucket_items_delete" on public.bucket_items;
create policy "bucket_items_delete" on public.bucket_items for delete using (true);

-- Enable realtime so edits show up instantly on both phones.
-- If this line errors because the table is already in the publication, ignore it.
alter publication supabase_realtime add table public.bucket_items;
