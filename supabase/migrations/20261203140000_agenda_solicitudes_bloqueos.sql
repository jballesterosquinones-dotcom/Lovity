-- Agenda con disponibilidad real y confirmación del especialista:
--   · El especialista bloquea horarios (vacaciones, comida, juntas) aunque no tenga citas.
--   · El paciente ve solo los espacios libres (sin citas, sin solicitudes pendientes y sin bloqueos) y SOLICITA la cita.
--   · El especialista la acepta o la rechaza; ambos reciben aviso por WhatsApp (lo envía el servidor).

-- ---------------------------------------------------------------- Citas: nuevos estados y datos de contacto

alter table public.citas drop constraint if exists citas_estado_check;
alter table public.citas add constraint citas_estado_check check (estado in ('solicitada', 'agendada', 'rechazada', 'cancelada', 'completada'));
-- WhatsApp del paciente para avisarle (lo escribe al solicitar).
alter table public.citas add column if not exists telefono_paciente text check (telefono_paciente ~ '^[0-9]{10,13}$');
alter table public.citas add column if not exists respondida timestamptz;
alter table public.citas add column if not exists nota_respuesta text not null default '' check (char_length(nota_respuesta) <= 300);

-- Una solicitud pendiente también aparta el horario.
drop index if exists public.citas_sin_empalme;
create unique index if not exists citas_sin_empalme on public.citas (medico_id, inicio) where estado in ('solicitada', 'agendada');

-- ---------------------------------------------------------------- WhatsApp del especialista

alter table public.medicos add column if not exists telefono_whatsapp text check (telefono_whatsapp ~ '^[0-9]{10,13}$');

create or replace function public.guardar_whatsapp_medico(p_telefono text)
returns void language plpgsql security definer set search_path = public as $$
declare limpio text := nullif(regexp_replace(coalesce(p_telefono, ''), '\D', '', 'g'), '');
begin
  if not exists (select 1 from medicos where user_id = auth.uid()) then raise exception 'no_es_medico'; end if;
  if limpio is not null and limpio !~ '^[0-9]{10,13}$' then raise exception 'telefono'; end if;
  update medicos set telefono_whatsapp = limpio where user_id = auth.uid();
end;
$$;

-- ---------------------------------------------------------------- Bloqueos

create table if not exists public.bloqueos_agenda (
  id uuid primary key default gen_random_uuid(),
  medico_id uuid not null references public.medicos (user_id) on delete cascade,
  inicio timestamptz not null,
  fin timestamptz not null,
  motivo text not null default '' check (char_length(motivo) <= 120),
  creado timestamptz not null default now(),
  constraint bloqueo_valido check (fin > inicio and fin - inicio <= interval '62 days')
);
create index if not exists bloqueos_agenda_medico on public.bloqueos_agenda (medico_id, inicio);

alter table public.bloqueos_agenda enable row level security;
create policy "especialista gestiona sus bloqueos" on public.bloqueos_agenda
  for all to authenticated using (medico_id = auth.uid()) with check (medico_id = auth.uid());

-- ---------------------------------------------------------------- Horarios ocupados (sin decir de quién ni por qué)

drop function if exists public.horarios_ocupados(uuid, timestamptz, timestamptz);
create function public.horarios_ocupados(p_medico uuid, p_desde timestamptz, p_hasta timestamptz)
returns table (inicio timestamptz, fin timestamptz)
language sql stable security definer set search_path = public as $$
  select c.inicio, c.fin from citas c
  where c.medico_id = p_medico and c.estado in ('solicitada', 'agendada') and c.inicio < p_hasta and c.fin > p_desde
    and (public.es_paciente_de(p_medico) or p_medico = auth.uid())
  union all
  select b.inicio, b.fin from bloqueos_agenda b
  where b.medico_id = p_medico and b.inicio < p_hasta and b.fin > p_desde
    and (public.es_paciente_de(p_medico) or p_medico = auth.uid());
$$;

-- ---------------------------------------------------------------- El paciente solicita

-- La reserva directa queda sustituida por la solicitud (el especialista confirma).
drop function if exists public.agendar_cita(uuid, timestamptz, text);

