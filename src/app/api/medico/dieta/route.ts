import { createClient } from "@supabase/supabase-js";
import { ALERGIAS, INTOLERANCIAS, PATRONES, TIEMPOS_COCINA, PRESUPUESTOS } from "@/data/alimentacion";
import { CONDICIONES } from "@/data/cuestionario";
import { EVITAR, GRUPOS_SMAE, PATRONES_DIETA, PRIORIZAR, TIEMPOS_COMIDA, tiemposPara, type Equivalentes, type GrupoSmae } from "@/data/nutricion-clinica";
import { edadEnAnios } from "@/lib/calculos";
import { dentroDelLimite, pedirJSON, texto, usuarioDeSesion } from "@/lib/ia-servidor";
import type { Perfil } from "@/lib/tipos";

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

const lista = (x: unknown, permitidos: string[]) => (Array.isArray(x) ? x.filter((v): v is string => typeof v === "string" && permitidos.includes(v)) : []);
const num = (x: unknown, min: number, max: number) => (typeof x === "number" && Number.isFinite(x) ? Math.min(max, Math.max(min, Math.round(x))) : null);
const nombreDe = (catalogo: readonly { id: string; texto: string }[], id: string) => catalogo.find((c) => c.id === id)?.texto ?? id;

export async function POST(request: Request) {
  const uid = await usuarioDeSesion(request);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const servicio = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!uid) return Response.json({ error: "Sesión no válida." }, { status: 401 });
  if (!url || !servicio) return Response.json({ error: "El servidor no está configurado." }, { status: 503 });
  const admin = createClient(url, servicio, { auth: { persistSession: false } });

  const b = (await request.json().catch(() => null)) as { paciente_id?: unknown; plan?: Record<string, unknown> } | null;
  const pacienteId = typeof b?.paciente_id === "string" && /^[0-9a-f-]{36}$/.test(b.paciente_id) ? b.paciente_id : null;
  const p = b?.plan;
  if (!pacienteId || !p || typeof p !== "object") return Response.json({ error: "Solicitud no válida." }, { status: 400 });

  const { data: medico } = await admin.from("medicos").select("activo").eq("user_id", uid).maybeSingle<{ activo: boolean }>();
  if (!medico?.activo) return Response.json({ error: "Solo los especialistas activos pueden usar la IA." }, { status: 403 });
  const { data: vinculo } = await admin.from("asignaciones").select("estado").eq("medico_id", uid).eq("paciente_id", pacienteId).eq("estado", "activa").maybeSingle();
  if (!vinculo) return Response.json({ error: "Este paciente no está vinculado contigo." }, { status: 403 });
  if (!dentroDelLimite(`dieta:${uid}`, 20)) return Response.json({ error: "Llegaste al límite de planes con IA por ahora. Intenta en un rato." }, { status: 429 });

  // Variables del plan (validadas contra los catálogos) y equivalentes por tiempo.
  const comidas = num(p.comidas, 3, 5) ?? 5;
  const tiempos = tiemposPara(comidas);
  const eqCrudo = (p.equivalentes ?? {}) as Record<string, Record<string, unknown>>;
  const equivalentes: Equivalentes = Object.fromEntries(
    tiempos.map((t) => [t, Object.fromEntries(GRUPOS_SMAE.map((g) => [g.id, num(eqCrudo[t]?.[g.id], 0, 15) ?? 0]).filter(([, n]) => (n as number) > 0))]),
  );
  const conEquivalentes = tiempos.filter((t) => Object.keys(equivalentes[t] ?? {}).length);
  if (!conEquivalentes.length) return Response.json({ error: "Primero calcula o llena los equivalentes del plan." }, { status: 400 });

  // Contexto anónimo del paciente.
  const { data: exp } = await admin.from("expedientes").select("perfil").eq("user_id", pacienteId).maybeSingle<{ perfil: Perfil | null }>();
  const perfil = exp?.perfil;
  const a = perfil?.alimentacion;
  const entrada = {
    paciente: perfil
      ? {
          sexo: perfil.sexo === "F" ? "mujer" : "hombre",
          edad: perfil.fechaNacimiento ? edadEnAnios(perfil.fechaNacimiento) : null,
          condiciones: (perfil.condiciones ?? []).map((c) => nombreDe(CONDICIONES, c)),
          como_come: a ? nombreDe(PATRONES, a.patron) : null,
          alergias: (a?.alergias ?? []).map((x) => nombreDe(ALERGIAS, x)),
          intolerancias: (a?.intolerancias ?? []).map((x) => nombreDe(INTOLERANCIAS, x)),
          no_come: texto(a?.noCome ?? "", 300),
          tiempo_para_cocinar: a?.tiempoCocina ? nombreDe(TIEMPOS_COCINA, a.tiempoCocina) : null,
          presupuesto: a?.presupuesto ? nombreDe(PRESUPUESTOS, a.presupuesto) : null,
        }
      : null,
    plan: {
      objetivo: texto(String(p.objetivo ?? ""), 60),
      kcal: num(p.kcal, 800, 6000),
      proteina_g: num(p.proteina_g, 0, 600),
      carbohidratos_g: num(p.carbohidratos_g, 0, 1000),
      grasa_g: num(p.grasa_g, 0, 400),
      estilo: lista(p.patron, PATRONES_DIETA),
      priorizar: lista(p.priorizar, PRIORIZAR),
      evitar: lista(p.evitar, EVITAR),
    },
    equivalentes_por_tiempo: conEquivalentes.map((t) => ({
      tiempo: t,
      nombre: TIEMPOS_COMIDA.find((x) => x.id === t)!.nombre,
      equivalentes: Object.entries(equivalentes[t] ?? {}).map(([g, n]) => ({ grupo: GRUPOS_SMAE.find((x) => x.id === (g as GrupoSmae))!.nombre, cantidad: n, ejemplo_de_porcion: GRUPOS_SMAE.find((x) => x.id === g)!.ejemplo })),
    })),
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
