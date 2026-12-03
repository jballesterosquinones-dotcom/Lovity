import { createClient } from "@supabase/supabase-js";
import { EVITAR, GRUPOS_SMAE, NOMBRE_AREA, OBJETIVOS_DIETA, PATRONES_DIETA, PRIORIZAR, TIEMPOS_COMIDA, tiposPermitidos, type Area } from "@/data/nutricion-clinica";
import { dentroDelLimite, pedirJSON, texto, usuarioDeSesion } from "@/lib/ia-servidor";

/**
 * Asistente clínico para especialistas: interpreta los estudios, medidas e historial del paciente según el área del
 * profesional y propone un borrador (hallazgos, tratamientos y plan de alimentación con equivalentes SMAE).
 * A la IA llega un resumen anónimo (sin nombre ni correo). Es apoyo: el profesional decide y edita todo.
 */

export const maxDuration = 60;

const GRUPO = Object.fromEntries(GRUPOS_SMAE.map((g) => [g.id, { type: "NUMBER" }]));

function esquema(area: Area) {
  return {
    type: "OBJECT",
    properties: {
      resumen: { type: "STRING" },
      hallazgos: {
        type: "ARRAY",
        items: { type: "OBJECT", properties: { titulo: { type: "STRING" }, detalle: { type: "STRING" }, prioridad: { type: "STRING", enum: ["alta", "media", "baja"] } }, required: ["titulo", "detalle", "prioridad"] },
      },
      sugerencias: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: { tipo: { type: "STRING", enum: tiposPermitidos(area) }, nombre: { type: "STRING" }, dosis: { type: "STRING" }, frecuencia: { type: "STRING" }, motivo: { type: "STRING" } },
          required: ["tipo", "nombre", "motivo"],
        },
      },
      estudios_sugeridos: { type: "ARRAY", items: { type: "STRING" } },
      dieta: {
        type: "OBJECT",
        properties: {
          nombre: { type: "STRING" },
          objetivo: { type: "STRING", enum: OBJETIVOS_DIETA },
          kcal: { type: "NUMBER" },
          proteina_g: { type: "NUMBER" },
          carbohidratos_g: { type: "NUMBER" },
          grasa_g: { type: "NUMBER" },
          comidas: { type: "NUMBER" },
          patron: { type: "ARRAY", items: { type: "STRING", enum: PATRONES_DIETA } },
          evitar: { type: "ARRAY", items: { type: "STRING", enum: EVITAR } },
          priorizar: { type: "ARRAY", items: { type: "STRING", enum: PRIORIZAR } },
          equivalentes: { type: "OBJECT", properties: Object.fromEntries(TIEMPOS_COMIDA.map((t) => [t.id, { type: "OBJECT", properties: GRUPO }])) },
          indicaciones: { type: "STRING" },
          hidratacion: { type: "STRING" },
        },
        required: ["nombre", "objetivo", "kcal", "proteina_g", "carbohidratos_g", "grasa_g", "comidas", "patron", "evitar", "priorizar", "equivalentes", "indicaciones"],
      },
    },
    required: ["resumen", "hallazgos", "sugerencias", "estudios_sugeridos", "dieta"],
  };
}

const TABLA_SMAE = GRUPOS_SMAE.map((g) => `${g.id} (${g.nombre}): ${g.kcal} kcal, ${g.p} g proteína, ${g.hc} g HC, ${g.l} g lípidos`).join("\n");

function instrucciones(area: Area) {
  const nutricion = area === "nutricion";
  return `Eres un asistente clínico para un profesional de ${NOMBRE_AREA[area]} en México. Recibes un resumen anónimo de su paciente: perfil, antecedentes, medicamentos, hábitos, estudios de laboratorio con su estado (normal / seguimiento / riesgo) y composición corporal.
Tu trabajo es AYUDAR al profesional, que decide todo. Escribe en español de México, en lenguaje clínico claro y breve.
1. "resumen": 2 a 4 frases con la situación del paciente desde la mirada de ${NOMBRE_AREA[area]}.
2. "hallazgos": los 3 a 7 hallazgos más relevantes (valores fuera de rango, riesgos, patrones entre estudios y composición), cada uno con qué significa y qué vigilar. Prioridad alta solo si requiere atención pronta.
3. "sugerencias": 2 a 6 acciones concretas que este profesional podría indicar. Tipos permitidos: ${tiposPermitidos(area).join(", ")}.${nutricion ? " Eres apoyo de nutrición: NO sugieras medicamentos ni péptidos; si algo amerita valoración médica, dilo como hallazgo." : " Para medicamentos y péptidos sugiere solo opciones con evidencia y menciona contraindicaciones relevantes; el médico define dosis final."} Suplementos solo con evidencia razonable. Incluye dosis y frecuencia orientativas cuando aplique.
4. "estudios_sugeridos": estudios de seguimiento útiles que falten o convenga repetir (máximo 6).
5. "dieta": borrador de plan de alimentación con el Sistema Mexicano de Alimentos Equivalentes (SMAE).
   - Calcula la energía con Mifflin-St Jeor y un factor de actividad acorde a sus hábitos; ajusta por objetivo (déficit de 15 a 25 % para reducir grasa).
   - Proteína de 1.2 a 1.6 g/kg de peso (menos si hay enfermedad renal), grasas 25 a 35 % y el resto carbohidratos; con resistencia a la insulina o diabetes, carbohidratos de bajo índice glucémico y repartidos.
   - "equivalentes": número de equivalentes de cada grupo por tiempo de comida (desayuno, colacion, comida, colacion_tarde, cena) cuyos totales se acerquen a la energía y macros que propones. Usa solo estos grupos y valores:
${TABLA_SMAE}
   - Usa números enteros o medios (0.5). Pon 0 o deja fuera los grupos que no uses.
   - "patron", "evitar" y "priorizar": elige de las listas permitidas lo que corresponda a sus estudios y antecedentes.
   - "indicaciones": 3 a 6 recomendaciones prácticas para el paciente, en tono cálido. "hidratacion": recomendación de agua al día.
   - Si hay embarazo, enfermedad renal o trastorno de la conducta alimentaria, sé conservador y dilo en las indicaciones.
6. No inventes datos que no estén en el resumen. Si faltan estudios importantes, dilo en hallazgos y en estudios_sugeridos.`;
}

