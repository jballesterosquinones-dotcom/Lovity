import { dentroDelLimite, pedirJSON, texto } from "@/lib/ia-servidor";
import { audienciaParaIA, limpiarAudiencia, LINEAS, OBJETIVOS, REDES, TIPOS_PIEZA, type Campana, type Red, type TipoPieza } from "@/lib/marketing-datos";
import { LIMITES, revisarTexto, type Hallazgo } from "@/lib/marketing-reglas";
import { accesoMarketing } from "@/lib/marketing-servidor";

/**
 * Estudio creativo: propone variantes de anuncio para una campaña y una red. La IA solo recibe el brief de la campaña
 * (nunca datos de pacientes). Cada variante pasa por el verificador de reglas y se guarda como borrador para que una
 * persona la apruebe; las que el verificador bloquea no se pueden aprobar.
 */

export const maxDuration = 60;

const FORMATOS = ["1:1", "4:5", "9:16", "16:9"] as const;

const INSTRUCCIONES = `Eres el redactor publicitario de EleviaMD, una clínica digital de lujo en México: telemedicina con médicos especialistas, programas de control de peso, de diabetes y prediabetes, bienestar y salud integral, con monitoreo desde una app. Tono: elegante, cálido, sereno, aspiracional y médico; español de México.

Escribe variantes de anuncio para la campaña que recibes. Cada variante debe ser una IDEA DISTINTA (ángulo diferente: autoridad médica, comodidad de la telemedicina, acompañamiento continuo, exclusividad y experiencia, ciencia y monitoreo, prevención y calidad de vida), no la misma frase reescrita.

Reglas legales OBLIGATORIAS (Ley General de Salud y su reglamento de publicidad, COFEPRIS, PROFECO y políticas de Meta, Google y TikTok):
- Anuncia el SERVICIO MÉDICO y el PROGRAMA, nunca un medicamento ni un producto. Prohibido nombrar medicamentos (semaglutida, tirzepatida, GLP-1, Ozempic, Wegovy, Mounjaro, metformina, insulina…) y péptidos (BPC-157, TB-500, GHK-Cu…) o la palabra "péptido".
- Nada de promesas: no "cura", "garantizado", "definitivo", "sin esfuerzo", "fácil", "sin dieta", ni kilos o tiempos ("baja 10 kg en 30 días").
- Nunca le digas a la persona que tiene una condición ni le preguntes por ella: prohibido "¿Tienes diabetes?", "tu sobrepeso", "tu glucosa". Habla en tercera persona o del programa: "para personas que viven con diabetes tipo 2".
- Nada de antes y después, ni de avergonzar el cuerpo (gordura, lonjas, panza), ni sorteos, ni testimonios inventados, ni "el mejor", ni "aprobado por COFEPRIS".
- Si mencionas un precio, di "al mes".
- Respeta los límites de caracteres que se indican; cuenta bien.
- Público: si recibes "publico", adapta vocabulario, referencias, escenarios y tono a su edad, nivel socioeconómico, estilo de vida, intereses y ciudad (p. ej. lugares y estilo de vida de esa ciudad), y responde a sus barreras (tiempo, precio, desconfianza). Las motivaciones de salud solo te dicen QUÉ programa y beneficio destacar: jamás le digas a la persona que tiene esa condición.
- Tipo "carrusel": "titular", "texto" y "llamado" son el texto que acompaña la publicación; además escribe de 3 a 5 "diapositivas" que cuenten una historia (gancho, beneficio, cómo funciona, confianza médica, invitación), cada una con titular de máximo 40 caracteres y texto de máximo 110.
- Tipo "video": escribe un "guion" de 4 a 6 tomas para un reel vertical de 15 a 30 segundos (gancho en los primeros 2 segundos), con segundos, escena (qué se ve: ambientes, objetos, manos o personas reales vestidas de forma profesional, nunca cuerpos ni antes y después), texto en pantalla (corto) y voz en off. "escena" es la imagen de portada.
- Tipo "imagen": deja "diapositivas" y "guion" vacíos.
- "escena": describe en español la imagen de FONDO para la pieza: un ambiente o bodegón de lujo sereno (consultorio elegante, luz natural, mármol, lino, plantas, objetos de bienestar, texturas marfil, burdeos y dorado). PROHIBIDO en la escena: cuerpos, personas sin ropa, pacientes, antes y después, básculas, cintas métricas, jeringas, plumas de insulina, frascos de medicamento, comida chatarra, texto o letras.`;

const ESQUEMA = {
  type: "OBJECT",
  properties: {
    variantes: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          angulo: { type: "STRING" },
          titular: { type: "STRING" },
          texto: { type: "STRING" },
          llamado: { type: "STRING" },
          escena: { type: "STRING" },
          diapositivas: { type: "ARRAY", items: { type: "OBJECT", properties: { titular: { type: "STRING" }, texto: { type: "STRING" } }, required: ["titular", "texto"] } },
          guion: {
            type: "ARRAY",
            items: { type: "OBJECT", properties: { segundos: { type: "STRING" }, escena: { type: "STRING" }, en_pantalla: { type: "STRING" }, voz: { type: "STRING" } }, required: ["segundos", "escena", "en_pantalla", "voz"] },
          },
        },
        required: ["angulo", "titular", "texto", "llamado", "escena"],
      },
    },
  },
  required: ["variantes"],
};

type Variante = { angulo: string; titular: string; texto: string; llamado: string; escena: string; diapositivas?: { titular: string; texto: string }[]; guion?: { segundos: string; escena: string; en_pantalla: string; voz: string }[] };

