import { createClient } from "@supabase/supabase-js";
import { usuarioDeSesion } from "@/lib/ia-servidor";

/**
 * Recibe los eventos de uso de la landing y del software (vistas y latidos de tiempo activo) en lotes. El navegador
 * solo manda identificadores anónimos; el usuario se toma de la sesión, si la hay. Siempre responde 204.
 */

type Evento = { tipo?: string; ruta?: string; area?: string; referente?: string; utm?: string; dispositivo?: string; t?: number };

const AREAS = new Set(["landing", "app", "medico", "admin", "publico"]);
const DISPOSITIVOS = new Set(["movil", "tableta", "escritorio"]);
const id = (x: unknown) => (typeof x === "string" && /^[a-z0-9-]{8,64}$/i.test(x) ? x : null);
const corto = (x: unknown, max: number) => (typeof x === "string" ? x.slice(0, max) : null);

// Límite por visitante y por instancia del servidor, para que nadie llene la tabla.
const recientes = new Map<string, number[]>();
function permitido(visitante: string, n: number) {
  const ahora = Date.now();
  const lista = (recientes.get(visitante) ?? []).filter((t) => ahora - t < 60_000);
  if (lista.length + n > 40) return false;
  recientes.set(visitante, [...lista, ...Array(n).fill(ahora)]);
  return true;
}

export async function POST(request: Request) {
  const sinRespuesta = new Response(null, { status: 204 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const servicio = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !servicio) return sinRespuesta;

  const b = (await request.json().catch(() => null)) as { visitante?: unknown; sesion?: unknown; token?: unknown; eventos?: Evento[] } | null;
  const visitante = id(b?.visitante);
  const sesion = id(b?.sesion);
  const eventos = Array.isArray(b?.eventos) ? b.eventos.slice(0, 20) : [];
  if (!visitante || !sesion || !eventos.length || !permitido(visitante, eventos.length)) return sinRespuesta;

  // sendBeacon no permite encabezados: el token viaja en el cuerpo cuando hay sesión.
  const conToken = typeof b?.token === "string" ? new Request(request.url, { headers: { authorization: `Bearer ${b.token}` } }) : request;
  const usuario = await usuarioDeSesion(conToken).catch(() => null);

  const filas = eventos
    .map((e) => {
      const momento = typeof e.t === "number" && Math.abs(Date.now() - e.t) < 10 * 60_000 ? new Date(e.t).toISOString() : new Date().toISOString();
      return {
        creado: momento,
        visitante,
        sesion,
        usuario,
        tipo: e.tipo === "latido" ? "latido" : "vista",
        area: AREAS.has(e.area ?? "") ? e.area : "publico",
        ruta: corto(e.ruta, 200)?.split("?")[0] ?? "/",
        referente: corto(e.referente, 200),
        utm: corto(e.utm, 200),
        dispositivo: DISPOSITIVOS.has(e.dispositivo ?? "") ? e.dispositivo : null,
      };
    })
    .filter((f) => f.ruta.startsWith("/"));
  if (filas.length) await createClient(url, servicio, { auth: { persistSession: false } }).from("eventos_uso").insert(filas);
  return sinRespuesta;
}
