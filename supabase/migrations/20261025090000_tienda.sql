-- Tienda EleviaMD: catálogo propio con inventario (péptidos, proteínas, vitaminas, suplementos y cremas), pedidos
-- pagados con Mercado Pago y envío cotizado con envia.com. Los productos con receta solo se venden a pacientes
-- con una indicación activa de su médico; los precios y el envío los calcula siempre el servidor.

create table if not exists public.productos (
  id uuid primary key default gen_random_uuid(),
  sku text not null unique check (char_length(sku) between 2 and 40),
  nombre text not null check (char_length(nombre) between 2 and 120),
  categoria text not null check (categoria in ('peptido', 'proteina', 'vitamina', 'suplemento', 'crema')),
  descripcion text not null default '' check (char_length(descripcion) <= 2000),
  presentacion text not null default '' check (char_length(presentacion) <= 120),
  precio numeric(10, 2) not null check (precio > 0),
  imagen_url text,
  requiere_receta boolean not null default false,
  -- Id del catálogo de la app (péptidos o suplementos) para ligar recomendaciones e indicaciones médicas.
  ref text not null default '' check (char_length(ref) <= 60),
  stock int not null default 0 check (stock >= 0),
  peso_kg numeric(6, 3) not null default 0.3 check (peso_kg > 0),
  activo boolean not null default true,
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now()
);
create index if not exists productos_catalogo on public.productos (activo, categoria);

create table if not exists public.pedidos (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null references auth.users (id) on delete cascade,
  estado text not null default 'pendiente_pago' check (estado in ('pendiente_pago', 'pagado', 'preparando', 'enviado', 'entregado', 'cancelado')),
  subtotal numeric(10, 2) not null,
  envio numeric(10, 2) not null,
  total numeric(10, 2) not null,
  direccion jsonb not null,
  -- Opción de envío elegida: paquetería, servicio, precio y tiempo estimado.
  envio_opcion jsonb not null,
  mp_preferencia text,
  mp_pago_id text,
  guia text,
  rastreo_url text,
  creado timestamptz not null default now(),
  pagado_en timestamptz
);
create index if not exists pedidos_paciente on public.pedidos (paciente_id, creado desc);

create table if not exists public.pedido_items (
  pedido_id uuid not null references public.pedidos (id) on delete cascade,
  producto_id uuid not null references public.productos (id),
  nombre text not null,
  precio numeric(10, 2) not null,
  cantidad int not null check (cantidad between 1 and 20),
  primary key (pedido_id, producto_id)
);

-- Configuración de la tienda (una sola fila): dirección de la bodega y empaque por defecto.
create table if not exists public.tienda_config (
  id int primary key default 1 check (id = 1),
  origen jsonb not null,
  empaque jsonb not null default '{"length": 25, "width": 20, "height": 15}'::jsonb,
  paqueterias text[] not null default '{fedex,dhl,estafeta}',
  actualizado timestamptz not null default now()
);
insert into public.tienda_config (id, origen) values (1, '{
  "name": "EleviaMD", "company": "EleviaMD", "email": "hola@eleviamd.com", "phone": "3300000000",
  "street": "Av. Chapultepec", "number": "100", "district": "Americana", "city": "Guadalajara", "state": "JA", "postalCode": "44160"
}'::jsonb) on conflict (id) do nothing;

-- Descuenta inventario al confirmarse el pago (una sola vez por pedido).
create or replace function public.confirmar_pago(p_pedido uuid, p_pago text)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  actualizado int;
begin
  update pedidos set estado = 'pagado', mp_pago_id = p_pago, pagado_en = now()
  where id = p_pedido and estado = 'pendiente_pago';
  get diagnostics actualizado = row_count;
  if actualizado = 0 then return false; end if;
  update productos p set stock = greatest(0, p.stock - i.cantidad), actualizado = now()
  from pedido_items i where i.pedido_id = p_pedido and i.producto_id = p.id;
  return true;
end;
$$;
revoke all on function public.confirmar_pago(uuid, text) from public, anon, authenticated;

-- ---------------------------------------------------------------- Seguridad por fila

alter table public.productos enable row level security;
alter table public.pedidos enable row level security;
alter table public.pedido_items enable row level security;
alter table public.tienda_config enable row level security;

create policy "catálogo visible para usuarios" on public.productos
  for select to authenticated using (activo or public.es_administrador());
create policy "administrador gestiona productos" on public.productos
  for all to authenticated using (public.es_administrador()) with check (public.es_administrador());

-- Los pedidos solo los crea el servidor (precios y envío verificados); el paciente los ve y el administrador los gestiona.
create policy "paciente ve sus pedidos" on public.pedidos
  for select to authenticated using (paciente_id = auth.uid() or public.es_administrador());
create policy "administrador actualiza pedidos" on public.pedidos
  for update to authenticated using (public.es_administrador()) with check (public.es_administrador());

create policy "partes ven los artículos" on public.pedido_items
  for select to authenticated using (
    public.es_administrador() or exists (select 1 from pedidos p where p.id = pedido_id and p.paciente_id = auth.uid())
  );

create policy "administrador gestiona la configuración" on public.tienda_config
  for all to authenticated using (public.es_administrador()) with check (public.es_administrador());

-- Fotos de productos: lectura pública, escritura solo de administradores.
insert into storage.buckets (id, name, public) values ('productos', 'productos', true) on conflict (id) do nothing;
create policy "fotos de productos públicas" on storage.objects
  for select using (bucket_id = 'productos');
create policy "administrador sube fotos" on storage.objects
  for insert to authenticated with check (bucket_id = 'productos' and public.es_administrador());
create policy "administrador cambia fotos" on storage.objects
  for update to authenticated using (bucket_id = 'productos' and public.es_administrador());
create policy "administrador borra fotos" on storage.objects
  for delete to authenticated using (bucket_id = 'productos' and public.es_administrador());
