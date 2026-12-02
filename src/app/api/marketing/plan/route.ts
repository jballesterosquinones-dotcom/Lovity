import { dentroDelLimite, pedirJSON, texto } from "@/lib/ia-servidor";
import { audienciaParaIA, CIUDADES, limpiarAudiencia, LINEAS, OBJETIVOS, type Linea, type Objetivo, type PlanCampana, type Red } from "@/lib/marketing-datos";
import { revisarTexto } from "@/lib/marketing-reglas";
import { accesoMarketing } from "@/lib/marketing-servidor";

/**
 * Campaña desde un prompt: la IA propone el plan completo y el código aplica las reglas duras de la investigación
 * (≈50 eventos por semana por conjunto de anuncios, nombres estandarizados, búsqueda de marca separada, verificador legal).
 * No guarda nada: devuelve el plan para que Marketing lo revise y lo guarde como campaña en revisión.
 */

export const maxDuration = 60;

const REDES_OK: Red[] = ["meta", "google", "tiktok"];

const INSTRUCCIONES = `Eres el director de medios digitales de EleviaMD, clínica digital de lujo en México (telemedicina con especialistas; programas de control de peso, diabetes y prediabetes, bienestar y belleza, salud integral; evaluación médica inicial gratuita; planes: prueba gratuita de un mes, Control de peso y diabetes $3,900/mes, Salud integral $5,900/mes; ambos incluyen 1 consulta al mes con nutrióloga, presencial o por telemedicina).

Convierte la petición en un plan de campaña para Meta, Google y/o TikTok con las mejores prácticas de 2026:
- Pocas campañas y pocos conjuntos de anuncios (1 a 3 por campaña), audiencias amplias, y muchas ideas creativas DISTINTAS: la segmentación se hace con el creativo, no con intereses estrechos.
- Meta: campaña Advantage+ de prospectos o ventas; 70 % a la campaña que escala y 30 % a pruebas de creativos.
- Google: campaña de búsqueda de la marca "EleviaMD" separada; búsqueda por intención; Performance Max con exclusión de marca cuando haya volumen.
- TikTok: Smart+ y Spark Ads con creadores.
- Optimiza hacia el evento más profundo que pueda juntar unas 50 conversiones por semana por conjunto (si no alcanza, solicitud de evaluación antes que pago).
- Geografía: solo ciudades de la lista "ciudades_disponibles"; zonas de alto ingreso dentro de una misma campaña.
- Solo mayores de 18. Salud es categoría sensible: en Google no hay remarketing ni listas de clientes; en Meta no hay audiencias por condición de salud.
- Reglas legales: los conceptos creativos anuncian el servicio médico y el programa; nunca medicamentos, péptidos, promesas de kilos o curación, ni le dicen a la persona que tiene una condición.
- "costo_objetivo": tu mejor estimación en pesos del costo por el evento de optimización en México para salud premium (si no sabes, entre 250 y 600).
- "calendario": tres etapas (días 1–30, 31–60, 61–90) con acciones concretas.
- Si la petición no dice presupuesto, propón uno razonable y dilo en "supuestos".
- Si recibes "publico" (cuestionario de Marketing), úsalo: edad, género, ciudades y zonas se vuelven la segmentación; el nivel socioeconómico se logra con zonas de alto ingreso e intereses afines (nunca con datos de ingreso); estilo de vida e intereses orientan los conceptos creativos y, si acaso, audiencias amplias de intereses. Las motivaciones de salud, la etapa y las barreras SOLO orientan el mensaje y los conceptos: nunca las pongas como audiencia ni segmentación. "segmento" resume el público en una frase.`;

