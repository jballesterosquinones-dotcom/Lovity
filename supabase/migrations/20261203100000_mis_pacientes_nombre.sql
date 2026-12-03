-- La lista de pacientes del especialista incluye el nombre con el que se registró la cuenta (para pacientes dados de
-- alta por el especialista que aún no completan su perfil).
drop function if exists public.mis_pacientes();
create function public.mis_pacientes()
returns table (paciente_id uuid, correo text, desde timestamptz, nombre text)
language sql stable security definer set search_path = public as $$
  select a.paciente_id, u.email::text, a.creado, nullif(u.raw_user_meta_data ->> 'full_name', '')
  from asignaciones a join auth.users u on u.id = a.paciente_id
  where a.medico_id = auth.uid() and a.estado = 'activa'
  order by a.creado desc;
$$;
revoke all on function public.mis_pacientes() from public, anon;
grant execute on function public.mis_pacientes() to authenticated;
