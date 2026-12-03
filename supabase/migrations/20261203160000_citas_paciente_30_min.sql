-- Las citas que solicita el paciente siempre duran 30 minutos: se ofrecen cada 30 minutos dentro del horario de
-- atención del especialista (sin importar la duración que tuviera configurada).

update public.disponibilidad set duracion_min = 30 where duracion_min <> 30;
alter table public.disponibilidad alter column duracion_min set default 30;

create or replace function public.solicitar_cita(p_medico uuid, p_inicio timestamptz, p_modalidad text, p_motivo text, p_telefono text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  local timestamp := p_inicio at time zone 'America/Mexico_City';
  v_fin timestamptz := p_inicio + interval '30 minutes';
  tel text := nullif(regexp_replace(coalesce(p_telefono, ''), '\D', '', 'g'), '');
  nueva uuid;
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  if not public.es_paciente_de(p_medico) then raise exception 'sin_vinculo'; end if;
  if p_modalidad not in ('telemedicina', 'presencial') then raise exception 'modalidad'; end if;
  if tel is not null and tel !~ '^[0-9]{10,13}$' then raise exception 'telefono'; end if;
  if p_inicio < now() + interval '2 hours' then raise exception 'muy_pronto'; end if;
  if p_inicio > now() + interval '60 days' then raise exception 'muy_lejos'; end if;
  if not exists (
    select 1 from disponibilidad
    where medico_id = p_medico and dia_semana = extract(dow from local)::int
      and local::time >= hora_inicio and local::time + interval '30 minutes' <= hora_fin
      and extract(epoch from (local::time - hora_inicio))::int % 1800 = 0
  ) then raise exception 'fuera_de_horario'; end if;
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
