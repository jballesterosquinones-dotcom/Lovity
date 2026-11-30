import { dentroDelLimite, usuarioDeSesion } from "@/lib/ia-servidor";
import { conectar, desconectar, estadoValido, ouraConfigurado, sincronizar, urlAutorizacion } from "@/lib/oura-servidor";

/**
 * Conexión con el anillo Oura. Acciones:
 * - "autorizar": devuelve la dirección de Oura donde la persona da su permiso.
 * - "conectar": cambia el código que devuelve Oura por las llaves de acceso (cifradas).
 * - "sincronizar": lee los resúmenes diarios entre dos fechas.
 * - "desconectar": retira el permiso en Oura.
 * Siempre requiere sesión; las llaves solo se pueden usar con la cuenta que las creó.
 */

export const maxDuration = 30;

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const cadena = (x: unknown, max = 4096) => (typeof x === "string" && x.length <= max ? x : null);
const error = (status: number, mensaje: string, extra: object = {}) => Response.json({ error: mensaje, ...extra }, { status });

export async function POST(request: Request) {
  const uid = await usuarioDeSesion(request);
  if (!uid) return error(401, "Inicia sesión para conectar tu anillo.");
  if (!ouraConfigurado()) return error(503, "La conexión con Oura no está disponible.");
  if (!dentroDelLimite(`oura:${uid}`, 40)) return error(429, "Espera unos minutos antes de volver a intentarlo.");

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const redirectUri = `${new URL(request.url).origin}/conexiones/oura`;

  switch (body?.accion) {
    case "autorizar":
      return Response.json({ url: urlAutorizacion(uid, redirectUri) });

    case "conectar": {
      const codigo = cadena(body.codigo, 512);
      const state = cadena(body.state, 512);
      if (!codigo || !state || !estadoValido(state, uid)) return error(400, "La autorización no es válida o ya venció. Intenta conectar de nuevo.");
      const r = await conectar(uid, codigo, redirectUri);
      return "cifrado" in r ? Response.json(r) : error(r.status, r.error);
    }

    case "sincronizar": {
      const cifrado = cadena(body.cifrado);
      const desde = cadena(body.desde, 10);
      const hasta = cadena(body.hasta, 10);
      if (!cifrado || !desde || !hasta || !FECHA.test(desde) || !FECHA.test(hasta) || desde > hasta) return error(400, "Solicitud incompleta.");
      // Como máximo 70 días por consulta.
      if ((Date.parse(hasta) - Date.parse(desde)) / 86_400_000 > 70) return error(400, "El periodo es demasiado largo.");
      const r = await sincronizar(uid, cifrado, desde, hasta);
      return "dias" in r ? Response.json(r) : error(r.status, r.error, { ...(r.reconectar ? { reconectar: true } : {}), ...(r.cifrado ? { cifrado: r.cifrado } : {}) });
    }

    case "desconectar": {
      const cifrado = cadena(body.cifrado);
      if (cifrado) await desconectar(uid, cifrado);
      return Response.json({ ok: true });
    }

    default:
      return error(400, "Acción desconocida.");
  }
}
