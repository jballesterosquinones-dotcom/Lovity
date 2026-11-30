import { dentroDelLimite, pedirJSON } from "@/lib/ia-servidor";
import { revisarTexto, type Hallazgo } from "@/lib/marketing-reglas";
import { accesoMarketing } from "@/lib/marketing-servidor";

/**
 * Revisión visual de un diseño propio: la IA mira la foto, las diapositivas o cuadros del video (en una sola hoja) y
 * señala lo que la ley o las redes no permiten. El texto que aparece dentro de la imagen pasa además por el verificador
 * de reglas. El resultado reemplaza la verificación de la pieza; la aprobación sigue siendo de una persona.
 */

export const maxDuration = 60;

const INSTRUCCIONES = `Eres el revisor de cumplimiento publicitario de EleviaMD, clínica digital de lujo en México (telemedicina, control de peso, diabetes, bienestar y belleza). Recibes una hoja con la imagen de un anuncio, las diapositivas de un carrusel o cuadros de un video, y sus textos.

Revisa SOLO lo que se ve y marca cada problema con su nivel:
"bloquea" (no se puede publicar):
- Imágenes de antes y después, o comparaciones de cuerpos.
- Cuerpos en ropa interior o con poca ropa enfocados en el abdomen, la cintura o la piel; acercamientos a grasa corporal, pellizcos de piel, cintas métricas sobre el cuerpo.
- Básculas, cintas métricas, jeringas, agujas, plumas de insulina, frascos, cajas o nombres de medicamentos (Ozempic, Wegovy, Mounjaro, semaglutida, tirzepatida) o de péptidos.
- Texto en la imagen que prometa resultados (kilos, curación, "garantizado"), que le diga a la persona que tiene una condición, o que diga "aprobado por COFEPRIS".
- Menores de edad.
- Personas que parezcan pacientes reales mostrando resultados.
"advierte" (revisar antes de publicar):
- Mucho texto encima de la imagen (más de una cuarta parte).
- Logotipo de EleviaMD ausente o deformado.
- Calidad baja, imagen borrosa o recortada.
- Colores o estilo muy alejados de la marca (burdeos, dorado champaña, marfil; estética elegante y serena).
- Batas, consultorios o personas que puedan confundirse con un médico real sin serlo.

En "texto_visible" transcribe todo el texto que aparece dentro de la imagen o los cuadros. Si no hay problemas, deja "hallazgos" vacío. Responde en español.`;

const ESQUEMA = {
  type: "OBJECT",
  properties: {
    texto_visible: { type: "STRING" },
    hallazgos: {
      type: "ARRAY",
      items: { type: "OBJECT", properties: { nivel: { type: "STRING", enum: ["bloquea", "advierte"] }, regla: { type: "STRING" }, detalle: { type: "STRING" } }, required: ["nivel", "regla", "detalle"] },
    },
  },
  required: ["texto_visible", "hallazgos"],
};

type Pieza = { id: string; tipo: string; titular: string; texto: string; llamado: string; estado: string };

export async function POST(request: Request) {
  const acceso = await accesoMarketing(request);
  if (acceso instanceof Response) return acceso;
  const { uid, admin } = acceso;
  if (!dentroDelLimite(`marketing-revisar:${uid}`, 40)) return Response.json({ error: "Llegaste al límite de revisiones por hora. Intenta más tarde." }, { status: 429 });

  const b = (await request.json().catch(() => ({}))) as { pieza_id?: unknown; imagen?: unknown };
  // La hoja llega ya reducida desde el navegador (máx. 1600 px); 4 MB en base64 es más que suficiente.
  if (typeof b.pieza_id !== "string" || typeof b.imagen !== "string" || b.imagen.length > 4_000_000) return Response.json({ error: "Falta la imagen para revisar." }, { status: 400 });
  const { data: p } = await admin.from("marketing_piezas").select("id, tipo, titular, texto, llamado, estado").eq("id", b.pieza_id).maybeSingle<Pieza>();
  if (!p) return Response.json({ error: "No encontramos la pieza." }, { status: 404 });
  if (p.estado === "aprobada") return Response.json({ error: "La pieza ya está aprobada." }, { status: 409 });

  const r = await pedirJSON<{ texto_visible: string; hallazgos: { nivel: string; regla: string; detalle: string }[] }>({
    etiqueta: "marketing-revisar",
    instrucciones: INSTRUCCIONES,
    temperatura: 0.2,
    entrada: { tipo: p.tipo === "video" ? "cuadros de un video o reel" : p.tipo === "carrusel" ? "diapositivas de un carrusel" : "imagen de anuncio", titular: p.titular, texto: p.texto, boton: p.llamado },
    imagen: { datos: b.imagen, mime: "image/jpeg" },
    esquema: ESQUEMA,
  });
  if (!("datos" in r)) return Response.json({ error: r.error }, { status: r.status });

  const enImagen = (r.datos.texto_visible ?? "").slice(0, 2000);
  const verificacion: Hallazgo[] = [
    ...revisarTexto(`${p.titular}\n${p.texto}\n${p.llamado}`),
    ...revisarTexto(enImagen).map((h) => ({ ...h, regla: `Texto en la imagen: ${h.regla}` })),
    ...(r.datos.hallazgos ?? [])
      .filter((h) => h.nivel === "bloquea" || h.nivel === "advierte")
      .slice(0, 10)
      .map((h) => ({ nivel: h.nivel as Hallazgo["nivel"], regla: `Imagen: ${(h.regla ?? "").slice(0, 160)}`, fragmento: (h.detalle ?? "").slice(0, 160) })),
  ];
  if (p.tipo === "video") verificacion.push({ nivel: "advierte", regla: "La IA revisó 6 cuadros del video: escucha el audio y revisa el resto antes de aprobar", fragmento: "" });

  await admin.from("marketing_piezas").update({ verificacion, modelo: r.modelo }).eq("id", p.id);
  return Response.json({ verificacion });
}
