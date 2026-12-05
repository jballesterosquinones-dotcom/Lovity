import { TIEMPOS_COMIDA, tiemposPara } from "@/data/nutricion-clinica";
import { accesoEspecialista, contextoPaciente, equivalentesLimpios, equivalentesParaIA, num, variablesPlan } from "@/lib/dieta-servidor";
import { pedirJSON, texto } from "@/lib/ia-servidor";

/**
 * Plan de alimentación con IA para el especialista. Los equivalentes SMAE ya vienen calculados (cálculo exacto en el
 * navegador); la IA solo redacta menús de ejemplo por tiempo de comida que respetan esos equivalentes, las variables
 * elegidas y las restricciones del paciente, más indicaciones y la meta de hidratación.
 * A la IA llega información anónima: sexo, edad, condiciones y restricciones de alimentación (sin nombre ni correo).
 */

export const maxDuration = 60;

type Opcion = { titulo: string; alimentos: string[] };
type Respuesta = { nombre: string; menus: { tiempo: string; opciones: Opcion[] }[]; indicaciones: string[]; hidratacion: string };

const ESQUEMA = {
  type: "OBJECT",
  properties: {
    nombre: { type: "STRING" },
    menus: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          tiempo: { type: "STRING", enum: TIEMPOS_COMIDA.map((t) => t.id) },
          opciones: { type: "ARRAY", items: { type: "OBJECT", properties: { titulo: { type: "STRING" }, alimentos: { type: "ARRAY", items: { type: "STRING" } } }, required: ["titulo", "alimentos"] } },
        },
        required: ["tiempo", "opciones"],
      },
    },
    indicaciones: { type: "ARRAY", items: { type: "STRING" } },
    hidratacion: { type: "STRING" },
  },
  required: ["nombre", "menus", "indicaciones", "hidratacion"],
};

const REGLAS = `Eres nutriólogo(a) clínico(a) en México y ayudas a un especialista a terminar un plan de alimentación basado en el Sistema Mexicano de Alimentos Equivalentes (SMAE).
Respeta sin excepción el estilo de alimentación, lo que hay que evitar, las alergias, intolerancias y lo que la persona no come; prioriza lo indicado. Usa alimentos comunes en México. Escribe en español de México, claro y breve, para el paciente. Usa solo la información que recibes.`;

const INSTRUCCIONES = `${REGLAS}
Recibes el plan y los equivalentes SMAE YA CALCULADOS de cada tiempo de comida. Devuelve:
- "menus": para CADA tiempo recibido, 3 opciones distintas. Cada opción tiene "titulo" (nombre del platillo, breve y apetecible, sin punto final, p. ej. "Molletes integrales con pico de gallo") y "alimentos" (3 a 6 elementos, cada uno UN alimento con su porción casera, sin punto final, p. ej. "2 tortillas de maíz", "90 g de pechuga de pollo a la plancha"). Los alimentos de cada opción deben sumar EXACTAMENTE los equivalentes de ese tiempo, repartidos en platillos reconocibles y porciones realistas.
- "indicaciones": 5 a 7 recomendaciones prácticas y breves (una frase cada una, sin viñetas): horarios, intercambiar alimentos del mismo grupo, preparación, comer fuera, señales de alerta según sus condiciones. Sin diagnósticos ni medicamentos.
- "hidratacion": meta diaria breve (p. ej. "2.2 L de agua natural al día").
- "nombre": nombre corto del plan con el objetivo y las kcal (p. ej. "Plan mediterráneo de reducción · 1,600 kcal").
Sé conciso: sin explicaciones adicionales.`;


export async function POST(request: Request) {
  const b = (await request.json().catch(() => null)) as { paciente_id?: unknown; plan?: Record<string, unknown> } | null;
  const p = b?.plan;
  if (!p || typeof p !== "object") return Response.json({ error: "Solicitud no válida." }, { status: 400 });
  const acceso = await accesoEspecialista(request, b?.paciente_id, { clave: "dieta", porHora: 20 });
  if (acceso instanceof Response) return acceso;

  const tiempos = tiemposPara(num(p.comidas, 3, 5) ?? 5);
  const equivalentes = equivalentesLimpios(p.equivalentes, tiempos);
  const conEquivalentes = tiempos.filter((t) => Object.keys(equivalentes[t] ?? {}).length);
  if (!conEquivalentes.length) return Response.json({ error: "Primero calcula o llena los equivalentes del plan." }, { status: 400 });

  const entrada = {
    paciente: await contextoPaciente(acceso.admin, acceso.pacienteId),
    plan: variablesPlan(p),
    equivalentes_por_tiempo: conEquivalentes.map((t) => equivalentesParaIA(equivalentes, t)),
  };

  // Una sola solicitud por plan (el nivel gratuito de Gemini permite pocas solicitudes al día).
  const res = await pedirJSON<Respuesta>({ instrucciones: INSTRUCCIONES, entrada, esquema: ESQUEMA, etiqueta: "dieta especialista", temperatura: 0.6, larga: true });
  if ("error" in res) return Response.json({ error: res.error }, { status: res.status });
  const g = res.datos;
  const limpia = (x: string) => texto(String(x ?? ""), 120).replace(/^[\s•\-*·]+/, "").replace(/\.$/, "").trim();
  const menus = conEquivalentes
    .map((t) => {
      const m = (g.menus ?? []).find((x) => x.tiempo === t);
      const opciones = (m?.opciones ?? [])
        .slice(0, 3)
        .map((o) => ({ titulo: limpia(o?.titulo ?? "").slice(0, 90), alimentos: (Array.isArray(o?.alimentos) ? o.alimentos : []).slice(0, 8).map(limpia).filter(Boolean) }))
        .filter((o) => o.titulo && o.alimentos.length);
      return { tiempo: t, opciones };
    })
    .filter((m) => m.opciones.length);
  const faltan = conEquivalentes.length - menus.length;
  const indicaciones = (Array.isArray(g.indicaciones) ? g.indicaciones : String(g.indicaciones ?? "").split(/\n+/))
    .map((l) => limpia(l).slice(0, 220))
    .filter(Boolean)
    .slice(0, 8)
    .map((l) => `• ${l}`)
    .join("\n");

  return Response.json({ nombre: texto(g.nombre, 120), menus, indicaciones, hidratacion: texto(g.hidratacion, 200), incompleto: faltan > 0 });
}
