import { usuarioDeSesion } from "@/lib/ia-servidor";
import { admin, configTienda, cotizarEnvio, crearPreferencia, descuentoSocio, ErrorTienda, folioSimulado, limpiarDireccion, MINUTOS_APARTADO, pagosSimulados, limpiarItems, precioConDescuento, productosDelCarrito, verificarRecetas } from "@/lib/tienda-servidor";

export const maxDuration = 30;

/**
 * Crea el pedido y el cobro de Mercado Pago. Vuelve a verificar precios, inventario, recetas y el costo del envío
 * elegido (se recotiza aquí: el navegador solo dice qué paquetería y servicio quiere).
 */
export async function POST(request: Request) {
  const uid = await usuarioDeSesion(request);
  if (!uid) return Response.json({ error: "Inicia sesión para continuar." }, { status: 401 });
  const b = (await request.json().catch(() => ({}))) as { items?: unknown; direccion?: unknown; envio?: { carrier?: unknown; service?: unknown } };
  const items = limpiarItems(b.items);
  const direccion = limpiarDireccion(b.direccion);
  const carrier = typeof b.envio?.carrier === "string" ? b.envio.carrier : "";
  const service = typeof b.envio?.service === "string" ? b.envio.service : "";
  if (!items || !direccion || !carrier || !service) return Response.json({ error: "Faltan datos del pedido." }, { status: 400 });
  const simulado = pagosSimulados();
  if (!simulado && !process.env.MERCADOPAGO_ACCESS_TOKEN) return Response.json({ error: "El pago en línea estará disponible muy pronto." }, { status: 503 });

  try {
    const db = admin();
    const config = await configTienda(db);
    if (!config.paqueterias.includes(carrier)) return Response.json({ error: "Paquetería no disponible." }, { status: 400 });
    const lineas = await productosDelCarrito(db, items);
    await verificarRecetas(db, uid, lineas);
    const envio = (await cotizarEnvio(config, direccion, lineas, carrier)).find((o) => o.service === service);
    if (!envio) return Response.json({ error: "Esa opción de envío ya no está disponible. Cotiza de nuevo." }, { status: 409 });

    const socio = await descuentoSocio(db, uid);
    const lista = Math.round(lineas.reduce((s, l) => s + l.producto.precio * l.cantidad, 0) * 100) / 100;
    const subtotal = Math.round(lineas.reduce((s, l) => s + precioConDescuento(l.producto, socio) * l.cantidad, 0) * 100) / 100;
    const total = Math.round((subtotal + envio.precio) * 100) / 100;
    const { data: pedido, error } = await db
      .from("pedidos")
      .insert({ paciente_id: uid, subtotal, envio: envio.precio, total, direccion, envio_opcion: envio, descuento: Math.round((lista - subtotal) * 100) / 100, plan: socio?.plan ?? null })
      .select("id")
      .single<{ id: string }>();
    if (error) throw error;
    const { error: errorItems } = await db
      .from("pedido_items")
      .insert(lineas.map((l) => ({ pedido_id: pedido.id, producto_id: l.producto.id, nombre: l.producto.nombre, precio: precioConDescuento(l.producto, socio), cantidad: l.cantidad })));
    if (errorItems) throw errorItems;
    // Aparta las piezas (con bloqueo, para que dos compras no tomen la misma); si no alcanzan, el pedido queda cancelado.
    const { data: faltante, error: errorApartado } = await db.rpc("reservar_pedido", { p_pedido: pedido.id, p_minutos: MINUTOS_APARTADO });
    if (errorApartado) throw errorApartado;
    if (faltante) return Response.json({ error: faltante }, { status: 409 });
    // Beta: el pago se da por hecho (descuenta inventario igual que un pago real).
    if (simulado) {
      const { data: resultado, error: errorPago } = await db.rpc("confirmar_pago", { p_pedido: pedido.id, p_pago: folioSimulado() });
      if (errorPago) throw errorPago;
      if (resultado !== "pagado") return Response.json({ error: "Ya no hay piezas suficientes para tu pedido." }, { status: 409 });
      return Response.json({ pedido: pedido.id, pago: `${new URL(request.url).origin}/marketplace/pedidos?pedido=${pedido.id}` });
    }

    const { data: usuario } = await db.auth.admin.getUserById(uid);
    const preferencia = await crearPreferencia({ pedidoId: pedido.id, correo: usuario.user?.email, lineas, envio, origen: new URL(request.url).origin, descuento: socio }).catch(async (e) => {
      // Sin cobro no hay pedido: se cancela para que no quede pendiente en el panel.
      await db.from("pedidos").update({ estado: "cancelado" }).eq("id", pedido.id);
      throw e;
    });
    await db.from("pedidos").update({ mp_preferencia: preferencia.id }).eq("id", pedido.id);
    return Response.json({ pedido: pedido.id, pago: preferencia.url });
  } catch (e) {
    if (e instanceof ErrorTienda) return Response.json({ error: e.message }, { status: 409 });
    // Solo código y mensaje: el error completo puede traer la dirección de envío.
    const { code, message } = (e ?? {}) as { code?: string; message?: string };
    console.error("crear pedido", code ?? "", message ?? String(e));
    return Response.json({ error: "No se pudo crear el pedido." }, { status: 502 });
  }
}
