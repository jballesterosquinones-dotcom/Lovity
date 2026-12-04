-- Plan de alimentación: menús de ejemplo estructurados por tiempo de comida (antes iban como texto en indicaciones).
-- [{ "tiempo": "desayuno", "opciones": [{ "titulo": "...", "alimentos": ["...", "..."] }] }]
alter table public.dietas add column if not exists menus jsonb not null default '[]'::jsonb
  check (jsonb_typeof(menus) = 'array' and jsonb_array_length(menus) <= 5 and octet_length(menus::text) <= 20000);
