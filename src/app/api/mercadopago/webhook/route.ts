import { admin, pagoMercadoPago, reembolsarPago } from "@/lib/tienda-servidor";

/**
 * Aviso de Mercado Pago cuando cambia un pago. No se confía en el contenido del aviso: se consulta el pago en
 * Mercado Pago y, si está aprobado y el monto coincide con el pedido, se marca como pagado y se descuenta inventario.
 * Si el pedido ya estaba cancelado o ya no hay piezas, no se descuenta nada y el pago se reembolsa.
 * Responde 200 para que Mercado Pago no reintente avisos que no son de pagos; si un reembolso falla responde 500 para
 * que Mercado Pago vuelva a avisar y se reintente (el reembolso no se duplica).
 */
export async function POST(request: Request) {
  const url = new URL(request.url);
  const cuerpo = (await request.json().catch(() => ({}))) as { type?: string; topic?: string; data?: { id?: string | number } };
  const tipo = cuerpo.type ?? cuerpo.topic ?? url.searchParams.get("type") ?? url.searchParams.get("topic");
  const id = String(cuerpo.data?.id ?? url.searchParams.get("data.id") ?? url.searchParams.get("id") ?? "");
  if (tipo !== "payment" || !id) return new Response(null, { status: 200 });

  const pago = await pagoMercadoPago(id);
  if (!pago?.external_reference || pago.status !== "approved") return new Response(null, { status: 200 });

  const db = admin();
  // Membresías: la referencia trae el prefijo "sus:".
  if (pago.external_reference.startsWith("sus:")) {
    const suscripcionId = pago.external_reference.slice(4);
    const { data: s } = await db.from("suscripciones").select("id, total").eq("id", suscripcionId).maybeSingle<{ id: string; total: number }>();
    if (s && Math.abs(Number(s.total) - Number(pago.transaction_amount)) <= 0.5) await db.rpc("activar_suscripcion", { p_suscripcion: s.id, p_pago: id });
    else if (s) console.error("webhook mp: el monto no coincide con la suscripción", s.id);
    return new Response(null, { status: 200 });
  }
  const { data: pedido } = await db.from("pedidos").select("id, total, estado").eq("id", pago.external_reference).maybeSingle<{ id: string; total: number; estado: string }>();
  if (!pedido) return new Response(null, { status: 200 });
  if (Math.abs(Number(pedido.total) - Number(pago.transaction_amount)) > 0.5) {
    console.error("webhook mp: el monto no coincide con el pedido", pedido.id);
    return new Response(null, { status: 200 });
  }
  const { data: resultado, error } = await db.rpc("confirmar_pago", { p_pedido: pedido.id, p_pago: id });
  if (error) {
    console.error("webhook mp: no se pudo confirmar el pago", pedido.id, error.message);
    return new Response(null, { status: 500 });
  }
  if (resultado === "cancelado" || resultado === "sin_stock") {
    console.error(`webhook mp: pago de un pedido ${resultado === "cancelado" ? "cancelado" : "sin piezas"}; se reembolsa`, pedido.id);
    if (!(await reembolsarPago(id))) return new Response(null, { status: 500 });
  }
  return new Response(null, { status: 200 });
}
