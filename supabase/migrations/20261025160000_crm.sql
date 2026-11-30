-- Sistema de gestión, fase B: CRM comercial. Contactos con embudo por etapas, actividades y tareas.
-- Las solicitudes de la landing y las cuentas nuevas de la app se convierten solas en contactos.

create table if not exists public.crm_contactos (
  id uuid primary key default gen_random_uuid(),
  tipo text not null default 'paciente' check (tipo in ('paciente', 'medico', 'empresa', 'otro')),
  nombre text not null check (char_length(nombre) between 2 and 120),
  correo text check (char_length(correo) <= 120),
  telefono text check (char_length(telefono) <= 30),
  ciudad text check (char_length(ciudad) <= 80),
  empresa text check (char_length(empresa) <= 120),
  origen text not null default 'manual' check (origen in ('landing', 'app', 'referido', 'redes', 'evento', 'manual')),
  etapa text not null default 'nuevo' check (etapa in ('nuevo', 'contactado', 'calificado', 'propuesta', 'ganado', 'perdido')),
  interes text not null default '' check (char_length(interes) <= 80),
  valor_estimado numeric(12, 2) not null default 0 check (valor_estimado >= 0),
  responsable uuid references auth.users (id) on delete set null,
  user_id uuid references auth.users (id) on delete set null,
  lead_id uuid references public.leads (id) on delete set null,
  notas text not null default '' check (char_length(notas) <= 4000),
  motivo_perdida text not null default '' check (char_length(motivo_perdida) <= 300),
  ultimo_contacto timestamptz,
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now()
);
create unique index if not exists crm_contactos_correo on public.crm_contactos (lower(correo)) where correo is not null and correo <> '';
create index if not exists crm_contactos_etapa on public.crm_contactos (etapa, actualizado desc);

create table if not exists public.crm_actividades (
  id uuid primary key default gen_random_uuid(),
  contacto_id uuid not null references public.crm_contactos (id) on delete cascade,
  tipo text not null check (tipo in ('llamada', 'whatsapp', 'correo', 'reunion', 'nota', 'tarea')),
  descripcion text not null check (char_length(descripcion) between 1 and 2000),
  vence timestamptz,
  completada boolean not null default false,
  responsable uuid references auth.users (id) on delete set null,
  autor uuid references auth.users (id) on delete set null default auth.uid(),
  creado timestamptz not null default now()
);
create index if not exists crm_actividades_contacto on public.crm_actividades (contacto_id, creado desc);
create index if not exists crm_actividades_tareas on public.crm_actividades (responsable, completada, vence) where tipo = 'tarea';

-- Registrar una interacción (no una tarea) actualiza el último contacto.
create or replace function public.crm_tocar_contacto()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.tipo <> 'tarea' or new.completada then
    update crm_contactos set ultimo_contacto = now(), actualizado = now() where id = new.contacto_id;
  end if;
  return new;
end;
$$;
drop trigger if exists crm_actividad_toca_contacto on public.crm_actividades;
create trigger crm_actividad_toca_contacto after insert or update of completada on public.crm_actividades
  for each row execute function public.crm_tocar_contacto();

-- ---------------------------------------------------------------- Alimentación automática

-- Solicitud de la landing → contacto (o se liga al contacto existente con ese correo).
create or replace function public.crm_desde_solicitud()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into crm_contactos (tipo, nombre, correo, telefono, ciudad, origen, interes, lead_id, notas)
  values (
    case when new.profile = 'medico' then 'medico' else 'paciente' end,
    new.name, lower(new.email), new.phone, new.city, 'landing',
    coalesce(case when new.profile = 'medico' then new.specialty else new.treatment end, ''),
    new.id,
    case when new.profile = 'medico' then 'Solicitud para unirse a la red de médicos.' else 'Solicitó su evaluación gratuita.' end
  )
  on conflict (lower(correo)) where correo is not null and correo <> ''
  do update set lead_id = excluded.lead_id, telefono = coalesce(crm_contactos.telefono, excluded.telefono), actualizado = now();
  return new;
end;
$$;
drop trigger if exists crm_solicitud_nueva on public.leads;
create trigger crm_solicitud_nueva after insert on public.leads for each row execute function public.crm_desde_solicitud();

-- Cambios de estado en las solicitudes se reflejan en la etapa del contacto.
create or replace function public.crm_estado_solicitud()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status then
    update crm_contactos set
      etapa = case new.status when 'contactado' then 'contactado' when 'aprobado' then 'ganado' when 'descartado' then 'perdido' else etapa end,
      actualizado = now()
    where lead_id = new.id and etapa not in ('ganado', 'perdido');
  end if;
  return new;