const ESQUEMA = {
  type: "OBJECT",
  properties: {
    nombre: { type: "STRING" },
    linea: { type: "STRING", enum: Object.keys(LINEAS) },
    objetivo: { type: "STRING", enum: Object.keys(OBJETIVOS) },
    geografia: { type: "ARRAY", items: { type: "STRING" } },
    segmento: { type: "STRING" },
    resumen: { type: "STRING" },
    presupuesto_mensual: { type: "NUMBER" },
    costo_objetivo: { type: "NUMBER" },
    evento_optimizacion: { type: "STRING" },
    destino: { type: "STRING", enum: ["Formulario de evaluación gratuita en la landing", "Formulario instantáneo de Meta", "Conversación por WhatsApp", "Registro al plan gratuito en la app"] },
    reparto: { type: "ARRAY", items: { type: "OBJECT", properties: { red: { type: "STRING", enum: REDES_OK }, porcentaje: { type: "NUMBER" } }, required: ["red", "porcentaje"] } },
    estructura: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          red: { type: "STRING", enum: REDES_OK },
          tipo: { type: "STRING" },
          embudo: { type: "STRING", enum: ["PROS", "CONV", "MARCA", "RET"] },
          conjuntos: { type: "ARRAY", items: { type: "OBJECT", properties: { nombre: { type: "STRING" }, audiencia: { type: "STRING" }, porcentaje: { type: "NUMBER" } }, required: ["nombre", "audiencia", "porcentaje"] } },
          conceptos: { type: "ARRAY", items: { type: "OBJECT", properties: { angulo: { type: "STRING" }, titular: { type: "STRING" } }, required: ["angulo", "titular"] } },
        },
        required: ["red", "tipo", "embudo", "conjuntos", "conceptos"],
      },
    },
    palabras_clave: { type: "ARRAY", items: { type: "STRING" } },
    negativas: { type: "ARRAY", items: { type: "STRING" } },
    calendario: { type: "ARRAY", items: { type: "OBJECT", properties: { etapa: { type: "STRING" }, acciones: { type: "STRING" } }, required: ["etapa", "acciones"] } },
    supuestos: { type: "ARRAY", items: { type: "STRING" } },
  },
  required: ["nombre", "linea", "objetivo", "geografia", "segmento", "resumen", "presupuesto_mensual", "costo_objetivo", "evento_optimizacion", "destino", "reparto", "estructura", "calendario"],
};

type Crudo = Omit<PlanCampana, "estructura" | "avisos" | "reparto"> & {
  reparto: { red: Red; porcentaje: number }[];
  estructura: { red: Red; tipo: string; embudo: string; conjuntos: { nombre: string; audiencia: string; porcentaje: number }[]; conceptos: { angulo: string; titular: string }[] }[];
};

const SIGLA: Record<Linea, string> = { peso: "PESO", diabetes: "DIAB", bienestar: "BIEN", integral: "INTE", marca: "MARCA" };
const OBJ: Record<Objetivo, string> = { prospectos: "LEADS", suscripciones: "VENTAS", reconocimiento: "ALCANCE", reactivacion: "REACT" };
const geoCorta = (g: string[]) => (g.length === 0 || g.includes("Todo México") ? "MX" : g.length > 2 ? "MULTI" : g.map((c) => c.normalize("NFD").replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase()).join("-"));

