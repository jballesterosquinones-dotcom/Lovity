"use client";

import { prepararImagen } from "@/lib/composicion";
import { cliente } from "@/lib/nube";
import { guardarMedida, guardarMediciones, leerDatos } from "@/lib/store";

/**
 * Evolución del paciente: capturas que hace el especialista en consulta (estudios y medidas), fotos de seguimiento
 * (las sube el paciente o su especialista) y la importación de esas capturas a la app del paciente.
 */

export type Captura = {
  id: string;
  paciente_id: string;
  autor_id: string | null;
  tipo: "laboratorio" | "medida";
  fecha: string;
  datos: Record<string, number>;
  nota: string;
  creado: string;
};

export type VistaFoto = "frente" | "perfil" | "espalda" | "otra";
export type FotoSeguimiento = { id: string; paciente_id: string; autor_id: string | null; fecha: string; vista: VistaFoto; nota: string; ruta: string; creado: string; peso_kg?: number | null; url?: string };
export const NOMBRE_VISTA: Record<VistaFoto, string> = { frente: "Frente", perfil: "Perfil", espalda: "Espalda", otra: "Otra" };

function datos<T>(r: { data: T | null; error: { message: string } | null }): T {
  if (r.error) throw r.error;
  return r.data as T;
}

// ---------------------------------------------------------------- Capturas del especialista

export async function capturasDe(pacienteId: string): Promise<Captura[]> {
  return datos(await cliente().from("capturas_clinicas").select("*").eq("paciente_id", pacienteId).order("fecha")) ?? [];
}

export async function guardarCaptura(c: { pacienteId: string; tipo: Captura["tipo"]; fecha: string; datos: Record<string, number>; nota?: string }) {
  const { data: u } = await cliente().auth.getUser();
  datos(await cliente().from("capturas_clinicas").insert({ paciente_id: c.pacienteId, autor_id: u.user?.id, tipo: c.tipo, fecha: c.fecha, datos: c.datos, nota: c.nota ?? "" }));
}

export async function borrarCaptura(id: string) {
  datos(await cliente().from("capturas_clinicas").delete().eq("id", id));
}

/**
 * En la app del paciente: suma a sus datos los estudios y medidas que capturó su especialista y que aún no tiene.
 * No pisa lo que el paciente ya capturó para la misma fecha. Devuelve cuántos datos agregó.
 */
export async function importarCapturasClinicas(): Promise<number> {
  const { data: u } = await cliente().auth.getUser();
  if (!u.user) return 0;
  const capturas = await capturasDe(u.user.id).catch(() => []);
  if (!capturas.length) return 0;
  const actuales = leerDatos();
  const tengo = new Set(actuales.mediciones.map((m) => `${m.fecha}|${m.clave}`));
  let agregados = 0;
  for (const c of capturas) {
    if (c.tipo === "laboratorio") {
      const nuevos = Object.fromEntries(Object.entries(c.datos).filter(([k, v]) => Number.isFinite(v) && !tengo.has(`${c.fecha}|${k}`)));
      if (Object.keys(nuevos).length) {
        guardarMediciones(c.fecha, nuevos);
        agregados += Object.keys(nuevos).length;
      }
    } else {
      const previa = (actuales.registro?.medidas ?? []).find((m) => m.fecha === c.fecha);
      const m: { fecha: string; pesoKg?: number; cinturaCm?: number } = { fecha: c.fecha };
      if (Number.isFinite(c.datos.pesoKg) && previa?.pesoKg === undefined) m.pesoKg = c.datos.pesoKg;
      if (Number.isFinite(c.datos.cinturaCm) && previa?.cinturaCm === undefined) m.cinturaCm = c.datos.cinturaCm;
      if (m.pesoKg !== undefined || m.cinturaCm !== undefined) {
        guardarMedida(m);
        agregados++;
      }
    }
  }
  return agregados;
}

// ---------------------------------------------------------------- Fotos de seguimiento

export async function fotosDe(pacienteId: string): Promise<FotoSeguimiento[]> {
  const filas = (datos(await cliente().from("fotos_seguimiento").select("*").eq("paciente_id", pacienteId).order("fecha")) ?? []) as FotoSeguimiento[];
  if (filas.length) {
    const { data } = await cliente().storage.from("cuerpo").createSignedUrls(filas.map((f) => f.ruta), 3600);
    const url = new Map((data ?? []).map((f) => [f.path, f.signedUrl]));
    for (const f of filas) f.url = url.get(f.ruta) ?? undefined;
  }
  return filas;
}

/** Sube una foto de seguimiento (se reduce a JPEG en el dispositivo) a la carpeta privada del paciente. */
export async function subirFoto(f: { pacienteId: string; archivo: File; fecha: string; vista: VistaFoto; nota?: string; pesoKg?: number | null }) {
  const id = crypto.randomUUID();
  const ruta = `${f.pacienteId}/seguimiento/${id}.jpg`;
  const { blob } = await prepararImagen(f.archivo, 1600);
  const r = await cliente().storage.from("cuerpo").upload(ruta, blob, { contentType: "image/jpeg" });
  if (r.error) throw r.error;
  const { data: u } = await cliente().auth.getUser();
  const peso = f.pesoKg && f.pesoKg >= 20 && f.pesoKg <= 400 ? Math.round(f.pesoKg * 10) / 10 : null;
  const ins = await cliente().from("fotos_seguimiento").insert({ id, paciente_id: f.pacienteId, autor_id: u.user?.id, fecha: f.fecha, vista: f.vista, nota: f.nota ?? "", ruta, peso_kg: peso });
  if (ins.error) {
    await cliente().storage.from("cuerpo").remove([ruta]);
    throw ins.error;
  }
  // Si la sube el propio paciente, ese peso también entra a su historial (sin pisar uno que ya tenga ese día).
  if (peso && u.user?.id === f.pacienteId && !(leerDatos().registro?.medidas ?? []).some((m) => m.fecha === f.fecha && m.pesoKg !== undefined)) {
    guardarMedida({ fecha: f.fecha, pesoKg: peso });
  }
}

export async function borrarFoto(f: FotoSeguimiento) {
  await cliente().storage.from("cuerpo").remove([f.ruta]);
  datos(await cliente().from("fotos_seguimiento").delete().eq("id", f.id));
}
