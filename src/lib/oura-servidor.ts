import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { normalizarOura, OURA_PERMISOS, type RespuestasOura } from "@/lib/oura";
import type { DatosReloj } from "@/lib/registro";

// Solo lo importa /api/oura: aquí se leen el secreto de la aplicación y la llave de cifrado.

/**
 * Conexión con Oura. Las llaves de acceso de cada persona se guardan en su cuenta cifradas con una llave que solo
 * conoce el servidor (AES-256-GCM), ligadas a su id: el navegador las guarda pero no puede leerlas ni usarlas.
 */

const API = "https://api.ouraring.com";
const AUTORIZAR = "https://cloud.ouraring.com/oauth/authorize";

// Modo de prueba (solo en desarrollo): usa los datos de ejemplo de Oura, sin cuenta ni anillo.
const sandbox = () => process.env.OURA_SANDBOX === "1" && process.env.NODE_ENV !== "production";

export const ouraConfigurado = () => sandbox() || !!(process.env.NEXT_PUBLIC_OURA_CLIENT_ID && process.env.OURA_CLIENT_SECRET && process.env.OURA_CIFRADO);

type Llaves = { v: 1; uid: string; acceso: string; renovar: string; vence: number; sandbox?: true };
/** Si las llaves se renovaron antes de fallar, `cifrado` trae las nuevas: hay que guardarlas aunque haya error. */
export type FallaOura = { status: number; error: string; reconectar?: true; cifrado?: string };

// Ninguna llamada a Oura espera más de 10 s (la ruta tiene 30 s en total).
const TIEMPO = 10_000;

function llaveCifrado(): Buffer {
  const secreto = process.env.OURA_CIFRADO ?? (sandbox() ? "solo-desarrollo" : "");
  if (!secreto) throw new Error("Falta OURA_CIFRADO");
  return createHash("sha256").update(secreto).digest();
}

