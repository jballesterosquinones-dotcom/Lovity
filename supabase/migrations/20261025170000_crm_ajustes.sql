-- Ajustes del CRM: el equipo no es prospecto, los médicos de la red se marcan como médicos y el interés de las
-- solicitudes se guarda con nombre legible.

-- Quien entra al equipo deja de aparecer como contacto (si solo venía de su cuenta y no tiene historial).
create or replace function public.crm_quitar_equipo()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from crm_contactos c
  where c.user_id = new.user_id and c.origen = 'app' and c.lead_id is null
    and not exists (select 1 from crm_actividades a where a.contacto_id = c.id);
  return new;
end;
$$;
drop trigger if exists crm_equipo_nuevo on public.equipo;
create trigger crm_equipo_nuevo after insert on public.equipo for each row execute function public.crm_quitar_equipo();

delete from public.crm_contactos c
using public.equipo e
where c.user_id = e.user_id and c.origen = 'app' and c.lead_id is null
  and not exists (select 1 from public.crm_actividades a where a.contacto_id = c.id);

-- Médico dado de alta en la red → su contacto pasa a tipo médico y etapa ganado.
create or replace function public.crm_medico_alta()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update crm_contactos set tipo = 'medico', etapa = 'ganado', actualizado = now()
  where user_id = new.user_id or lower(correo) = (select lower(email) from auth.users where id = new.user_id);
  return new;
end;
$$;
drop trigger if exists crm_medico_nuevo on public.medicos;
create trigger crm_medico_nuevo after insert on public.medicos for each row execute function public.crm_medico_alta();

-- Interés legible para las solicitudes de pacientes.
create or replace function public.crm_interes(p_tratamiento text)
returns text language sql immutable as $$
  select case p_tratamiento
    when 'peso' then 'Control de peso y diabetes'
    when 'diabetes' then 'Control de peso y diabetes'
    when 'longevidad' then 'Longevidad celular'
    when 'prevencion' then 'Prevención y vitalidad'
    else coalesce(p_tratamiento, '') end;
$$;

create or replace function public.crm_desde_solicitud()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into crm_contactos (tipo, nombre, correo, telefono, ciudad, origen, interes, lead_id, notas)
  values (
    case when new.profile = 'medico' then 'medico' else 'paciente' end,
    new.name, lower(new.email), new.phone, new.city, 'landing',
    case when new.profile = 'medico' then 'Red de médicos' else public.crm_interes(new.treatment) end,
    new.id,
    case when new.profile = 'medico' then 'Solicitud para unirse a la red de médicos. Especialidad: ' || coalesce(new.specialty, '—') else 'Solicitó su evaluación gratuita.' end
  )
  on conflict (lower(correo)) where correo is not null and correo <> ''
  do update set lead_id = excluded.lead_id, telefono = coalesce(crm_contactos.telefono, excluded.telefono),
    interes = case when crm_contactos.interes = '' then excluded.interes else crm_contactos.interes end, actualizado = now();
  return new;
end;
$$;

update public.crm_contactos set interes = public.crm_interes(interes) where interes in ('peso', 'diabetes', 'longevidad', 'prevencion');