export async function POST(request: Request) {
  const acceso = await accesoMarketing(request);
  if (acceso instanceof Response) return acceso;
  if (!dentroDelLimite(`marketing-plan:${acceso.uid}`, 20)) return Response.json({ error: "Llegaste al límite de planes por hora. Intenta más tarde." }, { status: 429 });

  const b = (await request.json().catch(() => ({}))) as { prompt?: unknown; audiencia?: unknown };
  const publico = limpiarAudiencia(b.audiencia);
  const prompt = texto(b.prompt, 1000).trim();
  if (prompt.length < 10) return Response.json({ error: "Describe la campaña que quieres (línea, ciudad, presupuesto, objetivo)." }, { status: 400 });

  const r = await pedirJSON<Crudo>({ etiqueta: "marketing-plan", instrucciones: INSTRUCCIONES, temperatura: 0.6, entrada: { peticion: prompt, publico: publico ? audienciaParaIA(publico) : undefined, ciudades_disponibles: CIUDADES, fecha: new Date().toISOString().slice(0, 10) }, esquema: ESQUEMA });
  if (!("datos" in r)) return Response.json({ error: r.error }, { status: r.status });
  const d = r.datos;

  // ---- Reglas duras aplicadas por el código
  const avisos: string[] = [];
  const linea = (Object.keys(LINEAS) as Linea[]).find((l) => l === d.linea) ?? "marca";
  const objetivo = (Object.keys(OBJETIVOS) as Objetivo[]).find((o) => o === d.objetivo) ?? "prospectos";
  const geografia = (d.geografia ?? []).filter((g) => CIUDADES.includes(g)).slice(0, 12);
  const mensual = Math.max(0, Math.round(Number(d.presupuesto_mensual) || 0));
  const costo = Math.min(5000, Math.max(50, Math.round(Number(d.costo_objetivo) || 400)));
  const reparto = (d.reparto ?? []).filter((x) => REDES_OK.includes(x.red));
  const sumaPct = reparto.reduce((s, x) => s + Math.max(0, Number(x.porcentaje) || 0), 0) || 1;
  const pctDe = (red: Red) => Math.max(0, Number(reparto.find((x) => x.red === red)?.porcentaje) || 0) / sumaPct;
  const aaaamm = new Date().toISOString().slice(0, 7).replace("-", "");
  const minimoSemanal = 50 * costo;

  const estructura: PlanCampana["estructura"] = (d.estructura ?? [])
    .filter((e) => REDES_OK.includes(e.red))
    .map((e) => {
      const diarioRed = (mensual * pctDe(e.red)) / 30;
      const porTipo = (d.estructura ?? []).filter((x) => x.red === e.red).length || 1;
      const diario = diarioRed / porTipo;
      // ≈50 eventos por semana por conjunto: cuántos conjuntos caben con este dinero.
      const caben = Math.max(1, Math.floor((diario * 7) / minimoSemanal));
      let conjuntos = (e.conjuntos ?? []).slice(0, 3);
      if (conjuntos.length > caben) {
        avisos.push(`${e.red === "meta" ? "Meta" : e.red === "google" ? "Google" : "TikTok"} · ${texto(e.tipo, 60)}: el presupuesto alcanza para ${caben} conjunto(s) con ~50 eventos por semana; se juntaron los demás.`);
        conjuntos = conjuntos.slice(0, caben);
      }
      // La búsqueda de marca no necesita volumen de aprendizaje; el resto sí.
      const eventos = Math.round((diario * 7) / costo);
      if (e.embudo !== "MARCA" && eventos < 50)
        avisos.push(`${texto(e.tipo, 60)}: ~${eventos} resultados por semana con ${Math.round(diario).toLocaleString("es-MX")} pesos al día (las redes necesitan ~50 para aprender). Junta el presupuesto en menos campañas u optimiza a un evento más temprano.`);
      const sumaConj = conjuntos.reduce((s, c) => s + Math.max(0, Number(c.porcentaje) || 0), 0) || 1;
      const embudo = ["PROS", "CONV", "MARCA", "RET"].includes(e.embudo) ? e.embudo : "PROS";
      const conceptos = (e.conceptos ?? []).slice(0, 10).map((c) => {
        const titular = texto(c.titular, 120);
        return { angulo: texto(c.angulo, 60), titular, verificacion: revisarTexto(titular) };
      });
      return {
        red: e.red,
        tipo: texto(e.tipo, 80),
        nombre: `EMD_${e.red.toUpperCase()}_${embudo}_${SIGLA[linea]}_${geoCorta(geografia)}_${OBJ[objetivo]}_${aaaamm}`,
        presupuesto_diario: Math.round(diario),
        conjuntos: conjuntos.map((c) => ({ nombre: texto(c.nombre, 80), audiencia: texto(c.audiencia, 300), presupuesto_diario: Math.round((diario * Math.max(0, Number(c.porcentaje) || 0)) / sumaConj) })),
        conceptos,
      };
    });
  // Nombres únicos: si dos campañas de la misma red y embudo coinciden, se numeran.
  const vistos = new Map<string, number>();
  for (const e of estructura) {
    const n = (vistos.get(e.nombre) ?? 0) + 1;
    vistos.set(e.nombre, n);
    if (n > 1) e.nombre = `${e.nombre}_${n}`;
  }
  if (estructura.some((e) => e.red === "google") && !estructura.some((e) => e.red === "google" && /marca/i.test(e.tipo))) avisos.push("Google: agrega una campaña de búsqueda solo para la marca «EleviaMD» y exclúyela de Performance Max.");
  const conceptosBloqueados = estructura.flatMap((e) => e.conceptos).filter((c) => c.verificacion.some((h) => h.nivel === "bloquea")).length;
  if (conceptosBloqueados) avisos.push(`${conceptosBloqueados} concepto(s) creativo(s) no pasan el verificador; ajústalos en el Estudio creativo.`);

  const plan: PlanCampana = {
    nombre: texto(d.nombre, 120) || "Campaña propuesta",
    linea,
    objetivo,
    redes: [...new Set(estructura.map((e) => e.red))],
    geografia,
    segmento: texto(d.segmento, 400),
    resumen: texto(d.resumen, 1500),
    presupuesto_mensual: mensual,
    costo_objetivo: costo,
    evento_optimizacion: texto(d.evento_optimizacion, 120),
    destino: texto(d.destino, 160),
    reparto: REDES_OK.filter((red) => pctDe(red) > 0).map((red) => ({ red, porcentaje: Math.round(pctDe(red) * 100), mensual: Math.round(mensual * pctDe(red)) })),
    estructura,
    palabras_clave: (d.palabras_clave ?? []).slice(0, 30).map((k) => texto(k, 80)).filter((k) => !revisarTexto(k).some((h) => h.nivel === "bloquea")),
    negativas: (d.negativas ?? []).slice(0, 30).map((k) => texto(k, 80)),
    calendario: (d.calendario ?? []).slice(0, 4).map((c) => ({ etapa: texto(c.etapa, 40), acciones: texto(c.acciones, 600) })),
    supuestos: (d.supuestos ?? []).slice(0, 6).map((s) => texto(s, 300)),
    avisos,
    modelo: r.modelo,
  };
  return Response.json({ plan });
}
