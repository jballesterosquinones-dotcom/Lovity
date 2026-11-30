-- Módulo de marketing, fase 3: plan completo de la campaña creado desde un prompt (estructura por red, conjuntos,
-- presupuesto, palabras clave, evento de optimización y calendario 30/60/90). Se guarda junto a la campaña para revisión.

alter table public.marketing_campanas add column if not exists plan jsonb check (plan is null or pg_column_size(plan) <= 60000);
alter table public.marketing_campanas add column if not exists prompt text not null default '' check (char_length(prompt) <= 1000);
