import { TIEMPOS_COMIDA, type TiempoComida } from "@/data/nutricion-clinica";
import { accesoEspecialista, contextoPaciente, equivalentesLimpios, equivalentesParaIA, linea, num, variablesPlan } from "@/lib/dieta-servidor";
import { pedirJSON, texto } from "@/lib/ia-servidor";

/**
 * Receta con IA para un tiempo de comida del plan del especialista. Respeta los equivalentes SMAE de ese tiempo, las
 * variables del plan (estilo, evitar, priorizar) y las restricciones del paciente. Dos usos:
 *   · con "base" (un platillo del menú de ejemplo): agrega preparación a ese platillo sin cambiar sus porciones;
 *   · sin base: propone un platillo nuevo (opcionalmente con una idea del especialista: "algo con pescado").
 * A la IA llega información anónima (sin nombre ni correo). Una sola solicitud por receta.
 */

export const maxDuration = 60;

type Respuesta = { titulo: string; alimentos: string[]; minutos: number; pasos: string[]; consejo: string };

const ESQUEMA = {
  type: "OBJECT",
  properties: {
    titulo: { type: "STRING" },
    alimentos: { type: "ARRAY", items: { type: "STRING" } },
    minutos: { type: "NUMBER" },
    pasos: { type: "ARRAY", items: { type: "STRING" } },
    consejo: { type: "STRING" },
  },
  required: ["titulo", "alimentos", "minutos", "pasos", "consejo"],
};

const INSTRUCCIONES = `Eres nutriólogo(a) y cocinero(a) en México. Escribes recetas para el plan de alimentación que un especialista hizo a su paciente con el Sistema Mexicano de Alimentos Equivalentes (SMAE).
Reglas sin excepción: respeta el estilo de alimentación, lo que hay que evitar, las alergias, intolerancias y lo que la persona no come; prioriza lo indicado; usa ingredientes comunes en México y técnicas sencillas (plancha, horno, vapor, salteado con poca grasa); considera su tiempo para cocinar y presupuesto si se indican.
Recibes UN tiempo de comida con sus equivalentes ya calculados (porción para UNA persona).
- Si recibes "platillo_base": conserva su título y sus alimentos con las mismas porciones (solo corrige la redacción si hace falta) y escribe su preparación.
- Si no: crea un platillo nuevo y apetecible (toma en cuenta "idea" si viene) cuyos alimentos sumen EXACTAMENTE esos equivalentes.
Devuelve:
- "titulo": nombre del platillo, breve, sin punto final.
- "alimentos": 3 a 8 elementos, cada uno UN ingrediente con su porción casera para una persona (tazas, piezas, cucharadas, gramos), sin punto final. Condimentos sin calorías (sal al gusto, especias, limón) pueden ir al final.
- "minutos": tiempo total de preparación.
- "pasos": 3 a 7 pasos claros y cortos, en orden, sin numerarlos.
- "consejo": un consejo breve (cómo prepararlo con anticipación, intercambio permitido del mismo grupo o cómo servirlo).
Español de México, claro, para el paciente. Usa solo la información que recibes.`;

export async function POST(request: Request) {
  const b = (await request.json().catch(() => null)) as { paciente_id?: unknown; plan?: Record<string, unknown>; tiempo?: unknown; base?: { titulo?: unknown; alimentos?: unknown }; idea?: unknown } | null;
  const p = b?.plan;
  const tiempo = TIEMPOS_COMIDA.find((t) => t.id === b?.tiempo)?.id as TiempoComida | undefined;
  if (!p || typeof p !== "object" || !tiempo) return Response.json({ error: "Solicitud no válida." }, { status: 400 });
  const acceso = await accesoEspecialista(request, b?.paciente_id, { clave: "receta", porHora: 40 });
  if (acceso instanceof Response) return acceso;

  const equivalentes = equivalentesLimpios(p.equivalentes, [tiempo]);
  if (!Object.keys(equivalentes[tiempo] ?? {}).length) return Response.json({ error: "Ese tiempo de comida no tiene porciones asignadas." }, { status: 400 });

  const base =
    b?.base && typeof b.base.titulo === "string" && Array.isArray(b.base.alimentos)
      ? { titulo: linea(b.base.titulo, 90), alimentos: (b.base.alimentos as unknown[]).slice(0, 10).map((a) => linea(a)).filter(Boolean) }
      : null;
  const entrada = {
    paciente: await contextoPaciente(acceso.admin, acceso.pacienteId),
    plan: variablesPlan(p),
    tiempo_de_comida: equivalentesParaIA(equivalentes, tiempo),
    ...(base ? { platillo_base: base } : {}),
    ...(typeof b?.idea === "string" && b.idea.trim() ? { idea: texto(b.idea, 120) } : {}),
  };

  const res = await pedirJSON<Respuesta>({ instrucciones: INSTRUCCIONES, entrada, esquema: ESQUEMA, etiqueta: `receta especialista: ${tiempo}`, temperatura: base ? 0.4 : 0.8 });
  if ("error" in res) return Response.json({ error: res.error }, { status: res.status });
  const r = res.datos;
  const alimentos = (Array.isArray(r.alimentos) ? r.alimentos : []).slice(0, 10).map((a) => linea(a)).filter(Boolean);
  const pasos = (Array.isArray(r.pasos) ? r.pasos : []).slice(0, 8).map((x) => linea(x, 260)).filter(Boolean);
  const titulo = linea(r.titulo, 90);
  if (!titulo || !alimentos.length || !pasos.length) return Response.json({ error: "La IA no devolvió una receta completa. Intenta de nuevo." }, { status: 502 });

  return Response.json({
    titulo: base?.titulo || titulo,
    alimentos: base ? base.alimentos : alimentos,
    receta: { minutos: num(r.minutos, 1, 240), pasos, consejo: linea(r.consejo, 260) },
  });
}
