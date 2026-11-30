-- Solicitudes capturadas desde la landing: pacientes (evaluación) y médicos (red ElaviaMD).
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  profile text not null check (profile in ('paciente', 'medico')),
  name text not null check (char_length(name) between 2 and 120),
  email text not null check (char_length(email) <= 254),
  phone text check (char_length(phone) <= 30),
  treatment text check (treatment in ('peso', 'diabetes', 'longevidad', 'prevencion')),
  specialty text check (char_length(specialty) <= 120),
  city text check (char_length(city) <= 120),
  status text not null default 'nuevo',
  constraint paciente_con_tratamiento check (profile <> 'paciente' or treatment is not null)
);

alter table public.leads enable row level security;

-- Los visitantes anónimos solo pueden insertar; nadie puede leer con la clave pública.
create policy "anon puede crear leads"
  on public.leads for insert
  to anon, authenticated
  with check (true);
