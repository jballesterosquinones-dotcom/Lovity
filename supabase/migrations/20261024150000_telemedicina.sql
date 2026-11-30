-- Telemedicina: horarios del médico, citas con videoconsulta y mensajes paciente–médico.
-- Horarios en hora del centro de México (America/Mexico_City, sin horario de verano desde 2022).

create table if not exists public.disponibilidad (
  id uuid primary key default gen_random_uuid(),
  medico_id uuid not null references public.medicos (user_id) on delete cascade,
  -- 0 = domingo … 6 = sábado (como extract(dow)).
  dia_semana int not null check (dia_semana between 0 and 6),
  hora_inicio time not null,
  hora_fin time not null,
  duracion_min int not null default 30 check (duracion_min in (15, 20, 30, 45, 60)),
  constraint horario_valido check (hora_fin > hora_inicio)
);
create index if not exists disponibilidad_medico on public.disponibilidad (medico_id, dia_semana);

create table if not exists public.citas (
  id uuid primary key default gen_random_uuid(),
  medico_id uuid not null references public.medicos (user_id) on delete cascade,
  paciente_id uuid not null references auth.users (id) on delete cascade,
  inicio timestamptz not null,
  fin timestamptz not null,
  estado text not null default 'agendada' check (estado in ('agendada', 'cancelada', 'completada')),
  motivo text not null default '' check (char_length(motivo) <= 300),
  -- Sala de Daily; la crea el servidor la primera vez que alguien entra.
  sala text,
  cancelada_por uuid,
  creado timestamptz not null default now(),
  constraint cita_valida check (fin > inicio)
);
-- Un médico no puede tener dos citas vigentes a la misma hora.
create unique index if not exists citas_sin_empalme on public.citas (medico_id, inicio) where estado = 'agendada';
create index if not exists citas_paciente on public.citas (paciente_id, inicio);

create table if not exists public.mensajes (
  id uuid primary key default gen_random_uuid(),
  medico_id uuid not null references public.medicos (user_id) on delete cascade,
  paciente_id uuid not null references auth.users (id) on delete cascade,
  autor_id uuid not null references auth.users (id) on delete cascade,
  texto text not null check (char_length(texto) between 1 and 2000),
  creado timestamptz not null default now(),
  leido timestamptz
);
create index if not exists mensajes_conversacion on public.mensajes (medico_id, paciente_id, creado);

-- ---------------------------------------------------------------- Funciones de apoyo

create or replace function public.es_paciente_de(p_medico uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from asignaciones a join medicos m on m.user_id = a.medico_id
    where a.paciente_id = auth.uid() and a.medico_id = p_medico and a.estado = 'activa' and m.activo
  );
$$;

-- Horas ya ocupadas del médico (sin decir de quién), para que el paciente vea solo los horarios libres.
create or replace function public.horarios_ocupados(p_medico uuid, p_desde timestamptz, p_hasta timestamptz)
returns table (inicio timestamptz)
language sql stable security definer set search_path = public as $$
  select c.inicio from citas c
  where c.medico_id = p_medico and c.estado = 'agendada' and c.inicio >= p_desde and c.inicio < p_hasta
    and (public.es_paciente_de(p_medico) or p_medico = auth.uid());
$$;

-- El paciente reserva un horario libre dentro de la disponibilidad de su médico.
create or replace function public.agendar_cita(p_medico uuid, p_inicio timestamptz, p_motivo text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  d disponibilidad;
  local timestamp := p_inicio at time zone 'America/Mexico_City';
  nueva uuid;
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  if not public.es_paciente_de(p_medico) then raise exception 'sin_vinculo'; end if;
  if p_inicio < now() + interval '30 minutes' then raise exception 'muy_pronto'; end if;
  if p_inicio > now() + interval '60 days' then raise exception 'muy_lejos'; end if;
  select * into d from disponibilidad
  where medico_id = p_medico and dia_semana = extract(dow from local)::int
    and local::time >= hora_inicio and local::time + make_interval(mins => duracion_min) <= hora_fin
    and extract(epoch from (local::time - hora_inicio))::int % (duracion_min * 60) = 0
  limit 1;
  if not found then raise exception 'fuera_de_horario'; end if;
  if exists (select 1 from citas where paciente_id = auth.uid() and medico_id = p_medico and estado = 'agendada' and inicio > now()) then
    raise exception 'ya_tiene_cita';
  end if;
  insert into citas (medico_id, paciente_id, inicio, fin, motivo)
  values (p_medico, auth.uid(), p_inicio, p_inicio + make_interval(mins => d.duracion_min), left(coalesce(p_motivo, ''), 300))
  returning id into nueva;
  return nueva;
exception when unique_violation then
  raise exception 'ocupado';
end;
$$;

-- Cualquiera de las dos partes cancela una cita vigente.
create or replace function public.cancelar_cita(p_cita uuid)
returns void language sql security definer set search_path = public as $$
  update citas set estado = 'cancelada', cancelada_por = auth.uid()
  where id = p_cita and estado = 'agendada' and (paciente_id = auth.uid() or medico_id = auth.uid());
$$;

-- Marca como leídos los mensajes que recibió quien llama en una conversación.
create or replace function public.marcar_leidos(p_medico uuid, p_paciente uuid)
returns void language sql security definer set search_path = public as $$
  update mensajes set leido = now()
  where medico_id = p_medico and paciente_id = p_paciente and leido is null and autor_id <> auth.uid()
    and (auth.uid() = p_paciente or (auth.uid() = p_medico and public.es_medico_de(p_paciente)));
$$;

revoke all on function public.horarios_ocupados(uuid, timestamptz, timestamptz), public.agendar_cita(uuid, timestamptz, text), public.cancelar_cita(uuid), public.marcar_leidos(uuid, uuid) from public, anon;
grant execute on function public.horarios_ocupados(uuid, timestamptz, timestamptz), public.agendar_cita(uuid, timestamptz, text), public.cancelar_cita(uuid), public.marcar_leidos(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------- Seguridad por fila

alter table public.disponibilidad enable row level security;
alter table public.citas enable row level security;
alter table public.mensajes enable row level security;

create policy "médico gestiona su disponibilidad" on public.disponibilidad
  for all to authenticated using (medico_id = auth.uid()) with check (medico_id = auth.uid());
create policy "paciente vinculado ve la disponibilidad" on public.disponibilidad
  for select to authenticated using (public.es_paciente_de(medico_id));

create policy "partes ven sus citas" on public.citas
  for select to authenticated using (paciente_id = auth.uid() or medico_id = auth.uid());
create policy "médico marca citas como completadas" on public.citas
  for update to authenticated using (medico_id = auth.uid()) with check (medico_id = auth.uid());

create policy "partes leen su conversación" on public.mensajes
  for select to authenticated using (
    (paciente_id = auth.uid()) or (medico_id = auth.uid() and public.es_medico_de(paciente_id))
  );
create policy "partes vinculadas escriben" on public.mensajes
  for insert to authenticated with check (
    autor_id = auth.uid() and (
      (paciente_id = auth.uid() and public.es_paciente_de(medico_id))
      or (medico_id = auth.uid() and public.es_medico_de(paciente_id))
    )
  );

-- Mensajes en tiempo real (Supabase Realtime respeta las reglas de arriba).
alter publication supabase_realtime add table public.mensajes;
