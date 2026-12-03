-- Corrige agendar_cita_medico: la variable "fin" chocaba con la columna citas.fin.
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
  -- Sin empalmes con otra cita vigente del especialista.
  if exists (select 1 from citas c where c.medico_id = auth.uid() and c.estado = 'agendada' and c.inicio < v_fin and c.fin > p_inicio) then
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
