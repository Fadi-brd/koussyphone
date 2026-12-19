-- KOUSSY PHONE — migration 001. À exécuter UNE FOIS dans Supabase > SQL Editor.
create extension if not exists pgcrypto;

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  brand text not null check (length(trim(brand)) > 0),
  model text not null check (length(trim(model)) > 0),
  category_id uuid not null references public.categories(id) on delete restrict,
  price numeric(12,2) not null check (price >= 0),
  short_description text,
  description text,
  specifications jsonb not null default '{}'::jsonb check (jsonb_typeof(specifications) = 'object'),
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  is_available boolean not null default true,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  image_url text not null,
  storage_path text,
  display_order integer not null default 0,
  created_at timestamptz not null default now()
);
-- Un seul propriétaire : seuls les utilisateurs listés ici sont administrateurs.
create table public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index products_category_idx on public.products(category_id);
create index products_active_idx on public.products(is_active, created_at desc);
create index product_images_idx on public.product_images(product_id, display_order);

create function public.touch_updated_at() returns trigger language plpgsql as
$$ begin new.updated_at = now(); return new; end $$;
create trigger products_touch before update on public.products
  for each row execute function public.touch_updated_at();

-- Vérification d'administrateur côté base de données (impossible à falsifier depuis le navigateur).
create function public.is_admin() returns boolean language sql stable security definer
set search_path = public as
$$ select exists (select 1 from public.admins where user_id = auth.uid()) $$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- Row Level Security
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.admins enable row level security;

create policy categories_read on public.categories for select using (is_active or public.is_admin());
create policy categories_admin on public.categories for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy products_read on public.products for select using (is_active or public.is_admin());
create policy products_admin on public.products for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy images_read on public.product_images for select using (
  public.is_admin() or exists (select 1 from public.products p where p.id = product_id and p.is_active));
create policy images_admin on public.product_images for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
-- admins : lecture de sa propre ligne uniquement ; AUCUNE policy d'écriture => personne ne peut s'auto-promouvoir.
create policy admins_self on public.admins for select to authenticated using (user_id = auth.uid());

revoke insert, update, delete, truncate on all tables in schema public from anon;
revoke all on public.admins from anon;

-- Stockage des images (lecture publique par URL, écriture réservée à l'admin)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'];
create policy pimg_select on storage.objects for select to authenticated
  using (bucket_id = 'product-images' and public.is_admin());
create policy pimg_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and public.is_admin());
create policy pimg_update on storage.objects for update to authenticated
  using (bucket_id = 'product-images' and public.is_admin())
  with check (bucket_id = 'product-images' and public.is_admin());
create policy pimg_delete on storage.objects for delete to authenticated
  using (bucket_id = 'product-images' and public.is_admin());

-- Catégories de départ (aucun produit factice)
insert into public.categories (name, slug) values
  ('Smartphones','phones'), ('Ordinateurs','computers'), ('AirPods','airpods'), ('Accessoires','accessories');

-- Mise à jour automatique du site public
alter publication supabase_realtime add table public.products, public.product_images, public.categories;
