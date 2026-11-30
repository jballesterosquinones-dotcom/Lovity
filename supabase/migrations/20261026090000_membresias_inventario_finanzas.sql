-- Sistema de gestión, fases C y D + membresías:
--   · Membresías: suscripciones de pacientes a los planes de pago (3, 6 o 12 meses) y descuento en la tienda.
--   · Inventario y compras: proveedores, órdenes de compra, lotes con caducidad y movimientos (la fuente del stock).
--   · Finanzas: gastos y lecturas de ingresos, cuentas por pagar y flujo.

-- ================================================================ Membresías

create table if not exists public.planes (
  id text primary key check (id in ('bienestar', 'control', 'integral')),
  nombre text not null,
  precio_mensual numeric(10, 2) not null check (precio_mensual > 0),
  -- Descuento del socio en la tienda (porcentaje) y adicional en péptidos.
  descuento_tienda numeric(5, 2) not null default 0 check (descuento_tienda between 0 and 50),
  descuento_peptidos numeric(5, 2) not null default 0 check (descuento_peptidos between 0 and 50),
  activo boolean not null default true
);
insert into public.planes (id, nombre, precio_mensual, descuento_tienda, descuento_peptidos) values
  ('bienestar', 'Bienestar y belleza', 590, 10, 15),
  ('control', 'Control de peso y diabetes', 3000, 10, 10),
  ('integral', 'Salud integral', 4500, 15, 15)
on conflict (id) do nothing;

create table if not exists public.suscripciones (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null references auth.users (id) on delete cascade,
  plan text not null references public.planes (id),
  meses int not null check (meses in (3, 6, 12)),
  precio_mensual numeric(10, 2) not null,
  total numeric(10, 2) not null,
  inicio date,
  fin date,
  estado text not null default 'pendiente_pago' check (estado in ('pendiente_pago', 'activa', 'vencida', 'cancelada')),
  mp_preferencia text,
  mp_pago_id text,
  pagado_en timestamptz,
  creado timestamptz not null default now()
);
create index if not exists suscripciones_paciente on public.suscripciones (paciente_id, estado);

-- Activa una suscripción pagada: empieza hoy (o al terminar la vigente) y dura los meses contratados.
create or replace function public.activar_suscripcion(p_suscripcion uuid, p_pago text)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  s suscripciones;
  desde date;
begin
  select * into s from suscripciones where id = p_suscripcion and estado = 'pendiente_pago' for update;
  if not found then return false; end if;
  select greatest(current_date, coalesce(max(fin), current_date)) into desde
  from suscripciones where paciente_id = s.paciente_id and estado = 'activa' and fin >= current_date;
  update suscripciones set estado = 'activa', mp_pago_id = p_pago, pagado_en = now(), inicio = desde, fin = desde + make_interval(months => s.meses)
  where id = s.id;
  return true;
end;
$$;
revoke all on function public.activar_suscripcion(uuid, text) from public, anon, authenticated;

-- Plan vigente de quien llama (o null si es Freemium).
create or replace function public.mi_plan()
returns table (plan text, nombre text, fin date, descuento_tienda numeric, descuento_peptidos numeric)
language sql stable security definer set search_path = public as $$
  select s.plan, p.nombre, s.fin, p.descuento_tienda, p.descuento_peptidos
  from suscripciones s join planes p on p.id = s.plan
  where s.paciente_id = auth.uid() and s.estado = 'activa' and s.fin >= current_date
  order by s.fin desc limit 1;
$$;
grant execute on function public.mi_plan() to authenticated;

alter table public.planes enable row level security;
alter table public.suscripciones enable row level security;
create policy "planes visibles" on public.planes for select using (true);
create policy "dirección edita planes" on public.planes for update to authenticated using (public.es_administrador()) with check (public.es_administrador());
create policy "paciente ve sus suscripciones" on public.suscripciones for select to authenticated
  using (paciente_id = auth.uid() or public.tiene_rol(array['ventas', 'contabilidad']));
create policy "equipo actualiza suscripciones" on public.suscripciones for update to authenticated
  using (public.tiene_rol(array['ventas', 'contabilidad'])) with check (public.tiene_rol(array['ventas', 'contabilidad']));

