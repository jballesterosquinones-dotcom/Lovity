-- Sistema de gestión, fase A: equipo con roles y medición del uso de la landing y del software.

-- ---------------------------------------------------------------- Equipo y roles
-- direccion: todo · ventas: CRM y solicitudes · almacen: productos, inventario y envíos · contabilidad: ventas y finanzas.
create table if not exists public.equipo (
  user_id uuid primary key references auth.users (id) on delete cascade,
  nombre text not null check (char_length(nombre) between 2 and 120),
  rol text not null check (rol in ('direccion', 'ventas', 'almacen', 'contabilidad')),
  activo boolean not null default true,
  creado timestamptz not null default now()
);

-- Quien ya era administrador pasa a ser Dirección.
insert into public.equipo (user_id, nombre, rol)
select a.user_id, coalesce(u.raw_user_meta_data ->> 'full_name', split_part(u.email, '@', 1)), 'direccion'
from public.administradores a join auth.users u on u.id = a.user_id
on conflict (user_id) do nothing;

create or replace function public.rol_equipo()
returns text language sql stable security definer set search_path = public as $$
  select rol from equipo where user_id = auth.uid() and activo;
$$;

-- ¿Quien llama tiene alguno de estos roles? Dirección siempre puede.
create or replace function public.tiene_rol(p_roles text[])
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from equipo where user_id = auth.uid() and activo and (rol = 'direccion' or rol = any (p_roles)));
$$;

-- "Administrador" ahora significa Dirección (se conserva la tabla anterior por compatibilidad).
create or replace function public.es_administrador()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from equipo where user_id = auth.uid() and activo and rol = 'direccion')
      or exists (select 1 from administradores where user_id = auth.uid());
$$;

alter table public.equipo enable row level security;
create policy "integrante se reconoce" on public.equipo for select to authenticated using (user_id = auth.uid() or public.es_administrador());
create policy "dirección gestiona el equipo" on public.equipo for all to authenticated using (public.es_administrador()) with check (public.es_administrador());

-- Permisos por módulo según el rol.
drop policy if exists "administrador lee solicitudes" on public.leads;
drop policy if exists "administrador actualiza solicitudes" on public.leads;
create policy "ventas lee solicitudes" on public.leads for select to authenticated using (public.tiene_rol(array['ventas']));
create policy "ventas actualiza solicitudes" on public.leads for update to authenticated using (public.tiene_rol(array['ventas'])) with check (public.tiene_rol(array['ventas']));

drop policy if exists "administrador gestiona productos" on public.productos;
drop policy if exists "catálogo visible para usuarios" on public.productos;
create policy "catálogo visible para usuarios" on public.productos for select to authenticated using (activo or public.tiene_rol(array['almacen', 'ventas', 'contabilidad']));
create policy "almacén gestiona productos" on public.productos for all to authenticated using (public.tiene_rol(array['almacen'])) with check (public.tiene_rol(array['almacen']));

drop policy if exists "paciente ve sus pedidos" on public.pedidos;
drop policy if exists "administrador actualiza pedidos" on public.pedidos;
create policy "paciente ve sus pedidos" on public.pedidos for select to authenticated using (paciente_id = auth.uid() or public.tiene_rol(array['ventas', 'almacen', 'contabilidad']));
create policy "almacén y ventas actualizan pedidos" on public.pedidos for update to authenticated using (public.tiene_rol(array['almacen', 'ventas'])) with check (public.tiene_rol(array['almacen', 'ventas']));

drop policy if exists "partes ven los artículos" on public.pedido_items;
create policy "partes ven los artículos" on public.pedido_items for select to authenticated using (
  public.tiene_rol(array['ventas', 'almacen', 'contabilidad']) or exists (select 1 from pedidos p where p.id = pedido_id and p.paciente_id = auth.uid())
);

drop policy if exists "administrador gestiona la configuración" on public.tienda_config;
create policy "almacén gestiona la configuración" on public.tienda_config for all to authenticated using (public.tiene_rol(array['almacen'])) with check (public.tiene_rol(array['almacen']));

