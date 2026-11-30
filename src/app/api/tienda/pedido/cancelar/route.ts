import { usuarioDeSesion } from "@/lib/ia-servidor";
import { admin, cerrarPreferencia } from "@/lib/tienda-servidor";

/**
 * Cancela un pedido desde Gestión (Dirección, Ventas o Almacén). Si seguía pendiente de pago, también cierra su liga de
 * Mercado Pago para que ya no se pueda pagar; si aun así llegara un pago, el webhook lo reembolsa.
 */
export async function POST(request: Request) {
  const uid = await usuarioDeSesion(request);
  if (!uid) return Response.json({ error: "Inicia sesión para continuar." }, { status: 401 });
  const db = admin();
  const [{ data: equipo }, { data: anterior }] = await Promise.all([
    db.from("equipo").select("rol").eq("user_id", uid).eq("activo", true).maybeSingle<{ rol: string }>(),
    db.from("administradores").select("user_id").eq("user_id", uid).maybeSingle(),
  ]);
  if (!["direccion", "ventas", "almacen"].includes(equipo?.rol ?? "") && !anterior) return Response.json({ error: "Solo Dirección, Ventas o Almacén pueden cancelar pedidos." }, { status: 403 });

  const { pedido: id } = (await request.json().catch(() => ({}))) as { pedido?: unknown };
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/.test(id)) return Response.json({ error: "Falta el pedido." }, { status: 400 });
  const { data: pedido } = await db.from("pedidos").select("id, estado, mp_preferencia").eq("id", id).maybeSingle<{ id: string; estado: string; mp_preferencia: string | null }>();
  if (!pedido) return Response.json({ error: "No encontramos el pedido." }, { status: 404 });
  if (pedido.estado === "cancelado") return new Response(null, { status: 204 });

  // Solo si nadie lo cambió mientras tanto (por ejemplo, el pago acaba de confirmarse).
  const { data: cambiado, error } = await db.from("pedidos").update({ estado: "cancelado", motivo_cancelacion: "Cancelado desde Gestión", reservado_hasta: null }).eq("id", id).eq("estado", pedido.estado).select("id");
  if (error) return Response.json({ error: "No se pudo cancelar el pedido." }, { status: 500 });
  if (!cambiado?.length) return Response.json({ error: "El pedido acaba de cambiar (quizá se pagó). Recarga la página y revisa su estado." }, { status: 409 });
  if (pedido.estado === "pendiente_pago" && pedido.mp_preferencia) await cerrarPreferencia(pedido.mp_preferencia);
  return new Response(null, { status: 204 });
}
