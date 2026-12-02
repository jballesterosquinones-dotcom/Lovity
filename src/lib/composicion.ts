import type { Calidad, Composicion, Medidas } from "@/lib/escaneo-corporal";
import type { DatosInBody } from "@/lib/inbody";
import { cliente, tokenDeSesion } from "@/lib/nube";

/** Historial de composición corporal (escaneos con foto, capturas manuales y básculas de bioimpedancia). */

export type FuenteEscaneo = "foto" | "manual" | "bioimpedancia";
export type Escaneo = {
  id: string;
  paciente_id: string;
  autor: string | null;
  fuente: FuenteEscaneo;
  fecha: string;
  talla_cm: number;
  peso_kg: number;
  medidas: Partial<Medidas>;
  composicion: Partial<Composicion> & { grasa_visceral?: number | null; inbody?: DatosInBody };
  calidad: Calidad | null;
  fotos: { frente?: string; perfil?: string } | null;
  calibracion: number;
  nota: string;
  urls?: { frente?: string; perfil?: string };
};
export const FUENTE: Record<FuenteEscaneo, string> = { foto: "Escaneo con foto", manual: "Medición con cinta", bioimpedancia: "Báscula de bioimpedancia" };

export async function escaneosDe(pacienteId: string): Promise<Escaneo[]> {
  const r = await cliente().from("escaneos_corporales").select("*").eq("paciente_id", pacienteId).order("fecha", { ascending: false });
  if (r.error) throw r.error;
  const filas = (r.data as Escaneo[]).map((e) => ({ ...e, talla_cm: Number(e.talla_cm), peso_kg: Number(e.peso_kg), calibracion: Number(e.calibracion) }));
  const rutas = filas.flatMap((e) => [e.fotos?.frente, e.fotos?.perfil]).filter((x): x is string => !!x);
  if (rutas.length) {
    const { data } = await cliente().storage.from("cuerpo").createSignedUrls(rutas, 3600);
    const url = new Map((data ?? []).map((f) => [f.path, f.signedUrl]));
    for (const e of filas) e.urls = { frente: e.fotos?.frente ? url.get(e.fotos.frente) ?? undefined : undefined, perfil: e.fotos?.perfil ? url.get(e.fotos.perfil) ?? undefined : undefined };
  }
  return filas;
}

/** Guarda un escaneo; con fotos, primero las sube a la carpeta privada del paciente. */
export async function guardarEscaneo(e: { pacienteId: string; fuente: FuenteEscaneo; talla: number; peso: number; medidas: Partial<Medidas>; composicion: Escaneo["composicion"]; calidad?: Calidad | null; fotos?: { frente: Blob; perfil: Blob } | null; calibracion?: number; nota?: string; fecha?: string }) {
  const id = crypto.randomUUID();
  let fotos: Escaneo["fotos"] = null;
  if (e.fotos) {
    const base = `${e.pacienteId}/${id}`;
    const subir = async (nombre: string, b: Blob) => {
      const r = await cliente().storage.from("cuerpo").upload(`${base}/${nombre}.jpg`, b, { contentType: "image/jpeg" });
      if (r.error) throw r.error;
      return `${base}/${nombre}.jpg`;
    };
    fotos = { frente: await subir("frente", e.fotos.frente), perfil: await subir("perfil", e.fotos.perfil) };
  }
  const { data: u } = await cliente().auth.getUser();
  const r = await cliente()
    .from("escaneos_corporales")
    .insert({ id, paciente_id: e.pacienteId, autor: u.user?.id, fuente: e.fuente, talla_cm: e.talla, peso_kg: e.peso, medidas: e.medidas, composicion: e.composicion, calidad: e.calidad ?? null, fotos, calibracion: e.calibracion ?? 1, nota: e.nota ?? "", ...(e.fecha ? { fecha: `${e.fecha}T12:00:00` } : {}) });
  if (r.error) throw r.error;
  return id;
}

