-- =============================================================
--  ROSVELA SHOP — Setup de Supabase
--  Ejecutar TODO este archivo en: Supabase > SQL Editor > New query > Run
-- =============================================================

-- 1) Tabla de productos ----------------------------------------
create table if not exists public.products (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  description  text,
  price        numeric(10,2) not null check (price >= 0),
  category     text not null check (category in (
    'tacos','blusas','carteras','vestidos',
    'chamarras','faldas','pantalones','conjuntos','deportivos','accesorios','maquillaje',
    'otros'
  )),
  sizes        text,                       -- ej: "35, 36, 37" o "S, M, L"
  image_url    text,                       -- URL pública de la imagen
  image_path   text,                       -- ruta interna en Storage (para borrar)
  available    boolean not null default true,
  featured     boolean not null default false,
  created_at   timestamptz not null default now()
);

create index if not exists products_created_at_idx on public.products (created_at desc);

-- Acceso de la API a la tabla (por si "Grant API access automatically" está apagado).
-- RLS (abajo) es quien realmente restringe qué puede hacer cada rol.
grant usage on schema public to anon, authenticated;
grant select on public.products to anon;
grant select, insert, update, delete on public.products to authenticated;

-- 2) Seguridad a nivel de fila (RLS) ---------------------------
alter table public.products enable row level security;

drop policy if exists "Lectura pública"        on public.products;
drop policy if exists "Admin puede insertar"   on public.products;
drop policy if exists "Admin puede actualizar" on public.products;
drop policy if exists "Admin puede borrar"     on public.products;

-- Cualquiera puede VER productos (la tienda)
create policy "Lectura pública"
  on public.products for select
  to anon, authenticated
  using (true);

-- Solo usuarios logueados (admin) pueden escribir
create policy "Admin puede insertar"
  on public.products for insert
  to authenticated
  with check (true);

create policy "Admin puede actualizar"
  on public.products for update
  to authenticated
  using (true) with check (true);

create policy "Admin puede borrar"
  on public.products for delete
  to authenticated
  using (true);

-- 3) Storage: bucket público para imágenes ---------------------
insert into storage.buckets (id, name, public)
values ('products', 'products', true)
on conflict (id) do update set public = true;

drop policy if exists "Imágenes públicas"         on storage.objects;
drop policy if exists "Admin sube imágenes"       on storage.objects;
drop policy if exists "Admin actualiza imágenes"  on storage.objects;
drop policy if exists "Admin borra imágenes"      on storage.objects;

create policy "Imágenes públicas"
  on storage.objects for select
  using (bucket_id = 'products');

create policy "Admin sube imágenes"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'products');

create policy "Admin actualiza imágenes"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'products');

create policy "Admin borra imágenes"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'products');
