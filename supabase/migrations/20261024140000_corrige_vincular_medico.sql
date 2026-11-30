-- Las columnas de salida de vincular_medico (medico_id…) chocaban con las de asignaciones en ON CONFLICT:
-- se usa el nombre de la restricción para que no haya ambigüedad.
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
  insert into asignaciones as a (medico_id, paciente_id, estado)
  values (m.user_id, auth.uid(), 'activa')
  on conflict on constraint asignaciones_pkey do update set estado = 'activa', terminado = null;
  return query select m.user_id, m.nombre, m.especialidad;
end;
$$;
