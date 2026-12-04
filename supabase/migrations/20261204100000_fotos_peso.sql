-- Fotos de seguimiento: peso de la persona el día de la foto (útil para fotos del pasado, cargadas después).
alter table public.fotos_seguimiento add column if not exists peso_kg numeric(5, 1) check (peso_kg between 20 and 400);
