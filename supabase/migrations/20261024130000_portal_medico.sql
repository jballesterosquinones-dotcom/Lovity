-- Portal médico: médicos de la red, vínculo médico–paciente (con consentimiento del paciente), notas clínicas e
-- indicaciones. Un médico solo ve el expediente de los pacientes que lo autorizaron y mientras el vínculo siga activo.

create table if not exists public.medicos (
  user_id uuid primary key references auth.users (id) on delete cascade,
  nombre text not null check (char_length(nombre) between 3 and 120),
  especialidad text not null check (char_length(especialidad) between 3 and 80),
  cedula text not null check (char_length(cedula) between 4 and 20),
  -- Código que el médico comparte con sus pacientes para vincularse.
  codigo text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)),
  activo boolean not null default true,
  creado timestamptz not null default now()
);

create table if not exists public.administradores (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create table if not exists public.asignaciones (
  medico_id uuid not null references public.medicos (user_id) on delete cascade,
  paciente_id uuid not null references auth.users (id) on delete cascade,
  estado text not null default 'activa' check (estado in ('activa', 'terminada')),
  creado timestamptz not null default now(),
  terminado timestamptz,
  primary key (medico_id, paciente_id)
);
create index if not exists asignaciones_paciente on public.asignaciones (paciente_id);

create table if not exists public.notas_clinicas (
  id uuid primary key default gen_random_uuid(),
  medico_id uuid not null references public.medicos (user_id) on delete cascade,
  paciente_id uuid not null references auth.users (id) on delete cascade,
  texto text not null check (char_length(texto) between 1 and 5000),
  visible_paciente boolean not null default false,
  creado timestamptz not null default now()
);
create index if not exists notas_paciente on public.notas_clinicas (paciente_id, creado desc);

create table if not exists public.indicaciones (
  id uuid primary key default gen_random_uuid(),
  medico_id uuid not null references public.medicos (user_id) on delete cascade,
  paciente_id uuid not null references auth.users (id) on delete cascade,
  tipo text not null default 'peptido' check (tipo in ('peptido', 'suplemento')),
  -- Id del catálogo de péptidos o suplementos de la app (vacío si es uno que no está en el catálogo).
  ref text not null default '' check (char_length(ref) <= 60),
  nombre text not null check (char_length(nombre) between 2 and 80),
  dosis text not null check (char_length(dosis) between 1 and 80),
  frecuencia text not null check (frecuencia in ('diaria', 'semanal', 'personalizada', 'ocasional')),
  cada_dias int check (cada_dias between 1 and 90),
  inicio date not null default current_date,
  fin date,
  instrucciones text not null default '' check (char_length(instrucciones) <= 1000),
  estado text not null default 'activa' check (estado in ('activa', 'suspendida', 'terminada')),
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now()
);
create index if not exists indicaciones_paciente on public.indicaciones (paciente_id);

-- ---------------------------------------------------------------- Funciones de apoyo (se ejecutan con permisos
-- del dueño para poder consultar tablas protegidas sin abrirlas; cada una valida a quien la llama).

create or replace function public.es_medico_de(p_paciente uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from asignaciones a join medicos m on m.user_id = a.medico_id
    where a.medico_id = auth.uid() and a.paciente_id = p_paciente and a.estado = 'activa' and m.activo
  );
$$;

create or replace function public.es_administrador()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from administradores where user_id = auth.uid());
$$;

-- El paciente autoriza a un médico con su código. Devuelve el nombre y la especialidad del médico.
create or replace function public.vincular_medico(p_codigo text)
returns table (medico_id uuid, nombre text, especialidad text)
language plpgsql security definer set search_path = public as $$
declare
  m medicos;
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  select * into m from medicos where codigo = upper(trim(p_codigo)) and activo;
  if not found then raise exception 'codigo_invalido'; end if;
  if m.user_id = auth.uid() then raise exception 'mismo_usuario'; end if;
  insert into asignaciones (medico_id, paciente_id, estado)
  values (m.user_id, auth.uid(), 'activa')
  on conflict (medico_id, paciente_id) do update set estado = 'activa', terminado = null;
  return query select m.user_id, m.nombre, m.especialidad;