end;
$$;
drop trigger if exists crm_solicitud_estado on public.leads;
create trigger crm_solicitud_estado after update of status on public.leads for each row execute function public.crm_estado_solicitud();

-- Cuenta nueva en la app → contacto de tipo paciente (o se liga al contacto existente con ese correo).
create or replace function public.crm_desde_cuenta()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.email is null then return new; end if;
  insert into crm_contactos (tipo, nombre, correo, origen, user_id, notas)
  values ('paciente', coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)), lower(new.email), 'app', new.id, 'Creó su cuenta en la app.')
  on conflict (lower(correo)) where correo is not null and correo <> ''
  do update set user_id = excluded.user_id, actualizado = now();
  return new;
end;
$$;
drop trigger if exists crm_cuenta_nueva on auth.users;
create trigger crm_cuenta_nueva after insert on auth.users for each row execute function public.crm_desde_cuenta();

-- Carga inicial con lo que ya existe.
insert into public.crm_contactos (tipo, nombre, correo, telefono, ciudad, origen, interes, lead_id, notas)
select case when l.profile = 'medico' then 'medico' else 'paciente' end, l.name, lower(l.email), l.phone, l.city, 'landing',
  coalesce(case when l.profile = 'medico' then l.specialty else l.treatment end, ''), l.id, 'Solicitud de la landing.'
from public.leads l
on conflict (lower(correo)) where correo is not null and correo <> '' do nothing;
insert into public.crm_contactos (tipo, nombre, correo, origen, user_id, notas)
select 'paciente', coalesce(u.raw_user_meta_data ->> 'full_name', split_part(u.email, '@', 1)), lower(u.email), 'app', u.id, 'Cuenta existente en la app.'
from auth.users u where u.email is not null
on conflict (lower(correo)) where correo is not null and correo <> '' do update set user_id = excluded.user_id;

-- ---------------------------------------------------------------- Lecturas para la ficha 360°

-- Integrantes de Ventas y Dirección (para asignar responsables).
create or replace function public.crm_vendedores()
returns table (user_id uuid, nombre text, rol text)
language sql stable security definer set search_path = public as $$
  select e.user_id, e.nombre, e.rol from equipo e
  where e.activo and e.rol in ('direccion', 'ventas') and public.tiene_rol(array['ventas'])
  order by e.nombre;
$$;

-- Lo que el contacto ha hecho en la plataforma, si tiene cuenta.
create or replace function public.crm_resumen_contacto(p_contacto uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  c crm_contactos;
begin
  if not public.tiene_rol(array['ventas']) then raise exception 'sin_permiso'; end if;
  select * into c from crm_contactos where id = p_contacto;
  if not found or c.user_id is null then return jsonb_build_object('cuenta', false); end if;
  return jsonb_build_object(
    'cuenta', true,
    'alta', (select created_at from auth.users where id = c.user_id),
    'ultimo_acceso', (select last_sign_in_at from auth.users where id = c.user_id),
    'perfil', (select perfil is not null from expedientes where user_id = c.user_id),
    'medicos', (select coalesce(jsonb_agg(m.nombre), '[]'::jsonb) from asignaciones a join medicos m on m.user_id = a.medico_id where a.paciente_id = c.user_id and a.estado = 'activa'),
    'pedidos', (select count(*) from pedidos where paciente_id = c.user_id and estado not in ('pendiente_pago', 'cancelado')),
    'compras', (select coalesce(sum(total), 0) from pedidos where paciente_id = c.user_id and estado not in ('pendiente_pago', 'cancelado')),
    'citas', (select count(*) from citas where paciente_id = c.user_id and estado <> 'cancelada'),
    'dias_activo_30', (select count(distinct (creado at time zone 'America/Mexico_City')::date) from eventos_uso where usuario = c.user_id and creado >= now() - interval '30 days')
  );
end;
$$;
revoke all on function public.crm_vendedores(), public.crm_resumen_contacto(uuid) from public, anon;
grant execute on function public.crm_vendedores(), public.crm_resumen_contacto(uuid) to authenticated;

-- ---------------------------------------------------------------- Seguridad por fila (Ventas y Dirección)

alter table public.crm_contactos enable row level security;
alter table public.crm_actividades enable row level security;
create policy "ventas gestiona contactos" on public.crm_contactos
  for all to authenticated using (public.tiene_rol(array['ventas'])) with check (public.tiene_rol(array['ventas']));
create policy "ventas gestiona actividades" on public.crm_actividades
  for all to authenticated using (public.tiene_rol(array['ventas'])) with check (public.tiene_rol(array['ventas']));
