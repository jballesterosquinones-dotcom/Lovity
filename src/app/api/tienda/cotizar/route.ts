import { usuarioDeSesion } from "@/lib/ia-servidor";
import { admin, configTienda, cotizarEnvio, ErrorTienda, limpiarDireccion, limpiarItems, productosDelCarrito, verificarRecetas } from "@/lib/tienda-servidor";

export const maxDuration = 30;

/** Cotiza el envío del carrito a la dirección del paciente (envia.com, varias paqueterías). */
export async function POST(request: Request) {
  const uid = await usuarioDeSesion(request);
  if (!uid) return Response.json({ error: "Inicia sesión para continuar." }, { status: 401 });
  const b = (await request.json().catch(() => ({}))) as { items?: unknown; direccion?: unknown };
  const items = limpiarItems(b.items);
  const direccion = limpiarDireccion(b.direccion);
  if (!items) return Response.json({ error: "Tu carrito está vacío o no es válido." }, { status: 400 });
  if (!direccion) return Response.json({ error: "Revisa tu dirección: falta algún dato o el código postal no es válido." }, { status: 400 });
  try {
    const db = admin();
    const lineas = await productosDelCarrito(db, items);
    await verificarRecetas(db, uid, lineas);
    const opciones = await cotizarEnvio(await configTienda(db), direccion, lineas);
    if (!opciones.length) return Response.json({ error: "No encontramos paqueterías para ese código postal. Revísalo e intenta de nuevo." }, { status: 422 });
    return Response.json({ opciones: opciones.slice(0, 5) });
  } catch (e) {
    if (e instanceof ErrorTienda) return Response.json({ error: e.message }, { status: 409 });
    console.error("cotizar envío", e);
    return Response.json({ error: "No se pudo cotizar el envío." }, { status: 502 });
  }
}