end;
$$;

-- El paciente retira su autorización: el médico deja de ver su expediente de inmediato.
create or replace function public.desvincular_medico(p_medico uuid)
returns void language sql security definer set search_path = public as $$
  update asignaciones set estado = 'terminada', terminado = now()
  where medico_id = p_medico and paciente_id = auth.uid() and estado = 'activa';
$$;

-- Médicos que ha autorizado el paciente que llama.
create or replace function public.mis_medicos()
returns table (medico_id uuid, nombre text, especialidad text, cedula text, desde timestamptz)
language sql stable security definer set search_path = public as $$
  select m.user_id, m.nombre, m.especialidad, m.cedula, a.creado
  from asignaciones a join medicos m on m.user_id = a.medico_id
  where a.paciente_id = auth.uid() and a.estado = 'activa'
  order by a.creado;
$$;

-- Pacientes del médico que llama, con su correo (que vive en auth.users).
create or replace function public.mis_pacientes()
returns table (paciente_id uuid, correo text, desde timestamptz)
language sql stable security definer set search_path = public as $$
  select a.paciente_id, u.email::text, a.creado
  from asignaciones a join auth.users u on u.id = a.paciente_id
  where a.medico_id = auth.uid() and a.estado = 'activa'
  order by a.creado desc;
$$;

revoke all on function public.vincular_medico(text), public.desvincular_medico(uuid), public.mis_medicos(), public.mis_pacientes() from public, anon;
grant execute on function public.vincular_medico(text), public.desvincular_medico(uuid), public.mis_medicos(), public.mis_pacientes() to authenticated;

-- ---------------------------------------------------------------- Seguridad por fila

alter table public.medicos enable row level security;
alter table public.administradores enable row level security;
alter table public.asignaciones enable row level security;
alter table public.notas_clinicas enable row level security;
alter table public.indicaciones enable row level security;

create policy "médico ve su ficha" on public.medicos
  for select to authenticated using (user_id = auth.uid() or public.es_administrador());
create policy "administrador gestiona médicos" on public.medicos
  for all to authenticated using (public.es_administrador()) with check (public.es_administrador());

create policy "administrador se reconoce" on public.administradores
  for select to authenticated using (user_id = auth.uid());

create policy "partes ven su vínculo" on public.asignaciones
  for select to authenticated using (medico_id = auth.uid() or paciente_id = auth.uid());

create policy "médico lee expedientes autorizados" on public.expedientes
  for select to authenticated using (public.es_medico_de(user_id));

create policy "médico lee sus notas" on public.notas_clinicas
  for select to authenticated using (medico_id = auth.uid() and public.es_medico_de(paciente_id));
create policy "médico escribe notas" on public.notas_clinicas
  for insert to authenticated with check (medico_id = auth.uid() and public.es_medico_de(paciente_id));
create policy "médico edita sus notas" on public.notas_clinicas
  for update to authenticated using (medico_id = auth.uid() and public.es_medico_de(paciente_id))
  with check (medico_id = auth.uid() and public.es_medico_de(paciente_id));
create policy "médico borra sus notas" on public.notas_clinicas
  for delete to authenticated using (medico_id = auth.uid() and public.es_medico_de(paciente_id));
create policy "paciente lee notas compartidas" on public.notas_clinicas
  for select to authenticated using (paciente_id = auth.uid() and visible_paciente);

create policy "médico lee sus indicaciones" on public.indicaciones
  for select to authenticated using (medico_id = auth.uid() and public.es_medico_de(paciente_id));
create policy "médico crea indicaciones" on public.indicaciones
  for insert to authenticated with check (medico_id = auth.uid() and public.es_medico_de(paciente_id));
create policy "médico actualiza indicaciones" on public.indicaciones
  for update to authenticated using (medico_id = auth.uid() and public.es_medico_de(paciente_id))
  with check (medico_id = auth.uid() and public.es_medico_de(paciente_id));
create policy "paciente lee sus indicaciones" on public.indicaciones
  for select to authenticated using (paciente_id = auth.uid());