-- El descuento aplicado queda registrado en el pedido.
alter table public.pedidos add column if not exists descuento numeric(10, 2) not null default 0;
alter table public.pedidos add column if not exists plan text;

-- ================================================================ Inventario y compras

alter table public.productos add column if not exists costo numeric(10, 2) not null default 0 check (costo >= 0);
alter table public.productos add column if not exists stock_minimo int not null default 5 check (stock_minimo >= 0);

create table if not exists public.proveedores (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (char_length(nombre) between 2 and 120),
  rfc text check (char_length(rfc) <= 13),
  contacto text check (char_length(contacto) <= 120),
  telefono text check (char_length(telefono) <= 30),
  correo text check (char_length(correo) <= 120),
  dias_credito int not null default 0 check (dias_credito between 0 and 180),
  notas text not null default '' check (char_length(notas) <= 1000),
  activo boolean not null default true,
  creado timestamptz not null default now()
);

create table if not exists public.ordenes_compra (
  id uuid primary key default gen_random_uuid(),
  folio serial unique,
  proveedor_id uuid not null references public.proveedores (id),
  estado text not null default 'borrador' check (estado in ('borrador', 'enviada', 'recibida', 'cancelada')),
  fecha date not null default current_date,
  fecha_esperada date,
  recibida_en timestamptz,
  subtotal numeric(12, 2) not null default 0,
  iva numeric(12, 2) not null default 0,
  total numeric(12, 2) not null default 0,
  pagada boolean not null default false,
  pagada_en date,
  vence date,
  notas text not null default '' check (char_length(notas) <= 1000),
  autor uuid references auth.users (id) on delete set null default auth.uid(),
  creado timestamptz not null default now()
);

create table if not exists public.orden_compra_items (
  orden_id uuid not null references public.ordenes_compra (id) on delete cascade,
  producto_id uuid not null references public.productos (id),
  cantidad int not null check (cantidad between 1 and 100000),
  costo_unitario numeric(10, 2) not null check (costo_unitario >= 0),
  primary key (orden_id, producto_id)
);

create table if not exists public.lotes (
  id uuid primary key default gen_random_uuid(),
  producto_id uuid not null references public.productos (id) on delete cascade,
  lote text not null check (char_length(lote) between 1 and 40),
  caducidad date,
  cantidad_inicial int not null check (cantidad_inicial >= 0),
  cantidad_actual int not null check (cantidad_actual >= 0),
  costo_unitario numeric(10, 2) not null default 0,
  orden_id uuid references public.ordenes_compra (id) on delete set null,
  recibido_en timestamptz not null default now()
);
create index if not exists lotes_producto on public.lotes (producto_id, caducidad nulls last);

-- Movimientos: la cantidad es positiva para entradas y negativa para salidas. El stock del producto y del lote se
-- actualizan solos con cada movimiento.
create table if not exists public.movimientos_inventario (
  id bigserial primary key,
  producto_id uuid not null references public.productos (id) on delete cascade,
  lote_id uuid references public.lotes (id) on delete set null,
  tipo text not null check (tipo in ('entrada', 'venta', 'ajuste', 'merma', 'devolucion')),
  cantidad int not null check (cantidad <> 0),
  motivo text not null default '' check (char_length(motivo) <= 300),
  referencia text,
  autor uuid references auth.users (id) on delete set null default auth.uid(),
  creado timestamptz not null default now()
);
create index if not exists movimientos_producto on public.movimientos_inventario (producto_id, creado desc);

create or replace function public.aplicar_movimiento()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update productos set stock = greatest(0, stock + new.cantidad), actualizado = now() where id = new.producto_id;
  if new.lote_id is not null then
    update lotes set cantidad_actual = greatest(0, cantidad_actual + new.cantidad) where id = new.lote_id;
  end if;
  return new;
end;
$$;
drop trigger if exists movimiento_aplica on public.movimientos_inventario;
create trigger movimiento_aplica after insert on public.movimientos_inventario for each row execute function public.aplicar_movimiento();

