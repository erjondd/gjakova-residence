-- =====================================================================
-- The Gjakova Residence — database schema, RLS policies and storage
-- Run in the Supabase SQL editor (or `supabase db push`).
-- =====================================================================

-- ---------- Admin users -------------------------------------------------
-- A user is an administrator when their auth user id is listed here.
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;

-- SECURITY DEFINER so policies can check admin status without exposing the table.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid());
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

drop policy if exists "admins can read admin list" on public.admin_users;
create policy "admins can read admin list" on public.admin_users
  for select to authenticated using (public.is_admin());

-- ---------- Apartments ---------------------------------------------------
create table if not exists public.apartments (
  id text primary key check (id ~ '^[a-z0-9][a-z0-9-]{0,62}$'),
  apartment_number text not null unique,
  name text not null default '',
  unit_type text not null default '',
  floor integer not null check (floor >= 0 and floor < 200),
  area numeric(8, 2) not null check (area > 0),
  bedrooms integer not null default 0 check (bedrooms >= 0),
  bathrooms integer not null default 1 check (bathrooms >= 0),
  price numeric(12, 2) not null check (price >= 0),
  status text not null default 'available' check (status in ('available', 'reserved', 'sold')),
  description text not null default '',
  floor_plan_url text,
  interior_model_url text,
  gallery_urls text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists apartments_floor_idx on public.apartments (floor);
create index if not exists apartments_status_idx on public.apartments (status);

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists apartments_set_updated_at on public.apartments;
create trigger apartments_set_updated_at before update on public.apartments
  for each row execute function public.set_updated_at();

alter table public.apartments enable row level security;

drop policy if exists "apartments are public" on public.apartments;
create policy "apartments are public" on public.apartments
  for select to anon, authenticated using (true);

drop policy if exists "admins insert apartments" on public.apartments;
create policy "admins insert apartments" on public.apartments
  for insert to authenticated with check (public.is_admin());

drop policy if exists "admins update apartments" on public.apartments;
create policy "admins update apartments" on public.apartments
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admins delete apartments" on public.apartments;
create policy "admins delete apartments" on public.apartments
  for delete to authenticated using (public.is_admin());

-- ---------- Inquiries ----------------------------------------------------
create table if not exists public.inquiries (
  id uuid primary key default gen_random_uuid(),
  apartment_id text references public.apartments (id) on update cascade on delete set null,
  customer_name text not null check (char_length(customer_name) between 2 and 120),
  email text not null check (char_length(email) <= 200 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text check (phone is null or char_length(phone) <= 32),
  message text check (message is null or char_length(message) <= 2000),
  created_at timestamptz not null default now()
);

create index if not exists inquiries_created_idx on public.inquiries (created_at desc);

alter table public.inquiries enable row level security;

-- Anyone may submit an inquiry, nobody but admins may read / delete them.
drop policy if exists "anyone can submit inquiries" on public.inquiries;
create policy "anyone can submit inquiries" on public.inquiries
  for insert to anon, authenticated with check (true);

drop policy if exists "admins read inquiries" on public.inquiries;
create policy "admins read inquiries" on public.inquiries
  for select to authenticated using (public.is_admin());

drop policy if exists "admins delete inquiries" on public.inquiries;
create policy "admins delete inquiries" on public.inquiries
  for delete to authenticated using (public.is_admin());

-- ---------- Site settings (building model URL, mesh mapping) -------------
create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.site_settings enable row level security;

drop policy if exists "settings are public" on public.site_settings;
create policy "settings are public" on public.site_settings
  for select to anon, authenticated using (true);

drop policy if exists "admins write settings" on public.site_settings;
create policy "admins write settings" on public.site_settings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- Storage buckets ---------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('floor-plans', 'floor-plans', true, 10485760, array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']),
  ('gallery', 'gallery', true, 10485760, array['image/png', 'image/jpeg', 'image/webp']),
  ('models', 'models', true, 104857600, array['model/gltf-binary', 'application/octet-stream'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "public read site assets" on storage.objects;
create policy "public read site assets" on storage.objects
  for select to anon, authenticated using (bucket_id in ('floor-plans', 'gallery', 'models'));

drop policy if exists "admins upload site assets" on storage.objects;
create policy "admins upload site assets" on storage.objects
  for insert to authenticated with check (bucket_id in ('floor-plans', 'gallery', 'models') and public.is_admin());

drop policy if exists "admins update site assets" on storage.objects;
create policy "admins update site assets" on storage.objects
  for update to authenticated using (bucket_id in ('floor-plans', 'gallery', 'models') and public.is_admin());

drop policy if exists "admins delete site assets" on storage.objects;
create policy "admins delete site assets" on storage.objects
  for delete to authenticated using (bucket_id in ('floor-plans', 'gallery', 'models') and public.is_admin());