create or replace function public.solicitar_cita(p_medico uuid, p_inicio timestamptz, p_modalidad text, p_motivo text, p_telefono text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  d disponibilidad;
  local timestamp := p_inicio at time zone 'America/Mexico_City';
  v_fin timestamptz;
  tel text := nullif(regexp_replace(coalesce(p_telefono, ''), '\D', '', 'g'), '');
  nueva uuid;
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  if not public.es_paciente_de(p_medico) then raise exception 'sin_vinculo'; end if;
  if p_modalidad not in ('telemedicina', 'presencial') then raise exception 'modalidad'; end if;
  if tel is not null and tel !~ '^[0-9]{10,13}$' then raise exception 'telefono'; end if;
  if p_inicio < now() + interval '2 hours' then raise exception 'muy_pronto'; end if;
  if p_inicio > now() + interval '60 days' then raise exception 'muy_lejos'; end if;
  select * into d from disponibilidad
  where medico_id = p_medico and dia_semana = extract(dow from local)::int
    and local::time >= hora_inicio and local::time + make_interval(mins => duracion_min) <= hora_fin
    and extract(epoch from (local::time - hora_inicio))::int % (duracion_min * 60) = 0
  limit 1;
  if not found then raise exception 'fuera_de_horario'; end if;
  v_fin := p_inicio + make_interval(mins => d.duracion_min);
  if exists (select 1 from citas where paciente_id = auth.uid() and medico_id = p_medico and estado in ('solicitada', 'agendada') and inicio > now()) then
    raise exception 'ya_tiene_cita';
  end if;
  if exists (select 1 from citas c where c.medico_id = p_medico and c.estado in ('solicitada', 'agendada') and c.inicio < v_fin and c.fin > p_inicio)
     or exists (select 1 from bloqueos_agenda b where b.medico_id = p_medico and b.inicio < v_fin and b.fin > p_inicio) then
    raise exception 'ocupado';
  end if;
  insert into citas (medico_id, paciente_id, inicio, fin, motivo, modalidad, estado, telefono_paciente, creada_por)
  values (p_medico, auth.uid(), p_inicio, v_fin, left(coalesce(p_motivo, ''), 300), p_modalidad, 'solicitada', tel, auth.uid())
  returning id into nueva;
  return nueva;
exception when unique_violation then
  raise exception 'ocupado';
end;
$$;

-- ---------------------------------------------------------------- El especialista responde

create or replace function public.responder_cita(p_cita uuid, p_aceptar boolean, p_nota text)
returns void language plpgsql security definer set search_path = public as $$
begin
  update citas set estado = case when p_aceptar then 'agendada' else 'rechazada' end,
                   respondida = now(), nota_respuesta = left(coalesce(p_nota, ''), 300)
  where id = p_cita and medico_id = auth.uid() and estado = 'solicitada';
  if not found then raise exception 'no_pendiente'; end if;
end;
$$;

-- Cualquiera de las dos partes cancela una cita vigente o una solicitud pendiente.
create or replace function public.cancelar_cita(p_cita uuid)
returns void language sql security definer set search_path = public as $$
  update citas set estado = 'cancelada', cancelada_por = auth.uid()
  where id = p_cita and estado in ('solicitada', 'agendada') and (paciente_id = auth.uid() or medico_id = auth.uid());
$$;

-- El especialista agenda directo: tampoco puede empalmar con una solicitud pendiente.
create or replace function public.agendar_cita_medico(p_paciente uuid, p_inicio timestamptz, p_duracion int, p_modalidad text, p_motivo text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  nueva uuid;
  v_fin timestamptz := p_inicio + make_interval(mins => p_duracion);
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  if not exists (select 1 from medicos where user_id = auth.uid() and activo) then raise exception 'no_es_medico'; end if;
  if not exists (select 1 from asignaciones where medico_id = auth.uid() and paciente_id = p_paciente and estado = 'activa') then raise exception 'sin_vinculo'; end if;
  if p_modalidad not in ('telemedicina', 'presencial') then raise exception 'modalidad'; end if;
  if p_duracion not in (15, 20, 30, 45, 60, 90) then raise exception 'duracion'; end if;
  if p_inicio < now() - interval '5 minutes' then raise exception 'en_el_pasado'; end if;
  if p_inicio > now() + interval '365 days' then raise exception 'muy_lejos'; end if;
  if exists (select 1 from citas c where c.medico_id = auth.uid() and c.estado in ('solicitada', 'agendada') and c.inicio < v_fin and c.fin > p_inicio) then
    raise exception 'empalme';
  end if;
  insert into citas (medico_id, paciente_id, inicio, fin, motivo, modalidad, creada_por)
  values (auth.uid(), p_paciente, p_inicio, v_fin, left(coalesce(p_motivo, ''), 300), p_modalidad, auth.uid())
  returning id into nueva;
  return nueva;
exception when unique_violation then
  raise exception 'empalme';
end;
$$;

revoke all on function public.horarios_ocupados(uuid, timestamptz, timestamptz), public.solicitar_cita(uuid, timestamptz, text, text, text),
  public.responder_cita(uuid, boolean, text), public.guardar_whatsapp_medico(text) from public, anon;
grant execute on function public.horarios_ocupados(uuid, timestamptz, timestamptz), public.solicitar_cita(uuid, timestamptz, text, text, text),
  public.responder_cita(uuid, boolean, text), public.guardar_whatsapp_medico(text) to authenticated;

-- ---------------------------------------------------------------- Bitácora de avisos

-- Solo el servidor escribe aquí (sin políticas para clientes). Un aviso por cita y evento: evita duplicados.
create table if not exists public.avisos_cita (
  id uuid primary key default gen_random_uuid(),
  cita_id uuid not null references public.citas (id) on delete cascade,
  evento text not null check (evento in ('solicitada', 'confirmada', 'rechazada', 'cancelada')),
  canal text not null default 'whatsapp',
  destino text,
  estado text not null check (estado in ('enviado', 'no_configurado', 'sin_telefono', 'error')),
  detalle text not null default '',
  creado timestamptz not null default now(),
  unique (cita_id, evento)
);
alter table public.avisos_cita enable row level security;
