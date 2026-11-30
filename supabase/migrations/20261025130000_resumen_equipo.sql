-- Integrantes del equipo con su correo y último acceso (solo Dirección).
create or replace function public.resumen_equipo()
returns table (user_id uuid, nombre text, rol text, activo boolean, creado timestamptz, correo text, ultimo_acceso timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.es_administrador() then raise exception 'sin_permiso'; end if;
  return query
    select e.user_id, e.nombre, e.rol, e.activo, e.creado, u.email::text, u.last_sign_in_at
    from equipo e join auth.users u on u.id = e.user_id
    order by e.activo desc, e.rol, e.nombre;
end;
$$;
revoke all on function public.resumen_equipo() from public, anon;
grant execute on function public.resumen_equipo() to authenticated;