drop policy if exists "administrador sube fotos" on storage.objects;
drop policy if exists "administrador cambia fotos" on storage.objects;
drop policy if exists "administrador borra fotos" on storage.objects;
create policy "almacén sube fotos" on storage.objects for insert to authenticated with check (bucket_id = 'productos' and public.tiene_rol(array['almacen']));
create policy "almacén cambia fotos" on storage.objects for update to authenticated using (bucket_id = 'productos' and public.tiene_rol(array['almacen']));
create policy "almacén borra fotos" on storage.objects for delete to authenticated using (bucket_id = 'productos' and public.tiene_rol(array['almacen']));

-- ---------------------------------------------------------------- Uso de la landing y del software
-- Un renglón por vista de página y un "latido" cada 30 s mientras la pestaña está visible (para medir tiempo de uso).
-- El visitante es un identificador anónimo del navegador; el usuario, solo si inició sesión.
create table if not exists public.eventos_uso (
  id bigserial primary key,
  creado timestamptz not null default now(),
  visitante text not null check (char_length(visitante) between 8 and 64),
  sesion text not null check (char_length(sesion) between 8 and 64),
  usuario uuid references auth.users (id) on delete set null,
  tipo text not null check (tipo in ('vista', 'latido')),
  area text not null check (area in ('landing', 'app', 'medico', 'admin', 'publico')),
  ruta text not null check (char_length(ruta) <= 200),
  referente text check (char_length(referente) <= 200),
  utm text check (char_length(utm) <= 200),
  dispositivo text check (dispositivo in ('movil', 'tableta', 'escritorio'))
);
create index if not exists eventos_uso_fecha on public.eventos_uso (creado);
create index if not exists eventos_uso_sesion on public.eventos_uso (sesion, creado);

alter table public.eventos_uso enable row level security;
-- Sin políticas: solo el servidor escribe (ruta /api/uso) y las métricas se leen con las funciones de abajo.

-- Indicadores de uso de un periodo (solo Dirección). Las horas se agrupan en hora del centro de México.
create or replace function public.metricas_uso(p_dias int default 30)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  desde timestamptz := now() - make_interval(days => greatest(1, least(p_dias, 365)));
  resultado jsonb;
begin
  if not public.es_administrador() then raise exception 'sin_permiso'; end if;

  with ev as (select * from eventos_uso where creado >= desde),
  sesiones as (
    select sesion, min(visitante) as visitante, min(creado) as inicio,
      -- Duración: del primer al último evento, más el último intervalo de latido.
      extract(epoch from (max(creado) - min(creado)))::int + 30 as segundos,
      count(*) filter (where tipo = 'vista') as vistas
    from ev group by sesion
  ),
  primeras as (select visitante, min(creado) as primera from eventos_uso group by visitante),
  hoy_mx as (select (now() at time zone 'America/Mexico_City')::date as d)
  select jsonb_build_object(
    'visitantes', (select count(distinct visitante) from ev),
    'usuarios', (select count(distinct usuario) from ev where usuario is not null),
    'nuevos', (select count(*) from primeras where primera >= desde),
    'sesiones', (select count(*) from sesiones),
    'vistas', (select count(*) from ev where tipo = 'vista'),
    'segundos_promedio', (select coalesce(round(avg(segundos)), 0) from sesiones),
    'vistas_por_sesion', (select coalesce(round(avg(vistas)::numeric, 1), 0) from sesiones),
    'dau', (select count(distinct visitante) from eventos_uso, hoy_mx where (creado at time zone 'America/Mexico_City')::date = hoy_mx.d),
    'wau', (select count(distinct visitante) from eventos_uso where creado >= now() - interval '7 days'),
    'mau', (select count(distinct visitante) from eventos_uso where creado >= now() - interval '30 days'),
    'dau_usuarios', (select count(distinct usuario) from eventos_uso, hoy_mx where usuario is not null and (creado at time zone 'America/Mexico_City')::date = hoy_mx.d),
    'mau_usuarios', (select count(distinct usuario) from eventos_uso where usuario is not null and creado >= now() - interval '30 days'),
    'serie', (
      select coalesce(jsonb_agg(jsonb_build_object('fecha', d::date, 'visitantes', coalesce(v.visitantes, 0), 'usuarios', coalesce(v.usuarios, 0)) order by d), '[]'::jsonb)
      from generate_series((desde at time zone 'America/Mexico_City')::date, (now() at time zone 'America/Mexico_City')::date, interval '1 day') d
      left join (
        select (creado at time zone 'America/Mexico_City')::date as fecha, count(distinct visitante) as visitantes, count(distinct usuario) as usuarios
        from ev group by 1
      ) v on v.fecha = d::date
    ),
    'por_area', (select coalesce(jsonb_agg(jsonb_build_object('area', area, 'visitantes', n, 'vistas', vistas) order by n desc), '[]'::jsonb)
      from (select area, count(distinct visitante) as n, count(*) filter (where tipo = 'vista') as vistas from ev group by area) a),
    'rutas', (select coalesce(jsonb_agg(jsonb_build_object('ruta', ruta, 'vistas', n) order by n desc), '[]'::jsonb)
      from (select ruta, count(*) as n from ev where tipo = 'vista' group by ruta order by n desc limit 10) r),
    'dispositivos', (select coalesce(jsonb_agg(jsonb_build_object('dispositivo', dispositivo, 'visitantes', n) order by n desc), '[]'::jsonb)
      from (select coalesce(dispositivo, 'escritorio') as dispositivo, count(distinct visitante) as n from ev group by 1) x),
    'referentes', (select coalesce(jsonb_agg(jsonb_build_object('referente', referente, 'visitantes', n) order by n desc), '[]'::jsonb)
      from (select coalesce(nullif(referente, ''), 'Directo') as referente, count(distinct visitante) as n from ev group by 1 order by n desc limit 6) x)
  ) into resultado;
  return resultado;
