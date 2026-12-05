-- Menús de ejemplo con recetas (pasos de preparación): más espacio por plan.
alter table public.dietas drop constraint if exists dietas_menus_check;
alter table public.dietas add constraint dietas_menus_check
  check (jsonb_typeof(menus) = 'array' and jsonb_array_length(menus) <= 5 and octet_length(menus::text) <= 80000);
