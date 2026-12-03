-- Evolución del paciente: capturas del especialista (estudios y medidas tomados en consulta) y fotos de seguimiento.
-- Las capturas viven aparte del expediente: la app del paciente sube su expediente completo con cada cambio y podría
-- pisarlas. Al abrir su app, el paciente las suma a sus datos; aquí quedan siempre como registro de quién las tomó.

create table if not exists public.capturas_clinicas (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null references auth.users (id) on delete cascade,
  autor_id uuid references auth.users (id) on delete set null default auth.uid(),
  tipo text not null check (tipo in ('laboratorio', 'medida')),
  fecha date not null,
  -- laboratorio: { "glucosa": 98, "hba1c": 5.7 }; medida: { "pesoKg": 78.4, "cinturaCm": 90 }.
  datos jsonb not null,
  nota text not null default '' check (char_length(nota) <= 300),
  creado timestamptz not null default now()
);
create index if not exists capturas_clinicas_paciente on public.capturas_clinicas (paciente_id, fecha);

alter table public.capturas_clinicas enable row level security;
create policy "capturas: paciente y su especialista leen" on public.capturas_clinicas for select to authenticated using (paciente_id = auth.uid() or public.es_medico_de(paciente_id));
create policy "capturas: el especialista registra" on public.capturas_clinicas for insert to authenticated with check (public.es_medico_de(paciente_id) and autor_id = auth.uid());
create policy "capturas: el autor borra" on public.capturas_clinicas for delete to authenticated using (autor_id = auth.uid());

create table if not exists public.fotos_seguimiento (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null references auth.users (id) on delete cascade,
  autor_id uuid references auth.users (id) on delete set null default auth.uid(),
  fecha date not null default current_date,
  vista text not null default 'frente' check (vista in ('frente', 'perfil', 'espalda', 'otra')),
  nota text not null default '' check (char_length(nota) <= 200),
  -- Ruta en el bucket privado «cuerpo»: <paciente_id>/seguimiento/<id>.jpg
  ruta text not null,
  creado timestamptz not null default now()
);
create index if not exists fotos_seguimiento_paciente on public.fotos_seguimiento (paciente_id, fecha);

alter table public.fotos_seguimiento enable row level security;
create policy "fotos: paciente y su especialista ven" on public.fotos_seguimiento for select to authenticated using (paciente_id = auth.uid() or public.es_medico_de(paciente_id));
create policy "fotos: paciente o su especialista suben" on public.fotos_seguimiento for insert to authenticated with check ((paciente_id = auth.uid() or public.es_medico_de(paciente_id)) and autor_id = auth.uid());
create policy "fotos: el autor o el paciente borran" on public.fotos_seguimiento for delete to authenticated using (autor_id = auth.uid() or paciente_id = auth.uid());