export async function borrarEscaneo(e: Escaneo) {
  const rutas = [e.fotos?.frente, e.fotos?.perfil].filter((x): x is string => !!x);
  if (rutas.length) await cliente().storage.from("cuerpo").remove(rutas);
  const r = await cliente().from("escaneos_corporales").delete().eq("id", e.id);
  if (r.error) throw r.error;
}

/** Factor de calibración vigente (del último escaneo calibrado con cinta). */
export const calibracionVigente = (lista: Escaneo[]) => lista.find((e) => e.fuente === "foto" && e.calibracion !== 1)?.calibracion ?? 1;

/** Reduce una imagen a JPEG (lado mayor `lado`) y la devuelve como lienzo y archivo. */
export async function prepararImagen(origen: Blob | HTMLVideoElement, lado = 1280): Promise<{ lienzo: HTMLCanvasElement; blob: Blob; url: string }> {
  const fuente = origen instanceof Blob ? await createImageBitmap(origen, { imageOrientation: "from-image" }) : origen;
  const w = origen instanceof HTMLVideoElement ? origen.videoWidth : (fuente as ImageBitmap).width;
  const h = origen instanceof HTMLVideoElement ? origen.videoHeight : (fuente as ImageBitmap).height;
  const k = Math.min(1, lado / Math.max(w, h));
  const lienzo = document.createElement("canvas");
  lienzo.width = Math.round(w * k);
  lienzo.height = Math.round(h * k);
  lienzo.getContext("2d")!.drawImage(fuente, 0, 0, lienzo.width, lienzo.height);
  const blob = await new Promise<Blob>((ok, mal) => lienzo.toBlob((b) => (b ? ok(b) : mal(new Error("No se pudo leer la foto."))), "image/jpeg", 0.85));
  return { lienzo, blob, url: URL.createObjectURL(blob) };
}

// ---------------------------------------------------------------- Lectura de reportes de bioimpedancia

export type LecturaReporte = { equipo: string | null; fecha: string | null; sexo: "F" | "M" | null; estatura: number | null; peso: number | null; valores: Record<string, number>; rangos: Record<string, [number, number]> };

/** Convierte una foto o la primera página de un PDF en JPEG (base64, sin prefijo) del tamaño justo para leerse bien. */
async function aImagen(archivo: File): Promise<string> {
  let lienzo: HTMLCanvasElement;
  if (archivo.type === "application/pdf" || archivo.name.toLowerCase().endsWith(".pdf")) {
    const pdfjs = await import("pdfjs-dist");
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
    const pdf = await pdfjs.getDocument({ data: new Uint8Array(await archivo.arrayBuffer()) }).promise;
    const pagina = await pdf.getPage(1);
    const base = pagina.getViewport({ scale: 1 });
    const viewport = pagina.getViewport({ scale: Math.min(3, 2000 / Math.max(base.width, base.height)) });
    lienzo = document.createElement("canvas");
    lienzo.width = Math.round(viewport.width);
    lienzo.height = Math.round(viewport.height);
    const ctx = lienzo.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, lienzo.width, lienzo.height);
    await pagina.render({ canvasContext: ctx, viewport, canvas: lienzo }).promise;
  } else {
    lienzo = (await prepararImagen(archivo, 2000)).lienzo;
  }
  return lienzo.toDataURL("image/jpeg", 0.85).split(",")[1];
}

/** Lee con la IA el reporte de una báscula de bioimpedancia (foto o PDF). No guarda nada: la persona revisa antes. */
export async function leerReporte(archivo: File): Promise<LecturaReporte> {
  const imagen = await aImagen(archivo);
  const token = await tokenDeSesion();
  if (!token) throw new Error("Inicia sesión para leer tu reporte.");
  const r = await fetch("/api/composicion/leer", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: JSON.stringify({ imagen }) }).catch(() => null);
  if (!r) throw new Error("Sin conexión. Revisa tu internet e intenta de nuevo.");
  const datos = (await r.json().catch(() => ({}))) as LecturaReporte & { error?: string };
  if (!r.ok) throw new Error(datos.error ?? "No se pudo leer el reporte.");
  return datos;
}
