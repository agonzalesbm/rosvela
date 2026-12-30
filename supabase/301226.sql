alter table public.products drop constraint if exists products_category_check;      
alter table public.products add constraint products_category_check check (category in (
  'tacos','blusas','carteras','vestidos',
  'chamarras','faldas','pantalones','conjuntos','deportivos','accesorios',          
  'maquillaje',
  'otros'
));

-- Deportivos, and others agregated
