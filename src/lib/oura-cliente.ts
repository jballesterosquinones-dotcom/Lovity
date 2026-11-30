"use client";

import { hoyISO } from "@/lib/calculos";
import { tokenDeSesion } from "@/lib/nube";
import { sumarDias, type ConexionDispositivo, type DatosReloj } from "@/lib/registro";
import { aplicarDatosReloj, guardarConexionOura, leerDatos } from "@/lib/store";

/** Conexión con el anillo Oura desde el navegador (todo pasa por /api/oura). */

// Solo se muestra si la aplicación de Oura está configurada (o en desarrollo, con los datos de ejemplo).
export const ouraDisponible = !!process.env.NEXT_PUBLIC_OURA_CLIENT_ID || process.env.NEXT_PUBLIC_OURA_SANDBOX === "1";

// Al conectar se leen 8 semanas (lo que muestra "Tu evolución"); después, desde unos días antes de la última lectura.
const DIAS_INICIALES = 56;
// Sincroniza sola al abrir Mi progreso si pasó al menos este tiempo.
const CADA = 30 * 60_000;

type Respuesta = { url?: string; cifrado?: string; dias?: Record<string, DatosReloj>; error?: string; reconectar?: boolean };

async function llamar(cuerpo: object): Promise<Respuesta> {
  const token = await tokenDeSesion();
  if (!token) return { error: "Inicia sesión para conectar tu anillo." };
  try {
    const r = await fetch("/api/oura", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify(cuerpo),
    });
    const j = (await r.json().catch(() => ({}))) as Respuesta;
    return r.ok ? j : { error: j.error ?? "No se pudo conectar con Oura.", reconectar: j.reconectar };
  } catch {
    return { error: "Sin conexión. Intenta de nuevo." };
  }
}

export const conexionOura = (): ConexionDispositivo | undefined => leerDatos().registro?.dispositivos?.oura;

/** Lleva a la persona a Oura para que dé su permiso. */
export async function iniciarConexionOura(): Promise<string | null> {
  const r = await llamar({ accion: "autorizar" });
  if (!r.url) return r.error ?? "No se pudo iniciar la conexión.";
  window.location.assign(r.url);
  return null;
}

/** Termina la conexión con el código que devolvió Oura y lee las últimas semanas. */
export async function terminarConexionOura(codigo: string, state: string): Promise<string | null> {
  const r = await llamar({ accion: "conectar", codigo, state });
  if (!r.cifrado) return r.error ?? "No se pudo conectar.";
  guardarConexionOura({ cifrado: r.cifrado, conectado: new Date().toISOString() });
  const s = await sincronizarOura({ forzar: true });
  return s.error ?? null;
}

let enCurso: Promise<{ error?: string; dias?: number }> | null = null;

/** Lee lo nuevo del anillo. Sin `forzar`, solo si pasó un rato desde la última lectura. */
export function sincronizarOura({ forzar = false } = {}): Promise<{ error?: string; dias?: number }> {
  const c = conexionOura();
  if (!c || c.reconectar) return Promise.resolve({});
  if (!forzar && c.ultima && Date.now() - Date.parse(c.ultima) < CADA) return Promise.resolve({});
  // Evita dos lecturas a la vez: Oura cambia la llave de renovación en cada uso.
  enCurso ??= (async () => {
    const hoy = hoyISO();
    const desde = c.ultima ? sumarDias(c.ultima.slice(0, 10) > hoy ? hoy : c.ultima.slice(0, 10), -3) : sumarDias(hoy, -DIAS_INICIALES);
    const r = await llamar({ accion: "sincronizar", cifrado: c.cifrado, desde, hasta: sumarDias(hoy, 1) });
    const actual = conexionOura();
    if (!actual) return {};
    if (!r.dias) {
      // Aunque falle, si el servidor renovó las llaves hay que quedarse con las nuevas.
      if (r.reconectar || r.cifrado) guardarConexionOura({ ...actual, cifrado: r.cifrado ?? actual.cifrado, ...(r.reconectar ? { reconectar: true } : {}) });
      return { error: r.error };
    }
    aplicarDatosReloj(r.dias, { ...actual, cifrado: r.cifrado ?? actual.cifrado, ultima: new Date().toISOString(), reconectar: undefined });
    return { dias: Object.keys(r.dias).length };
  })().finally(() => {
    enCurso = null;
  });
  return enCurso;
}

/** Retira el permiso en Oura y borra la conexión (los datos que ya se leyeron se conservan). */
export async function desconectarOura(): Promise<void> {
  const c = conexionOura();
  if (c) await llamar({ accion: "desconectar", cifrado: c.cifrado });
  guardarConexionOura(null);
}
