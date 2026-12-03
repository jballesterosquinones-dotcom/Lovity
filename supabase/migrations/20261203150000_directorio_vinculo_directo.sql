-- El paciente elige a su especialista dentro de Lovity (sin código): directorio de especialistas activos y vínculo directo.
-- El vínculo es la autorización del paciente para que el especialista vea su expediente; puede retirarla cuando quiera.

alter table public.asignaciones add column if not exists avisado timestamptz;

create or replace function public.directorio_especialistas()
returns table (user_id uuid, nombre text, especialidad text, area text, con_horario boolean, vinculado boolean)
language sql stable security definer set search_path = public as $$
  select m.user_id, m.nombre, m.especialidad, m.area,
         exists (select 1 from disponibilidad d where d.medico_id = m.user_id),
         exists (select 1 from asignaciones a where a.medico_id = m.user_id and a.paciente_id = auth.uid() and a.estado = 'activa')
  from medicos m
  where m.activo and m.user_id <> auth.uid()
  order by m.nombre;
$$;

create or replace function public.vincular_especialista(p_medico uuid)
returns table (medico_id uuid, nombre text, especialidad text)
language plpgsql security definer set search_path = public as $$
declare m medicos;
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  select * into m from medicos where user_id = p_medico and activo;
  if not found then raise exception 'codigo_invalido'; end if;
  if m.user_id = auth.uid() then raise exception 'mismo_usuario'; end if;
  insert into asignaciones as a (medico_id, paciente_id, estado)
  values (m.user_id, auth.uid(), 'activa')
  on conflict on constraint asignaciones_pkey do update set estado = 'activa', terminado = null, avisado = null
  where a.estado <> 'activa';
  return query select m.user_id, m.nombre, m.especialidad;
end;
$$;

revoke all on function public.directorio_especialistas(), public.vincular_especialista(uuid) from public, anon;
grant execute on function public.directorio_especialistas(), public.vincular_especialista(uuid) to authenticated;
