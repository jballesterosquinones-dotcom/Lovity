import { dentroDelLimite } from "@/lib/ia-servidor";
import { revisarTexto } from "@/lib/marketing-reglas";
import { accesoMarketing, generarImagen } from "@/lib/marketing-servidor";

/**
 * Estudio creativo: crea la imagen de FONDO de una pieza con la familia Nano Banana. La IA solo pone la escena;
 * logotipo, textos, precio y pie legal se colocan encima con código para que salgan exactos. Nunca personas generadas.
 */

export const maxDuration = 60;

const ESTILO = `Fotografía publicitaria de lujo para una clínica médica digital mexicana llamada EleviaMD. Estética editorial, serena y sofisticada, luz natural suave, profundidad de campo, composición minimalista con amplio espacio libre para colocar texto encima (sobre todo en la mitad inferior). Paleta: burdeos profundo (#4b0d1a), dorado champaña (#c8a165) y marfil (#f2f1ec).
Reglas estrictas: no incluyas personas, cuerpos, rostros ni manos; no incluyas texto, letras, números, logotipos ni marcas de agua; no incluyas básculas, cintas métricas, jeringas, agujas, plumas de insulina, pastillas, frascos de medicamento, comida chatarra ni nada que sugiera antes y después.`;

type Pieza = { id: string; escena: string; formato: string; estado: string };

export async function POST(request: Request) {
  const acceso = await accesoMarketing(request);
  if (acceso instanceof Response) return acceso;
  const { uid, admin } = acceso;
  if (!dentroDelLimite(`marketing-imagen:${uid}`, 40)) return Response.json({ error: "Llegaste al límite de imágenes por hora. Intenta más tarde." }, { status: 429 });

  const b = (await request.json().catch(() => ({}))) as { pieza_id?: unknown };
  if (typeof b.pieza_id !== "string") return Response.json({ error: "Falta la pieza." }, { status: 400 });
  const { data: p } = await admin.from("marketing_piezas").select("id, escena, formato, estado").eq("id", b.pieza_id).maybeSingle<Pieza>();
  if (!p) return Response.json({ error: "No encontramos la pieza." }, { status: 404 });
  if (p.estado === "aprobada") return Response.json({ error: "La pieza ya está aprobada; crea una nueva para cambiar la imagen." }, { status: 409 });
  if (revisarTexto(p.escena).some((h) => h.nivel === "bloquea")) return Response.json({ error: "La escena incumple las reglas de contenido; edítala antes de crear la imagen." }, { status: 422 });

  const imagen = await generarImagen(`${ESTILO}\n\nEscena: ${p.escena || "consultorio elegante con luz natural, mármol marfil, lino y una planta"}`, p.formato);
  if ("error" in imagen) return Response.json({ error: imagen.error }, { status: imagen.status });

  const ruta = `piezas/${p.id}-${Date.now()}.jpg`;
  const { error } = await admin.storage.from("marketing").upload(ruta, Buffer.from(imagen.datos, "base64"), { contentType: imagen.mime, upsert: true });
  if (error) {
    console.error("marketing-imagen subir", error.message);
    return Response.json({ error: "No se pudo guardar la imagen." }, { status: 500 });
  }
  await admin.from("marketing_piezas").update({ imagen: ruta, modelo_imagen: imagen.modelo }).eq("id", p.id);
  return Response.json({ imagen: ruta, modelo: imagen.modelo });
}