-- Salida de inventario por lotes, primero el que caduca antes (FEFO). Lo que no tenga lote sale sin lote.
create or replace function public.salida_fefo(p_producto uuid, p_cantidad int, p_tipo text, p_referencia text, p_motivo text)
returns void language plpgsql security definer set search_path = public as $$
declare
  restante int := p_cantidad;
  l lotes;
  toma int;
begin
  for l in select * from lotes where producto_id = p_producto and cantidad_actual > 0 order by caducidad nulls last, recibido_en loop
    exit when restante <= 0;
    toma := least(restante, l.cantidad_actual);
    insert into movimientos_inventario (producto_id, lote_id, tipo, cantidad, referencia, motivo) values (p_producto, l.id, p_tipo, -toma, p_referencia, p_motivo);
    restante := restante - toma;
  end loop;
  if restante > 0 then
    insert into movimientos_inventario (producto_id, tipo, cantidad, referencia, motivo) values (p_producto, p_tipo, -restante, p_referencia, p_motivo);
  end if;
end;
$$;
revoke all on function public.salida_fefo(uuid, int, text, text, text) from public, anon, authenticated;

-- El pago de un pedido ahora descuenta inventario con movimientos (FEFO) en lugar de restar directo.
create or replace function public.confirmar_pago(p_pedido uuid, p_pago text)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  actualizado int;
  i record;
begin
  update pedidos set estado = 'pagado', mp_pago_id = p_pago, pagado_en = now()
  where id = p_pedido and estado = 'pendiente_pago';
  get diagnostics actualizado = row_count;
  if actualizado = 0 then return false; end if;
  for i in select producto_id, cantidad from pedido_items where pedido_id = p_pedido loop
    perform public.salida_fefo(i.producto_id, i.cantidad, 'venta', p_pedido::text, 'Venta en tienda');
  end loop;
  return true;
end;
$$;
revoke all on function public.confirmar_pago(uuid, text) from public, anon, authenticated;