export function cifrar(l: Llaves): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", llaveCifrado(), iv);
  const datos = Buffer.concat([c.update(JSON.stringify(l), "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), datos]).toString("base64url");
}

export function descifrar(texto: string, uid: string): Llaves | null {
  try {
    const b = Buffer.from(texto, "base64url");
    const d = createDecipheriv("aes-256-gcm", llaveCifrado(), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    const l = JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8")) as Llaves;
    return l.v === 1 && l.uid === uid ? l : null;
  } catch {
    return null;
  }
}

// "state" firmado: liga la autorización a la persona que la pidió y vence en 15 minutos (evita que alguien
// conecte su propio anillo a una cuenta ajena).
const firma = (texto: string) => createHmac("sha256", llaveCifrado()).update(texto).digest("base64url");

function crearEstado(uid: string): string {
  const cuerpo = `${Date.now() + 15 * 60_000}.${randomBytes(8).toString("base64url")}`;
  return `${cuerpo}.${firma(`${uid}.${cuerpo}`)}`;
}

export function estadoValido(state: string, uid: string): boolean {
  const [vence, azar, f] = state.split(".");
  if (!vence || !azar || !f || Number(vence) < Date.now()) return false;
  const esperada = Buffer.from(firma(`${uid}.${vence}.${azar}`));
  const recibida = Buffer.from(f);
  return esperada.length === recibida.length && timingSafeEqual(esperada, recibida);
}

/** Dirección a la que se manda a la persona para que autorice en Oura. */
export function urlAutorizacion(uid: string, redirectUri: string): string {
  const state = crearEstado(uid);
  if (sandbox() && !process.env.NEXT_PUBLIC_OURA_CLIENT_ID) return `${redirectUri}?${new URLSearchParams({ code: "sandbox", state })}`;
  return `${AUTORIZAR}?${new URLSearchParams({ response_type: "code", client_id: process.env.NEXT_PUBLIC_OURA_CLIENT_ID ?? "", redirect_uri: redirectUri, scope: OURA_PERMISOS.join(" "), state })}`;
}

async function pedirToken(parametros: Record<string, string>): Promise<{ acceso: string; renovar: string; vence: number } | null> {
  const r = await fetch(`${API}/oauth/token`, {
    method: "POST",
    signal: AbortSignal.timeout(TIEMPO),
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ ...parametros, client_id: process.env.NEXT_PUBLIC_OURA_CLIENT_ID ?? "", client_secret: process.env.OURA_CLIENT_SECRET ?? "" }),
  });
  if (!r.ok) {
    console.error(`[oura] token respondió ${r.status}: ${(await r.text()).slice(0, 200)}`);
    return null;
  }
  const t = (await r.json()) as { access_token?: string; refresh_token?: string; expires_in?: number };
  if (!t.access_token || !t.refresh_token) return null;
  return { acceso: t.access_token, renovar: t.refresh_token, vence: Date.now() + (t.expires_in ?? 86_400) * 1000 };
}

/** Cambia el código que devuelve Oura por las llaves de acceso (cifradas). */
export async function conectar(uid: string, codigo: string, redirectUri: string): Promise<{ cifrado: string } | FallaOura> {
  if (sandbox() && codigo === "sandbox") return { cifrado: cifrar({ v: 1, uid, acceso: "sandbox", renovar: "sandbox", vence: Date.now() + 864e5 * 365, sandbox: true }) };
  const t = await pedirToken({ grant_type: "authorization_code", code: codigo, redirect_uri: redirectUri });
  if (!t) return { status: 400, error: "Oura no aceptó la conexión. Intenta conectar de nuevo." };
  return { cifrado: cifrar({ v: 1, uid, ...t }) };
}

async function renovarSiVence(l: Llaves, forzar = false): Promise<Llaves | null> {
  if (l.sandbox || (!forzar && l.vence - Date.now() > 120_000)) return l;
  // Oura entrega una llave de renovación nueva cada vez: la anterior deja de servir.
  const t = await pedirToken({ grant_type: "refresh_token", refresh_token: l.renovar });
  return t ? { ...l, ...t } : null;
}

async function coleccion<T>(l: Llaves, nombre: string, desde: string, hasta: string): Promise<T[] | number> {
  const base = `${API}/v2/${l.sandbox ? "sandbox/" : ""}usercollection/${nombre}`;
  const todo: T[] = [];
  let siguiente: string | null = null;
  for (let pagina = 0; pagina < 10; pagina++) {
    const q = new URLSearchParams({ start_date: desde, end_date: hasta });
    if (siguiente) q.set("next_token", siguiente);
    const r = await fetch(`${base}?${q}`, { headers: { authorization: `Bearer ${l.acceso}` }, signal: AbortSignal.timeout(TIEMPO) });
    if (!r.ok) return r.status;
    const j = (await r.json()) as { data?: T[]; next_token?: string | null };
    todo.push(...(j.data ?? []));
    siguiente = j.next_token ?? null;
    if (!siguiente) break;
  }
  return todo;
}

/** Lee los resúmenes diarios entre dos fechas (AAAA-MM-DD). Si renovó las llaves, devuelve también las nuevas. */
export async function sincronizar(uid: string, cifrado: string, desde: string, hasta: string): Promise<{ dias: Record<string, DatosReloj>; cifrado?: string } | FallaOura> {
  const original = descifrar(cifrado, uid);
  if (!original) return { status: 401, error: "Vuelve a conectar tu anillo Oura.", reconectar: true };
  let l = await renovarSiVence(original);
  if (!l) return { status: 401, error: "Tu permiso de Oura venció o lo retiraste. Vuelve a conectar tu anillo.", reconectar: true };

  const leer = () =>
    Promise.all([
      coleccion<RespuestasOura["actividad"][number]>(l!, "daily_activity", desde, hasta),
      coleccion<RespuestasOura["sueno"][number]>(l!, "sleep", desde, hasta),
      coleccion<RespuestasOura["recuperacion"][number]>(l!, "daily_readiness", desde, hasta),
      coleccion<RespuestasOura["entrenos"][number]>(l!, "workout", desde, hasta),
    ]);
  let res = await leer();
  // Llave rechazada antes de su vencimiento: se renueva una vez y se reintenta.
  if (res.some((x) => x === 401)) {
    l = await renovarSiVence(l, true);
    if (!l) return { status: 401, error: "Tu permiso de Oura venció o lo retiraste. Vuelve a conectar tu anillo.", reconectar: true };
    res = await leer();
  }
  const falla = res.find((x): x is number => typeof x === "number");
  if (falla) {
    console.error(`[oura] datos respondió ${falla}`);
    // Si ya se renovaron las llaves, se devuelven con el error: la anterior dejó de servir.
    const nuevas = l === original ? {} : { cifrado: cifrar(l) };
    if (falla === 401) return { status: 401, error: "Tu permiso de Oura venció o lo retiraste. Vuelve a conectar tu anillo.", reconectar: true };
    if (falla === 403) return { status: 403, error: "Oura no permite leer tus datos. Revisa que tu membresía de Oura esté activa y que diste permiso a EleviaMD.", ...nuevas };
    if (falla === 429) return { status: 503, error: "Oura está recibiendo muchas solicitudes. Intenta de nuevo en unos minutos.", ...nuevas };
    return { status: 502, error: "Oura no respondió bien. Intenta de nuevo más tarde.", ...nuevas };
  }
  const [actividad, sueno, recuperacion, entrenos] = res as [RespuestasOura["actividad"], RespuestasOura["sueno"], RespuestasOura["recuperacion"], RespuestasOura["entrenos"]];
  const dias = normalizarOura({ actividad, sueno, recuperacion, entrenos });
  return l === original ? { dias } : { dias, cifrado: cifrar(l) };
}

/** Retira el permiso en Oura (si Oura no responde, la conexión igual se borra de la cuenta). */
export async function desconectar(uid: string, cifrado: string): Promise<void> {
  let l = descifrar(cifrado, uid);
  if (!l || l.sandbox) return;
  // Con la llave vencida, primero se renueva: revocar la llave de acceso también invalida la de renovación.
  l = (await renovarSiVence(l)) ?? l;
  await fetch(`${API}/oauth/revoke`, {
    method: "POST",
    signal: AbortSignal.timeout(TIEMPO),
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ access_token: l.acceso }),
  }).catch(() => {});
}
