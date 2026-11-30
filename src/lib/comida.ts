import { cliente, tokenDeSesion } from "@/lib/nube";

/** Análisis de comida por foto: tipos compartidos con /api/comida y funciones del cliente. */

export type Nutrientes = { calorias: number; proteina_g: number; carbohidratos_g: number; grasa_g: number; fibra_g: number; azucar_g: number };
export type AnalisisComida = {
  platillo: string;
  confianza: "alta" | "media" | "baja";
  alimentos: (Nutrientes & { nombre: string; porcion: string; gramos: number })[];
  totales: Nutrientes;
  sodio_mg: number;
  grasa_saturada_g: number;
  indice_glucemico: "bajo" | "medio" | "alto";
  semaforo: "verde" | "amarillo" | "rojo";
  comentario: string;
  sugerencias: string[];
};
export type RegistroComida = { id: string; foto: string | null; nota: string; resultado: AnalisisComida; creado: string; url?: string };

/** Reduce la foto en el dispositivo (JPEG): una versión para analizar y una miniatura para el historial. */
export async function prepararFoto(origen: Blob | HTMLVideoElement): Promise<{ foto: string; miniatura: string; vista: string }> {
  const fuente: CanvasImageSource & { width?: number } =
    origen instanceof Blob ? await createImageBitmap(origen, { imageOrientation: "from-image" }) : origen;
  const ancho = origen instanceof HTMLVideoElement ? origen.videoWidth : (fuente as ImageBitmap).width;
  const alto = origen instanceof HTMLVideoElement ? origen.videoHeight : (fuente as ImageBitmap).height;
  const reducir = (lado: number, calidad: number) => {
    const escala = Math.min(1, lado / Math.max(ancho, alto));
    const lienzo = document.createElement("canvas");
    lienzo.width = Math.round(ancho * escala);
    lienzo.height = Math.round(alto * escala);
    lienzo.getContext("2d")!.drawImage(fuente, 0, 0, lienzo.width, lienzo.height);
    return lienzo.toDataURL("image/jpeg", calidad);
  };
  const vista = reducir(1024, 0.82);
  const miniatura = reducir(360, 0.72);
  return { foto: vista.split(",")[1], miniatura: miniatura.split(",")[1], vista };
}

export class SinPlan extends Error {}

export async function analizarFoto(foto: string, miniatura: string, nota: string): Promise<RegistroComida> {
  const token = await tokenDeSesion();
  if (!token) throw new Error("Inicia sesión para analizar tu comida.");
  const r = await fetch("/api/comida", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: JSON.stringify({ foto, miniatura, nota }) }).catch(() => null);
  if (!r) throw new Error("Sin conexión. Revisa tu internet e intenta de nuevo.");
  const datos = (await r.json().catch(() => ({}))) as { id?: string; analisis?: AnalisisComida; foto?: string | null; error?: string; plan?: boolean };
  if (r.status === 403 && datos.plan === false) throw new SinPlan(datos.error);
  if (!r.ok || !datos.analisis || !datos.id) throw new Error(datos.error ?? "No se pudo analizar la foto.");
  return { id: datos.id, foto: datos.foto ?? null, nota, resultado: datos.analisis, creado: new Date().toISOString() };
}

export async function historialComida(limite = 30): Promise<RegistroComida[]> {
  const { data, error } = await cliente().from("analisis_comida").select("id, foto, nota, resultado, creado").order("creado", { ascending: false }).limit(limite);
  if (error) throw error;
  const filas = (data ?? []) as RegistroComida[];
  const rutas = filas.map((f) => f.foto).filter((x): x is string => !!x);
  if (rutas.length) {
    const { data: firmadas } = await cliente().storage.from("comidas").createSignedUrls(rutas, 3600);
    const porRuta = new Map((firmadas ?? []).map((f) => [f.path, f.signedUrl]));
    for (const f of filas) if (f.foto) f.url = porRuta.get(f.foto) ?? undefined;
  }
  return filas;
}

export async function borrarAnalisis(r: RegistroComida) {
  if (r.foto) await cliente().storage.from("comidas").remove([r.foto]);
  const { error } = await cliente().from("analisis_comida").delete().eq("id", r.id);
  if (error) throw error;
}

/** Escala los nutrientes cuando la persona dice que comió más o menos de lo que se ve. */
export const escalar = (n: Nutrientes, f: number): Nutrientes =>
  Object.fromEntries(Object.entries(n).map(([k, v]) => [k, Math.round(v * f * 10) / 10])) as Nutrientes;
