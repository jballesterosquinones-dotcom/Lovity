-- Análisis de comida por foto (solo socios con plan de pago). Historial privado del paciente: ni el médico ni el
-- equipo lo ven. La foto se guarda en miniatura en un bucket privado, en la carpeta del propio paciente.

create table if not exists public.analisis_comida (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  foto text,
  nota text not null default '' check (char_length(nota) <= 200),
  resultado jsonb not null,
  modelo text,
  creado timestamptz not null default now()
);
create index if not exists analisis_comida_usuario on public.analisis_comida (user_id, creado desc);

alter table public.analisis_comida enable row level security;
-- Las filas las crea el servidor (después de verificar el plan); el paciente las lee y las borra.
create policy "paciente ve sus análisis" on public.analisis_comida for select to authenticated using (user_id = auth.uid());
create policy "paciente borra sus análisis" on public.analisis_comida for delete to authenticated using (user_id = auth.uid());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('comidas', 'comidas', false, 1048576, array['image/jpeg'])
on conflict (id) do nothing;
create policy "paciente ve sus fotos de comida" on storage.objects
  for select to authenticated using (bucket_id = 'comidas' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "paciente borra sus fotos de comida" on storage.objects
  for delete to authenticated using (bucket_id = 'comidas' and (storage.foldername(name))[1] = auth.uid()::text);

-- ¿Tiene un plan de pago vigente? (fecha del centro de México). Lo usa el servidor antes de llamar a la IA.
create or replace function public.tiene_plan_activo(p_usuario uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from suscripciones where paciente_id = p_usuario and estado = 'activa'
    and (now() at time zone 'America/Mexico_City')::date between inicio and fin);
$$;
revoke all on function public.tiene_plan_activo(uuid) from public, anon, authenticated;
