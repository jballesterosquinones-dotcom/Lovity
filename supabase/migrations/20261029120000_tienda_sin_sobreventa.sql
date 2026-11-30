-- Tienda: no vender inventario que no existe y no aceptar pagos de pedidos cancelados.
-- 1. Al crear un pedido se apartan sus piezas por 30 minutos (lo que dura la liga de pago). Lo apartado por otros
--    pedidos pendientes cuenta como no disponible. Los productos se bloquean (for update) para que dos compras al
--    mismo tiempo no tomen la misma pieza.
-- 2. Al confirmar el pago se vuelve a revisar: si el pedido está cancelado o ya no hay piezas, no se descuenta nada y
--    el servidor reembolsa el pago en Mercado Pago. El motivo queda en el pedido.

alter table public.pedidos
  add column if not exists reservado_hasta timestamptz,
  add column if not exists motivo_cancelacion text check (char_length(motivo_cancelacion) <= 300);

-- Piezas apartadas por otros pedidos pendientes con reserva vigente.
create or replace function public.apartado_por_otros(p_producto uuid, p_pedido uuid)
returns int language sql stable security definer set search_path = public as $$
  select coalesce(sum(i.cantidad), 0)::int
  from pedido_items i join pedidos p on p.id = i.pedido_id
  where i.producto_id = p_producto and p.id <> p_pedido and p.estado = 'pendiente_pago' and p.reservado_hasta > now();
$$;
revoke all on function public.apartado_por_otros(uuid, uuid) from public, anon, authenticated;

-- Aparta las piezas de un pedido recién creado. Devuelve null si alcanzó o el mensaje para el cliente si no (y entonces
-- cancela el pedido).
create or replace function public.reservar_pedido(p_pedido uuid, p_minutos int default 30)
returns text language plpgsql security definer set search_path = public as $$
declare
  i record;
  disponible int;
begin
  -- Mismo orden de bloqueo en todas las compras para que no se esperen entre sí en círculo.
  perform 1 from productos where id in (select producto_id from pedido_items where pedido_id = p_pedido) order by id for update;
  for i in select it.producto_id, it.cantidad, pr.nombre, pr.stock from pedido_items it join productos pr on pr.id = it.producto_id where it.pedido_id = p_pedido loop
    disponible := greatest(0, i.stock - public.apartado_por_otros(i.producto_id, p_pedido));
    if disponible < i.cantidad then
      update pedidos set estado = 'cancelado', motivo_cancelacion = 'Sin piezas suficientes al crear el pedido' where id = p_pedido and estado = 'pendiente_pago';
      return case when disponible = 0 then format('%s ya no tiene piezas disponibles.', i.nombre) else format('Solo quedan %s piezas de %s.', disponible, i.nombre) end;
    end if;
  end loop;
  update pedidos set reservado_hasta = now() + make_interval(mins => p_minutos) where id = p_pedido;
  return null;
end;
$$;
revoke all on function public.reservar_pedido(uuid, int) from public, anon, authenticated;

-- Confirma el pago solo si el pedido sigue pendiente y hay piezas. Devuelve:
-- 'pagado', 'ya_procesado' (aviso repetido), 'cancelado' (pedido cancelado) o 'sin_stock' (se cancela).
-- En 'cancelado' y 'sin_stock' el servidor reembolsa el pago.
drop function if exists public.confirmar_pago(uuid, text);
create function public.confirmar_pago(p_pedido uuid, p_pago text)
returns text language plpgsql security definer set search_path = public as $$
declare
  estado_actual text;
  i record;
begin
  select estado into estado_actual from pedidos where id = p_pedido for update;
  if estado_actual is null then return 'no_existe'; end if;
  if estado_actual = 'cancelado' then
    update pedidos set mp_pago_id = coalesce(mp_pago_id, p_pago), motivo_cancelacion = coalesce(motivo_cancelacion, 'Cancelado') || ' · pago recibido después de cancelar: se reembolsa'
    where id = p_pedido and mp_pago_id is null;
    return 'cancelado';
  end if;
  if estado_actual <> 'pendiente_pago' then return 'ya_procesado'; end if;

  perform 1 from productos where id in (select producto_id from pedido_items where pedido_id = p_pedido) order by id for update;
  for i in select it.producto_id, it.cantidad, pr.stock from pedido_items it join productos pr on pr.id = it.producto_id where it.pedido_id = p_pedido loop
    if i.stock - public.apartado_por_otros(i.producto_id, p_pedido) < i.cantidad then
      update pedidos set estado = 'cancelado', mp_pago_id = p_pago, motivo_cancelacion = 'Sin piezas al confirmar el pago: se reembolsa' where id = p_pedido;
      return 'sin_stock';
    end if;
  end loop;

  update pedidos set estado = 'pagado', mp_pago_id = p_pago, pagado_en = now(), reservado_hasta = null where id = p_pedido;
  for i in select producto_id, cantidad from pedido_items where pedido_id = p_pedido loop
    perform public.salida_fefo(i.producto_id, i.cantidad, 'venta', p_pedido::text, 'Venta en tienda');
  end loop;
  return 'pagado';
end;
$$;
revoke all on function public.confirmar_pago(uuid, text) from public, anon, authenticated;