end;
$$;

-- Indicadores de negocio: embudo de conversión, valor de vida del cliente (LTV) y retención (solo Dirección).
create or replace function public.metricas_negocio(p_dias int default 30)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  desde timestamptz := now() - make_interval(days => greatest(1, least(p_dias, 365)));
  resultado jsonb;
begin
  if not public.es_administrador() then raise exception 'sin_permiso'; end if;
  with pagados as (select * from pedidos where estado not in ('pendiente_pago', 'cancelado')),
  clientes as (select paciente_id, sum(total) as total, count(*) as pedidos, min(pagado_en) as primera from pagados group by paciente_id)
  select jsonb_build_object(
    'embudo', jsonb_build_array(
      jsonb_build_object('paso', 'Visitantes de la landing', 'n', (select count(distinct visitante) from eventos_uso where area = 'landing' and creado >= desde)),
      jsonb_build_object('paso', 'Cuentas creadas', 'n', (select count(*) from auth.users where created_at >= desde)),
      jsonb_build_object('paso', 'Perfil de salud completo', 'n', (select count(*) from expedientes e join auth.users u on u.id = e.user_id where e.perfil is not null and u.created_at >= desde)),
      jsonb_build_object('paso', 'Vinculados con un médico', 'n', (select count(distinct paciente_id) from asignaciones where estado = 'activa' and creado >= desde)),
      jsonb_build_object('paso', 'Compraron en la tienda', 'n', (select count(distinct paciente_id) from pagados where creado >= desde))
    ),
    'ingresos_periodo', (select coalesce(sum(total), 0) from pagados where pagado_en >= desde),
    'pedidos_periodo', (select count(*) from pagados where pagado_en >= desde),
    'ticket_promedio', (select coalesce(round(avg(total), 2), 0) from pagados where pagado_en >= desde),
    'clientes', (select count(*) from clientes),
    'ltv', (select coalesce(round(avg(total), 2), 0) from clientes),
    'pedidos_por_cliente', (select coalesce(round(avg(pedidos)::numeric, 2), 0) from clientes),
    'recompra', (select coalesce(round(100.0 * count(*) filter (where pedidos > 1) / nullif(count(*), 0), 1), 0) from clientes),
    'pacientes', (select count(*) from expedientes where perfil is not null),
    'medicos_activos', (select count(*) from medicos where activo),
    'citas_periodo', (select count(*) from citas where creado >= desde and estado <> 'cancelada')
  ) into resultado;
  return resultado;
end;
$$;

revoke all on function public.metricas_uso(int), public.metricas_negocio(int) from public, anon;
grant execute on function public.metricas_uso(int), public.metricas_negocio(int) to authenticated;
