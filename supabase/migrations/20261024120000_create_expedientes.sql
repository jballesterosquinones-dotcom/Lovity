-- Expediente de salud de cada paciente: un registro por cuenta con el mismo contenido que la app guarda en el
-- navegador (perfil, hábitos, estudios, planes y registro diario). Datos sensibles (LFPDPPP): solo con consentimiento
-- expreso y solo visibles para su dueño.
create table if not exists public.expedientes (
  user_id uuid primary key references auth.users (id) on delete cascade,
  perfil jsonb,
  habitos jsonb,
  mediciones jsonb not null default '[]'::jsonb,
  menu jsonb,
  entrenamiento jsonb,
  registro jsonb,
  consentimiento jsonb not null,
  version text,
  actualizado timestamptz not null default now(),
  constraint consentimiento_expreso check ((consentimiento ->> 'acepto')::boolean is true),
  constraint mediciones_lista check (jsonb_typeof(mediciones) = 'array' and jsonb_array_length(mediciones) <= 5000)
);

alter table public.expedientes enable row level security;

create policy "dueño lee su expediente" on public.expedientes
  for select to authenticated using (auth.uid() = user_id);
create policy "dueño crea su expediente" on public.expedientes
  for insert to authenticated with check (auth.uid() = user_id);
create policy "dueño actualiza su expediente" on public.expedientes
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "dueño borra su expediente" on public.expedientes
  for delete to authenticated using (auth.uid() = user_id);

-- Solicitudes de especialistas para aparecer en el directorio: cualquiera puede enviar una (sin cuenta), con campos y
-- tamaños acotados; nadie las puede leer, cambiar ni borrar con la clave pública (se revisan en el panel).
create table if not exists public.solicitudes_especialistas (
  id uuid primary key default gen_random_uuid(),
  creado timestamptz not null default now(),
  nombre text not null check (char_length(nombre) between 5 and 120),
  especialidad text not null check (especialidad in ('endocrinologia', 'medicina_interna', 'medicina_deporte', 'nutricion', 'fisioterapia', 'entrenamiento')),
  cedula text not null check (char_length(cedula) <= 20),
  certificacion text not null default '' check (char_length(certificacion) <= 120),
  municipio text not null check (char_length(municipio) <= 40),
  domicilio text not null default '' check (char_length(domicilio) <= 200),
  modalidad text not null check (modalidad in ('presencial', 'en_linea', 'ambas')),
  whatsapp text not null check (char_length(whatsapp) between 10 and 20),
  correo text not null check (char_length(correo) <= 120 and correo ~ '^[^@ ]+@[^@ ]+[.][^@ ]+$'),
  sitio text not null default '' check (char_length(sitio) <= 200),
  costo text not null default '' check (char_length(costo) <= 60),
  descripcion text not null default '' check (char_length(descripcion) <= 400),
  enfoques text[] not null default '{}' check (cardinality(enfoques) <= 8),
  experiencia int not null check (experiencia between 0 and 60),
  idiomas text[] not null default '{}' check (cardinality(idiomas) <= 5),
  agenda text not null default '' check (char_length(agenda) <= 200),
  acepto boolean not null check (acepto)
);

alter table public.solicitudes_especialistas enable row level security;

create policy "cualquiera envía solicitud" on public.solicitudes_especialistas
  for insert to anon, authenticated with check (true);
