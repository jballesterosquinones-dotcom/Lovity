import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { usuarioDeSesion } from "@/lib/ia-servidor";

/**
 * Acceso del servidor al módulo de marketing: solo integrantes activos con rol Marketing o Dirección.
 * Devuelve un cliente con la llave de servicio para leer campañas y guardar piezas en nombre de esa persona.
 */
export async function accesoMarketing(request: Request): Promise<{ uid: string; admin: SupabaseClient } | Response> {
  const uid = await usuarioDeSesion(request);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const servicio = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!uid) return Response.json({ error: "Sesión no válida." }, { status: 401 });
  if (!url || !servicio) return Response.json({ error: "El servidor no está configurado." }, { status: 503 });
  const admin = createClient(url, servicio, { auth: { persistSession: false } });
  const { data } = await admin.from("equipo").select("rol").eq("user_id", uid).eq("activo", true).maybeSingle<{ rol: string }>();
  if (data?.rol !== "marketing" && data?.rol !== "direccion") return Response.json({ error: "Solo Marketing y Dirección usan el estudio creativo." }, { status: 403 });
  return { uid, admin };
}

const URL_INTERACCIONES = "https://generativelanguage.googleapis.com/v1beta/interactions";
const MODELOS_IMAGEN = [process.env.GEMINI_MODELO_IMAGEN ?? "gemini-nano-banana-2.1", "gemini-3.1-flash-image"];

type Bloque = { type?: string; data?: string; mime_type?: string };
type RespuestaImagen = { output_image?: Bloque; steps?: { type?: string; content?: Bloque[] }[] };

/** Genera una imagen (JPEG en base64) con la familia Nano Banana por la Interactions API; prueba un modelo de respaldo. */
export async function generarImagen(instruccion: string, proporcion: string): Promise<{ datos: string; mime: string; modelo: string } | { error: string; status: number }> {
  const clave = process.env.GEMINI_API_KEY;
  if (!clave) return { status: 503, error: "La IA no está configurada." };
  let falla = { status: 502, error: "La IA no pudo crear la imagen." };
  for (const modelo of MODELOS_IMAGEN) {
    const control = new AbortController();
    const tiempo = setTimeout(() => control.abort(), 40_000);
    try {
      const r = await fetch(URL_INTERACCIONES, {
        method: "POST",
        signal: control.signal,
        headers: { "x-goog-api-key": clave, "content-type": "application/json" },
        body: JSON.stringify({ model: modelo, input: [{ type: "text", text: instruccion }], response_format: { type: "image", mime_type: "image/jpeg", aspect_ratio: proporcion, image_size: "1K" } }),
      });
      if (!r.ok) {
        const cuerpo = (await r.text()).slice(0, 300);
        console.error(`[imagen-marketing] ${modelo} respondió ${r.status}: ${cuerpo}`);
        // La cuenta gratuita de Gemini no incluye modelos de imagen (límite 0): hace falta activar la facturación.
        if (r.status === 429 && /free tier/i.test(cuerpo)) falla = { status: 402, error: "Crear imágenes requiere activar la facturación de Gemini en Google AI Studio (la cuenta gratuita no incluye imágenes). Mientras tanto, puedes aprobar y descargar la pieza con el fondo burdeos de la marca." };
        else if (r.status === 429 || r.status === 503) falla = { status: 503, error: "La IA está muy solicitada en este momento. Intenta de nuevo en un minuto." };
        continue;
      }
      const j = (await r.json()) as RespuestaImagen;
      const bloque = j.output_image?.data ? j.output_image : (j.steps ?? []).flatMap((s) => s.content ?? []).findLast((b) => b.type === "image" && b.data);
      if (bloque?.data) return { datos: bloque.data, mime: bloque.mime_type ?? "image/jpeg", modelo };
      console.error(`[imagen-marketing] ${modelo}: respuesta sin imagen`);
    } catch {
      falla = { status: 504, error: "La IA tardó demasiado en crear la imagen." };
    } finally {
      clearTimeout(tiempo);
    }
  }
  return falla;
}