export async function POST(request: Request) {
  const acceso = await accesoMarketing(request);
  if (acceso instanceof Response) return acceso;
  const { uid, admin } = acceso;
  if (!dentroDelLimite(`marketing-textos:${uid}`, 30)) return Response.json({ error: "Llegaste al límite de propuestas por hora. Intenta más tarde." }, { status: 429 });

  const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const red = (["meta", "google", "tiktok"] as Red[]).find((r) => r === b.red);
  const tipo = (Object.keys(TIPOS_PIEZA) as TipoPieza[]).find((t) => t === b.tipo) ?? "imagen";
  const formato = FORMATOS.find((f) => f === b.formato) ?? (red === "tiktok" || tipo === "video" ? "9:16" : "1:1");
  const cantidad = Math.min(6, Math.max(2, Number(b.cantidad) || 4));
  const indicacion = texto(b.indicacion, 300);
  if (!red || typeof b.campana_id !== "string") return Response.json({ error: "Elige campaña y red." }, { status: 400 });

  const { data: c } = await admin.from("marketing_campanas").select("*").eq("id", b.campana_id).maybeSingle<Campana>();
  if (!c) return Response.json({ error: "No encontramos la campaña." }, { status: 404 });
  const limites = LIMITES[red];
  const publico = limpiarAudiencia(c.audiencia);

  const respuesta = await pedirJSON<{ variantes: Variante[] }>({
    etiqueta: "marketing-textos",
    instrucciones: INSTRUCCIONES,
    temperatura: 1,
    larga: tipo !== "imagen",
    entrada: {
      campana: c.nombre,
      linea: LINEAS[c.linea],
      objetivo: OBJETIVOS[c.objetivo],
      red: REDES[red],
      tipo_de_pieza: tipo,
      segmento: c.segmento,
      publico: publico ? audienciaParaIA(publico) : undefined,
      ciudades: c.geografia,
      brief: c.brief,
      indicacion_adicional: indicacion || undefined,
      cantidad_de_variantes: cantidad,
      limites_de_caracteres: { titular: limites.titular, texto: limites.texto, llamado: 20 },
      planes: "Prueba gratuita de un mes · Control de peso y diabetes $3,900 al mes · Salud integral $5,900 al mes · Ambos incluyen 1 consulta al mes con nutrióloga, presencial o por telemedicina · Evaluación médica inicial gratuita",
    },
    esquema: ESQUEMA,
  });
  if (!("datos" in respuesta)) return Response.json({ error: respuesta.error }, { status: respuesta.status });

  const filas = (respuesta.datos.variantes ?? []).slice(0, cantidad).map((v) => {
    const pieza = { angulo: texto(v.angulo, 80), titular: texto(v.titular, 120).trim(), texto: texto(v.texto, 600).trim(), llamado: texto(v.llamado, 40).trim(), escena: texto(v.escena, 600).trim() };
    const diapositivas = tipo === "carrusel" ? (v.diapositivas ?? []).slice(0, 5).map((d) => ({ titular: texto(d.titular, 60).trim(), texto: texto(d.texto, 160).trim() })).filter((d) => d.titular) : [];
    const guion = tipo === "video" ? (v.guion ?? []).slice(0, 8).map((t) => ({ segundos: texto(t.segundos, 12), escena: texto(t.escena, 300).trim(), en_pantalla: texto(t.en_pantalla, 100).trim(), voz: texto(t.voz, 300).trim() })) : [];
    // Lo que se lee o se escucha en el anuncio pasa por el verificador; las escenas solo por las reglas graves.
    const leido = [pieza.titular, pieza.texto, pieza.llamado, ...diapositivas.flatMap((d) => [d.titular, d.texto]), ...guion.flatMap((t) => [t.en_pantalla, t.voz])].join("\n");
    const escenas = [pieza.escena, ...guion.map((t) => t.escena)].join("\n");
    const hallazgos: Hallazgo[] = [...revisarTexto(leido), ...revisarTexto(escenas).filter((h) => h.nivel === "bloquea").map((h) => ({ ...h, regla: `Escena: ${h.regla}` }))];
    if (pieza.titular.length > limites.titular) hallazgos.push({ nivel: "advierte", regla: `Titular de ${pieza.titular.length} caracteres; ${REDES[red]} muestra ${limites.titular}`, fragmento: pieza.titular });
    if (pieza.texto.length > limites.texto) hallazgos.push({ nivel: "advierte", regla: `Texto de ${pieza.texto.length} caracteres; ${REDES[red]} muestra ${limites.texto}`, fragmento: pieza.texto.slice(0, 60) });
    if (tipo === "video") hallazgos.push({ nivel: "advierte", regla: "Al grabar o editar el video, revisa que las tomas y el audio sigan el guion aprobado", fragmento: "" });
    return { ...pieza, campana_id: c.id, red, formato, tipo, contenido: tipo === "carrusel" ? { diapositivas } : tipo === "video" ? { guion } : {}, verificacion: hallazgos, modelo: respuesta.modelo, autor: uid };
  }).filter((p) => p.titular);

  if (!filas.length) return Response.json({ error: "La IA no propuso variantes. Intenta de nuevo." }, { status: 502 });
  const { data, error } = await admin.from("marketing_piezas").insert(filas).select("*");
  if (error) {
    console.error("marketing-textos guardar", error.message);
    return Response.json({ error: "No se pudieron guardar las propuestas." }, { status: 500 });
  }
  return Response.json({ piezas: data });
}