type Respuesta = {
  resumen: string;
  hallazgos: { titulo: string; detalle: string; prioridad: string }[];
  sugerencias: { tipo: string; nombre: string; dosis?: string; frecuencia?: string; motivo: string }[];
  estudios_sugeridos: string[];
  dieta: Record<string, unknown>;
};

const num = (x: unknown, min: number, max: number) => {
  const n = Number(x);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n * 10) / 10)) : null;
};
const enLista = (x: unknown, lista: readonly string[]) => (Array.isArray(x) ? x.filter((e): e is string => typeof e === "string" && lista.includes(e)) : []);

export async function POST(request: Request) {
  const uid = await usuarioDeSesion(request);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const servicio = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!uid) return Response.json({ error: "Sesión no válida." }, { status: 401 });
  if (!url || !servicio) return Response.json({ error: "El servidor no está configurado." }, { status: 503 });
  const admin = createClient(url, servicio, { auth: { persistSession: false } });

  const body = (await request.json().catch(() => null)) as { paciente_id?: unknown; resumen?: unknown } | null;
  const pacienteId = typeof body?.paciente_id === "string" && /^[0-9a-f-]{36}$/.test(body.paciente_id) ? body.paciente_id : null;
  if (!pacienteId || !body?.resumen || typeof body.resumen !== "object") return Response.json({ error: "Solicitud no válida." }, { status: 400 });

  const { data: medico } = await admin.from("medicos").select("area, activo").eq("user_id", uid).maybeSingle<{ area: Area; activo: boolean }>();
  if (!medico?.activo) return Response.json({ error: "Solo los especialistas activos pueden usar el asistente." }, { status: 403 });
  const { data: vinculo } = await admin.from("asignaciones").select("estado").eq("medico_id", uid).eq("paciente_id", pacienteId).eq("estado", "activa").maybeSingle();
  if (!vinculo) return Response.json({ error: "Este paciente no está vinculado contigo." }, { status: 403 });
  if (!dentroDelLimite(`asistente:${uid}`, 20)) return Response.json({ error: "Llegaste al límite de análisis por ahora. Intenta en un rato." }, { status: 429 });

  // El resumen ya viene sin nombre ni correo; se limita su tamaño.
  if (JSON.stringify(body.resumen).length > 15_000) return Response.json({ error: "El expediente es demasiado grande para analizarlo." }, { status: 413 });
  const res = await pedirJSON<Respuesta>({ instrucciones: instrucciones(medico.area), entrada: { paciente: body.resumen }, esquema: esquema(medico.area), etiqueta: `asistente ${medico.area}`, temperatura: 0.3, larga: true });
  if ("error" in res) return Response.json({ error: res.error }, { status: res.status });
  const r = res.datos;
  const permitidos = tiposPermitidos(medico.area) as string[];
  const d = r.dieta ?? {};
  const eqCrudo = (d.equivalentes ?? {}) as Record<string, Record<string, unknown>>;
  const equivalentes = Object.fromEntries(
    TIEMPOS_COMIDA.map((t) => [t.id, Object.fromEntries(GRUPOS_SMAE.map((g) => [g.id, num(eqCrudo[t.id]?.[g.id], 0, 15) ?? 0]).filter(([, n]) => (n as number) > 0))]),
  );

  return Response.json({
    resumen: texto(r.resumen, 800),
    hallazgos: (r.hallazgos ?? []).slice(0, 8).map((h) => ({ titulo: texto(h.titulo, 120), detalle: texto(h.detalle, 500), prioridad: ["alta", "media", "baja"].includes(h.prioridad) ? h.prioridad : "media" })),
    sugerencias: (r.sugerencias ?? [])
      .filter((s) => permitidos.includes(s.tipo))
      .slice(0, 8)
      .map((s) => ({ tipo: s.tipo, nombre: texto(s.nombre, 120), dosis: texto(s.dosis, 80), frecuencia: texto(s.frecuencia, 80), motivo: texto(s.motivo, 300) })),
    estudios_sugeridos: (r.estudios_sugeridos ?? []).slice(0, 6).map((e) => texto(e, 120)),
    dieta: {
      nombre: texto(d.nombre, 120) || "Plan de alimentación",
      objetivo: OBJETIVOS_DIETA.includes(String(d.objetivo)) ? String(d.objetivo) : "",
      kcal: num(d.kcal, 800, 6000),
      proteina_g: num(d.proteina_g, 0, 600),
      carbohidratos_g: num(d.carbohidratos_g, 0, 1000),
      grasa_g: num(d.grasa_g, 0, 400),
      comidas: num(d.comidas, 2, 7) ?? 5,
      patron: enLista(d.patron, PATRONES_DIETA),
      evitar: enLista(d.evitar, EVITAR),
      priorizar: enLista(d.priorizar, PRIORIZAR),
      equivalentes,
      indicaciones: texto(d.indicaciones, 2000),
      hidratacion: texto(d.hidratacion, 200),
    },
  });
}
