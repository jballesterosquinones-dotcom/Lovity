import { usuarioDeSesion } from "@/lib/ia-servidor";
import { admin, crearPreferenciaMembresia, ErrorTienda, folioSimulado, pagosSimulados } from "@/lib/tienda-servidor";

/**
 * Contratar una membresía: el precio sale de la tabla de planes (6 meses −15%, 12 meses −25%) y se cobra con
 * Mercado Pago. La membresía se activa cuando el pago se confirma (webhook). En el beta (pagos simulados) se activa al
 * instante y reemplaza al plan vigente, para poder probar cada paquete.
 */

const DESCUENTO: Record<number, number> = { 3: 0, 6: 0.15, 12: 0.25 };

export async function POST(request: Request) {
  const uid = await usuarioDeSesion(request);
  if (!uid) return Response.json({ error: "Inicia sesión para continuar." }, { status: 401 });
  const b = (await request.json().catch(() => ({}))) as { plan?: unknown; meses?: unknown };
  const meses = Number(b.meses);
  if (typeof b.plan !== "string" || !(meses in DESCUENTO)) return Response.json({ error: "Elige un plan y una duración." }, { status: 400 });
  const simulado = pagosSimulados();
  if (!simulado && !process.env.MERCADOPAGO_ACCESS_TOKEN) return Response.json({ error: "El pago en línea estará disponible muy pronto." }, { status: 503 });

  try {
    const db = admin();
    const { data: plan } = await db.from("planes").select("id, nombre, precio_mensual, activo").eq("id", b.plan).maybeSingle<{ id: string; nombre: string; precio_mensual: number; activo: boolean }>();
    if (!plan?.activo) return Response.json({ error: "Ese plan no está disponible." }, { status: 400 });
    const mensual = Math.round(Number(plan.precio_mensual) * (1 - DESCUENTO[meses]));
    const total = mensual * meses;
    const { data: s, error } = await db.from("suscripciones").insert({ paciente_id: uid, plan: plan.id, meses, precio_mensual: mensual, total }).select("id").single<{ id: string }>();
    if (error) throw error;
    if (simulado) {
      await db.from("suscripciones").update({ estado: "cancelada" }).eq("paciente_id", uid).eq("estado", "activa");
      const { error: errorActivar } = await db.rpc("activar_suscripcion", { p_suscripcion: s.id, p_pago: folioSimulado() });
      if (errorActivar) throw errorActivar;
      return Response.json({ pago: `${new URL(request.url).origin}/membresia?pago=simulado` });
    }
    const { data: usuario } = await db.auth.admin.getUserById(uid);
    const pref = await crearPreferenciaMembresia({ suscripcionId: s.id, correo: usuario.user?.email, plan: plan.nombre, meses, total, origen: new URL(request.url).origin }).catch(async (e) => {
      await db.from("suscripciones").update({ estado: "cancelada" }).eq("id", s.id);
      throw e;
    });
    await db.from("suscripciones").update({ mp_preferencia: pref.id }).eq("id", s.id);
    return Response.json({ pago: pref.url });
  } catch (e) {
    if (e instanceof ErrorTienda) return Response.json({ error: e.message }, { status: 409 });
    console.error("membresía", e);
    return Response.json({ error: "No se pudo iniciar la contratación." }, { status: 502 });
  }
}

/** Solo beta: regresar a Freemium (cancela el plan vigente) para probar la experiencia sin membresía. */
export async function DELETE(request: Request) {
  if (!pagosSimulados()) return Response.json({ error: "No disponible." }, { status: 404 });
  const uid = await usuarioDeSesion(request);
  if (!uid) return Response.json({ error: "Inicia sesión para continuar." }, { status: 401 });
  const { error } = await admin().from("suscripciones").update({ estado: "cancelada" }).eq("paciente_id", uid).in("estado", ["activa", "pendiente_pago"]);
  if (error) return Response.json({ error: "No se pudo cambiar el plan." }, { status: 502 });
  return Response.json({ ok: true });
}
