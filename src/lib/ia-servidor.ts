import { createClient } from "@supabase/supabase-js";

// Solo lo importan rutas del servidor (app/api): aquí se lee la clave de Gemini.

/**
 * Piezas compartidas de las rutas de IA (/api/menu, /api/ejercicio): verificación de sesión, límite de uso por
 * persona y llamada a Gemini con modelos de respaldo. A la IA solo llegan datos anónimos.
 */

// Modelo principal y respaldos, en orden (nivel gratuito). Cuando uno está saturado se pasa al siguiente.
const MODELOS = [process.env.GEMINI_MODELO ?? "gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash", "gemini-3.1-flash-lite"];

/** Verifica el token de sesión de Supabase y devuelve el id de la persona (nunca se envía a la IA). */
export async function usuarioDeSesion(request: Request): Promise<string | null> {
  const token = request.headers.get("authorization")?.replace(/^Bearer /, "");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const clave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!token || !url || !clave) return null;
  const { data, error } = await createClient(url, clave, { auth: { persistSession: false } }).auth.getUser(token);
  return error ? null : (data.user?.id ?? null);
}

// Límite de uso por persona y por función (por instancia del servidor): protege la cuota gratuita de abusos.
const usos = new Map<string, number[]>();
export function dentroDelLimite(clave: string, porHora = 12): boolean {
  const ahora = Date.now();
  const recientes = (usos.get(clave) ?? []).filter((t) => ahora - t < 3_600_000);
  if (recientes.length >= porHora) return false;
  usos.set(clave, [...recientes, ahora]);
  return true;
}

export const texto = (x: unknown, max: number) => (typeof x === "string" ? x.slice(0, max) : "");

type Paso = { type?: string; content?: { type?: string; text?: string }[] };
type RespuestaInteraccion = { status?: string; steps?: Paso[]; error?: { code?: string; message?: string } };
export type FallaIA = { status: number; error: string; saturado?: boolean };

// Para cuentas nuevas, Google solo permite la Interactions API (generateContent responde 404).
const URL_INTERACCIONES = "https://generativelanguage.googleapis.com/v1beta/interactions";
// Tiempo por modelo y presupuesto total: las rutas tienen 60 s y un modelo saturado puede quedarse sin responder.
const TIEMPO_MODELO = 20_000;
const PRESUPUESTO = 45_000;

type Esquema = { type?: string; properties?: Record<string, Esquema>; items?: Esquema; required?: string[]; enum?: string[] };

/** Las rutas escriben sus esquemas con los tipos en mayúsculas (notación antigua de Gemini); la Interactions API usa JSON Schema. */
function aJsonSchema(e: Esquema): Record<string, unknown> {
  const salida: Record<string, unknown> = { type: e.type?.toLowerCase() };
  if (e.enum) salida.enum = e.enum;
  if (e.items) salida.items = aJsonSchema(e.items);
  if (e.properties) salida.properties = Object.fromEntries(Object.entries(e.properties).map(([k, v]) => [k, aJsonSchema(v)]));
  if (e.required) salida.required = e.required;
  return salida;
}

/**
 * Pide una respuesta JSON con el esquema dado. Si un modelo está saturado o responde mal, intenta con el siguiente.
 * `etiqueta` solo sirve para los registros de diagnóstico (no incluye datos personales).
 */
type Opciones = {
  instrucciones: string;
  entrada: object;
  esquema: object;
  etiqueta: string;
  /** Foto en base64 (sin el prefijo data:) que acompaña a la entrada. */
  imagen?: { datos: string; mime: string };
  temperatura?: number;
  /** Respuestas largas (carruseles, guiones): más tiempo por modelo y en total, dentro de los 60 s de la ruta. */
  larga?: boolean;
};

export async function pedirJSON<T>(opciones: Opciones): Promise<{ datos: T; modelo: string } | FallaIA> {
  const clave = process.env.GEMINI_API_KEY;
  if (!clave) return { status: 503, error: "La IA no está configurada." };
  let ultimo: FallaIA = { status: 502, error: "La IA no respondió bien." };
  const inicio = Date.now();
  const presupuesto = opciones.larga ? 55_000 : PRESUPUESTO;
  const porModelo = opciones.larga ? 32_000 : TIEMPO_MODELO;
  // Los modelos saturados (no los que agotaron su cuota) se reintentan una vez: la saturación suele durar segundos.
  const saturados: string[] = [];
  for (const [vuelta, lista] of [MODELOS, saturados].entries()) {
    if (vuelta === 1 && lista.length) await new Promise((r) => setTimeout(r, 1_500));
    for (const modelo of [...lista]) {
      const restante = presupuesto - (Date.now() - inicio);
      if (restante < 5_000) return ultimo;
      const res = await llamar<T>(clave, modelo, opciones, Math.min(porModelo, restante));
      if ("datos" in res) return { datos: res.datos, modelo };
      ultimo = res;
      if (vuelta === 0 && res.saturado) saturados.push(modelo);
    }
  }
  return ultimo;
}

async function llamar<T>(clave: string, modelo: string, o: Opciones, limite: number): Promise<{ datos: T } | FallaIA> {
  const control = new AbortController();
  const tiempo = setTimeout(() => control.abort(), limite);
  try {
    const r = await fetch(URL_INTERACCIONES, {
      method: "POST",
      signal: control.signal,
      headers: { "x-goog-api-key": clave, "content-type": "application/json" },
      body: JSON.stringify({
        model: modelo,
        system_instruction: o.instrucciones,
        input: o.imagen
          ? [
              { type: "text", text: JSON.stringify(o.entrada) },
              { type: "image", data: o.imagen.datos, mime_type: o.imagen.mime },
            ]
          : JSON.stringify(o.entrada),
        generation_config: { temperature: o.temperatura ?? 0.9 },
        response_format: { type: "text", mime_type: "application/json", schema: aJsonSchema(o.esquema as Esquema) },
      }),
    });
    if (!r.ok) {
      // Diagnóstico sin datos personales: solo el código y el mensaje del proveedor.
      console.error(`[${o.etiqueta}] ${modelo} respondió ${r.status}: ${(await r.text()).slice(0, 300)}`);
      return r.status === 429 || r.status === 503
        ? { status: 503, error: "La IA está muy solicitada en este momento. Intenta de nuevo en un minuto.", saturado: r.status === 503 }
        : { status: 502, error: "La IA no respondió bien." };
    }
    const datos = (await r.json()) as RespuestaInteraccion;
    // El texto final está en el paso "model_output"; los pasos de razonamiento se ignoran.
    const crudo = (datos.steps ?? [])
      .filter((p) => p.type === "model_output")
      .flatMap((p) => p.content ?? [])
      .map((c) => c.text ?? "")
      .join("");
    try {
      return { datos: JSON.parse(crudo) as T };
    } catch {
      // Sin el texto de la respuesta: puede hablar de la salud de la persona.
      console.error(`[${o.etiqueta}] ${modelo}: JSON inválido (estado: ${datos.status}, ${crudo.length} caracteres)`);
      return { status: 502, error: "La IA no respondió bien." };
    }
  } catch {
    return { status: 504, error: "La IA tardó demasiado en responder." };
  } finally {
    clearTimeout(tiempo);
  }
}
