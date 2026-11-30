-- Panel de administración: revisar solicitudes de la landing (pacientes y médicos), aprobar médicos de la red y
-- ver su actividad. Solo para cuentas en la tabla administradores.

alter table public.leads drop constraint if exists leads_status_check;
alter table public.leads add constraint leads_status_check check (status in ('nuevo', 'contactado', 'aprobado', 'descartado'));
alter table public.leads add column if not exists nota_admin text not null default '' check (char_length(nota_admin) <= 1000);

create policy "administrador lee solicitudes" on public.leads
  for select to authenticated using (public.es_administrador());
create policy "administrador actualiza solicitudes" on public.leads
  for update to authenticated using (public.es_administrador()) with check (public.es_administrador());

create policy "administrador lee solicitudes de especialistas" on public.solicitudes_especialistas
  for select to authenticated using (public.es_administrador());

create policy "administrador ve vínculos" on public.asignaciones
  for select to authenticated using (public.es_administrador());

-- Médicos con su correo y actividad (pacientes activos y citas próximas), para el panel.
create or replace function public.resumen_medicos()
returns table (user_id uuid, nombre text, especialidad text, cedula text, codigo text, activo boolean, creado timestamptz, correo text, pacientes bigint, citas_proximas bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.es_administrador() then raise exception 'sin_permiso'; end if;
  return query
    select m.user_id, m.nombre, m.especialidad, m.cedula, m.codigo, m.activo, m.creado, u.email::text,
      (select count(*) from asignaciones a where a.medico_id = m.user_id and a.estado = 'activa'),
      (select count(*) from citas c where c.medico_id = m.user_id and c.estado = 'agendada' and c.inicio > now())
    from medicos m join auth.users u on u.id = m.user_id
    order by m.creado desc;
end;
$$;

revoke all on function public.resumen_medicos() from public, anon;
grant execute on function public.resumen_medicos() to authenticated;
