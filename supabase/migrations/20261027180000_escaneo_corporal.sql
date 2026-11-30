-- Composición corporal: escaneos con dos fotos (frente y perfil) medidos en el dispositivo, capturas manuales y
-- resultados de báscula de bioimpedancia (InBody u otra). Los hace el paciente o su médico; las fotos son privadas.

create table if not exists public.escaneos_corporales (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null references auth.users (id) on delete cascade,
  autor uuid references auth.users (id) on delete set null default auth.uid(),
  fuente text not null default 'foto' check (fuente in ('foto', 'manual', 'bioimpedancia')),
  fecha timestamptz not null default now(),
  talla_cm numeric(5, 1) not null check (talla_cm between 100 and 230),
  peso_kg numeric(5, 1) not null check (peso_kg between 25 and 350),
  medidas jsonb not null default '{}'::jsonb,
  composicion jsonb not null default '{}'::jsonb,
  calidad jsonb,
  fotos jsonb,
  calibracion numeric(5, 3) not null default 1 check (calibracion between 0.7 and 1.3),
  nota text not null default '' check (char_length(nota) <= 300),
  creado timestamptz not null default now()
);
create index if not exists escaneos_corporales_paciente on public.escaneos_corporales (paciente_id, fecha desc);

alter table public.escaneos_corporales enable row level security;
create policy "cuerpo: paciente y su médico leen" on public.escaneos_corporales for select to authenticated using (paciente_id = auth.uid() or public.es_medico_de(paciente_id));
create policy "cuerpo: paciente o su médico registran" on public.escaneos_corporales for insert to authenticated with check ((paciente_id = auth.uid() or public.es_medico_de(paciente_id)) and autor = auth.uid());
create policy "cuerpo: el autor corrige o borra" on public.escaneos_corporales for delete to authenticated using (autor = auth.uid() or paciente_id = auth.uid());

-- Fotos en carpeta del paciente: <paciente_id>/<escaneo>/frente.jpg y perfil.jpg.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cuerpo', 'cuerpo', false, 3145728, array['image/jpeg'])
on conflict (id) do nothing;
create policy "cuerpo: ver fotos propias o de mis pacientes" on storage.objects for select to authenticated
  using (bucket_id = 'cuerpo' and ((storage.foldername(name))[1] = auth.uid()::text or public.es_medico_de(((storage.foldername(name))[1])::uuid)));
create policy "cuerpo: subir fotos propias o de mis pacientes" on storage.objects for insert to authenticated
  with check (bucket_id = 'cuerpo' and ((storage.foldername(name))[1] = auth.uid()::text or public.es_medico_de(((storage.foldername(name))[1])::uuid)));
create policy "cuerpo: borrar fotos propias o de mis pacientes" on storage.objects for delete to authenticated
  using (bucket_id = 'cuerpo' and ((storage.foldername(name))[1] = auth.uid()::text or public.es_medico_de(((storage.foldername(name))[1])::uuid)));