-- Recibir una orden de compra: crea un lote por partida (con número de lote y caducidad) y su entrada de inventario.
-- p_partidas: [{"producto_id": "...", "lote": "L-123", "caducidad": "2027-06-30"}]
create or replace function public.recibir_orden(p_orden uuid, p_partidas jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare
  o ordenes_compra;
  it record;
  info jsonb;
  nuevo_lote uuid;
begin
  if not public.tiene_rol(array['almacen']) then raise exception 'sin_permiso'; end if;
  select * into o from ordenes_compra where id = p_orden for update;
  if not found or o.estado not in ('borrador', 'enviada') then raise exception 'orden_no_recibible'; end if;
  for it in select * from orden_compra_items where orden_id = p_orden loop
    select x into info from jsonb_array_elements(coalesce(p_partidas, '[]'::jsonb)) x where x ->> 'producto_id' = it.producto_id::text limit 1;
    insert into lotes (producto_id, lote, caducidad, cantidad_inicial, cantidad_actual, costo_unitario, orden_id)
    values (it.producto_id, coalesce(nullif(info ->> 'lote', ''), 'OC-' || o.folio), nullif(info ->> 'caducidad', '')::date, it.cantidad, 0, it.costo_unitario, p_orden)
    returning id into nuevo_lote;
    insert into movimientos_inventario (producto_id, lote_id, tipo, cantidad, referencia, motivo)
    values (it.producto_id, nuevo_lote, 'entrada', it.cantidad, p_orden::text, 'Recepción OC-' || o.folio);
    -- Costo del producto: el de la última compra.
    update productos set costo = it.costo_unitario where id = it.producto_id;
  end loop;
  update ordenes_compra set estado = 'recibida', recibida_en = now(),
    vence = current_date + (select dias_credito from proveedores where id = o.proveedor_id)
  where id = p_orden;
end;
$$;
revoke all on function public.recibir_orden(uuid, jsonb) from public, anon;
grant execute on function public.recibir_orden(uuid, jsonb) to authenticated;

-- Ajuste o merma manual (Almacén).
create or replace function public.ajustar_inventario(p_producto uuid, p_lote uuid, p_cantidad int, p_tipo text, p_motivo text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.tiene_rol(array['almacen']) then raise exception 'sin_permiso'; end if;
  if p_tipo not in ('ajuste', 'merma', 'devolucion') or p_cantidad = 0 then raise exception 'movimiento_invalido'; end if;
  insert into movimientos_inventario (producto_id, lote_id, tipo, cantidad, motivo) values (p_producto, p_lote, p_tipo, p_cantidad, left(coalesce(p_motivo, ''), 300));
end;
$$;
revoke all on function public.ajustar_inventario(uuid, uuid, int, text, text) from public, anon;
grant execute on function public.ajustar_inventario(uuid, uuid, int, text, text) to authenticated;

alter table public.proveedores enable row level security;
alter table public.ordenes_compra enable row level security;
alter table public.orden_compra_items enable row level security;
alter table public.lotes enable row level security;
alter table public.movimientos_inventario enable row level security;

create policy "compras: almacén y contabilidad leen" on public.proveedores for select to authenticated using (public.tiene_rol(array['almacen', 'contabilidad']));
create policy "compras: almacén gestiona proveedores" on public.proveedores for all to authenticated using (public.tiene_rol(array['almacen'])) with check (public.tiene_rol(array['almacen']));
create policy "compras: almacén y contabilidad leen órdenes" on public.ordenes_compra for select to authenticated using (public.tiene_rol(array['almacen', 'contabilidad']));
create policy "compras: almacén crea y edita órdenes" on public.ordenes_compra for insert to authenticated with check (public.tiene_rol(array['almacen']));
create policy "compras: almacén y contabilidad actualizan órdenes" on public.ordenes_compra for update to authenticated using (public.tiene_rol(array['almacen', 'contabilidad'])) with check (public.tiene_rol(array['almacen', 'contabilidad']));
create policy "compras: partidas visibles" on public.orden_compra_items for select to authenticated using (public.tiene_rol(array['almacen', 'contabilidad']));
create policy "compras: almacén gestiona partidas" on public.orden_compra_items for all to authenticated using (public.tiene_rol(array['almacen'])) with check (public.tiene_rol(array['almacen']));
create policy "inventario: lotes visibles" on public.lotes for select to authenticated using (public.tiene_rol(array['almacen', 'contabilidad']));
create policy "inventario: movimientos visibles" on public.movimientos_inventario for select to authenticated using (public.tiene_rol(array['almacen', 'contabilidad']));

-- ================================================================ Finanzas

create table if not exists public.gastos (
  id uuid primary key default gen_random_uuid(),
  fecha date not null default current_date,
  categoria text not null check (categoria in ('nomina', 'honorarios_medicos', 'renta', 'marketing', 'software', 'logistica', 'servicios', 'impuestos', 'comisiones', 'otros')),
  concepto text not null check (char_length(concepto) between 2 and 200),
  monto numeric(12, 2) not null check (monto > 0),
  proveedor_id uuid references public.proveedores (id) on delete set null,
  pagado boolean not null default true,
  vence date,
  metodo text check (metodo in ('transferencia', 'tarjeta', 'efectivo', 'domiciliado')),
  notas text not null default '' check (char_length(notas) <= 500),
  autor uuid references auth.users (id) on delete set null default auth.uid(),
  creado timestamptz not null default now()
);
create index if not exists gastos_fecha on public.gastos (fecha);

alter table public.gastos enable row level security;
create policy "finanzas: contabilidad gestiona gastos" on public.gastos for all to authenticated using (public.tiene_rol(array['contabilidad'])) with check (public.tiene_rol(array['contabilidad']));

-- Resumen financiero por mes (Contabilidad y Dirección): ingresos por fuente, gastos por categoría, compras,
-- utilidad, ingreso recurrente (MRR), cuentas por pagar y valor del inventario.
create or replace function public.finanzas_resumen(p_meses int default 6)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  desde date := date_trunc('month', current_date - make_interval(months => greatest(1, least(p_meses, 24)) - 1))::date;
  resultado jsonb;
begin
  if not public.tiene_rol(array['contabilidad']) then raise exception 'sin_permiso'; end if;
  with meses as (select generate_series(desde, date_trunc('month', current_date)::date, interval '1 month')::date as mes),
  tienda as (select date_trunc('month', pagado_en at time zone 'America/Mexico_City')::date as mes, sum(total) as monto
    from pedidos where estado not in ('pendiente_pago', 'cancelado') and pagado_en is not null group by 1),
  membresias as (select date_trunc('month', pagado_en at time zone 'America/Mexico_City')::date as mes, sum(total) as monto
    from suscripciones where estado in ('activa', 'vencida') and pagado_en is not null group by 1),
  gastos_mes as (select date_trunc('month', fecha)::date as mes, sum(monto) as monto from gastos group by 1),
  compras as (select date_trunc('month', coalesce(recibida_en::date, fecha))::date as mes, sum(total) as monto from ordenes_compra where estado = 'recibida' group by 1)
  select jsonb_build_object(
    'meses', (select jsonb_agg(jsonb_build_object(
        'mes', m.mes,
        'tienda', coalesce(t.monto, 0),
        'membresias', coalesce(s.monto, 0),
        'gastos', coalesce(g.monto, 0),
        'compras', coalesce(c.monto, 0)
      ) order by m.mes)
      from meses m left join tienda t using (mes) left join membresias s using (mes) left join gastos_mes g using (mes) left join compras c using (mes)),
    'gastos_categoria', (select coalesce(jsonb_agg(jsonb_build_object('categoria', categoria, 'monto', monto) order by monto desc), '[]'::jsonb)
      from (select categoria, sum(monto) as monto from gastos where fecha >= desde group by categoria) x),
    'mrr', (select coalesce(round(sum(precio_mensual), 2), 0) from suscripciones where estado = 'activa' and fin >= current_date),
    'socios', (select count(distinct paciente_id) from suscripciones where estado = 'activa' and fin >= current_date),
    'socios_plan', (select coalesce(jsonb_agg(jsonb_build_object('plan', p.nombre, 'socios', x.n, 'mrr', x.mrr) order by x.mrr desc), '[]'::jsonb)
      from (select plan, count(distinct paciente_id) as n, sum(precio_mensual) as mrr from suscripciones where estado = 'activa' and fin >= current_date group by plan) x join planes p on p.id = x.plan),
    'renovaciones_30', (select count(*) from suscripciones where estado = 'activa' and fin between current_date and current_date + 30),
    'por_pagar', (select coalesce(sum(total), 0) from ordenes_compra where estado = 'recibida' and not pagada) + (select coalesce(sum(monto), 0) from gastos where not pagado),
    'por_pagar_vencido', (select coalesce(sum(total), 0) from ordenes_compra where estado = 'recibida' and not pagada and vence < current_date) + (select coalesce(sum(monto), 0) from gastos where not pagado and vence < current_date),
    'inventario_costo', (select coalesce(sum(cantidad_actual * costo_unitario), 0) from lotes),
    'inventario_venta', (select coalesce(sum(stock * precio), 0) from productos where activo)
  ) into resultado;
  return resultado;
end;
$$;
revoke all on function public.finanzas_resumen(int) from public, anon;
grant execute on function public.finanzas_resumen(int) to authenticated;

-- Membresías en los indicadores de negocio de Dirección.
create or replace function public.metricas_membresias()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.es_administrador() then raise exception 'sin_permiso'; end if;
  return jsonb_build_object(
    'mrr', (select coalesce(sum(precio_mensual), 0) from suscripciones where estado = 'activa' and fin >= current_date),
    'socios', (select count(distinct paciente_id) from suscripciones where estado = 'activa' and fin >= current_date),
    'freemium', (select count(*) from expedientes e where not exists (select 1 from suscripciones s where s.paciente_id = e.user_id and s.estado = 'activa' and s.fin >= current_date)),
    'por_plan', (select coalesce(jsonb_agg(jsonb_build_object('plan', p.nombre, 'socios', coalesce(x.n, 0)) order by p.precio_mensual), '[]'::jsonb)
      from planes p left join (select plan, count(distinct paciente_id) as n from suscripciones where estado = 'activa' and fin >= current_date group by plan) x on x.plan = p.id)
  );
end;
$$;
revoke all on function public.metricas_membresias() from public, anon;
grant execute on function public.metricas_membresias() to authenticated;
