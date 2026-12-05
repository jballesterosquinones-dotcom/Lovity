import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { ALERGIAS, INTOLERANCIAS, PATRONES, PRESUPUESTOS, TIEMPOS_COCINA } from "@/data/alimentacion";
import { CONDICIONES } from "@/data/cuestionario";
import { EVITAR, GRUPOS_SMAE, PATRONES_DIETA, PRIORIZAR, TIEMPOS_COMIDA, type Equivalentes, type GrupoSmae, type TiempoComida } from "@/data/nutricion-clinica";
import { edadEnAnios } from "@/lib/calculos";
import { dentroDelLimite, texto, usuarioDeSesion } from "@/lib/ia-servidor";
import type { Perfil } from "@/lib/tipos";

/**
 * Piezas compartidas de las rutas de IA de planes de alimentación del especialista (/api/medico/dieta y
 * /api/medico/receta): verificación de acceso, contexto anónimo del paciente y limpieza de las variables del plan.
 */

export const lista = (x: unknown, permitidos: string[]) => (Array.isArray(x) ? x.filter((v): v is string => typeof v === "string" && permitidos.includes(v)) : []);
export const num = (x: unknown, min: number, max: number) => (typeof x === "number" && Number.isFinite(x) ? Math.min(max, Math.max(min, Math.round(x))) : null);
const nombreDe = (catalogo: readonly { id: string; texto: string }[], id: string) => catalogo.find((c) => c.id === id)?.texto ?? id;

/** Especialista activo con vínculo activo con el paciente; si no, la respuesta de error lista para devolver. */
export async function accesoEspecialista(request: Request, pacienteId: unknown, limite: { clave: string; porHora: number }): Promise<{ admin: SupabaseClient; uid: string; pacienteId: string } | Response> {
  const uid = await usuarioDeSesion(request);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const servicio = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!uid) return Response.json({ error: "Sesión no válida." }, { status: 401 });
  if (!url || !servicio) return Response.json({ error: "El servidor no está configurado." }, { status: 503 });
  if (typeof pacienteId !== "string" || !/^[0-9a-f-]{36}$/.test(pacienteId)) return Response.json({ error: "Solicitud no válida." }, { status: 400 });
  const admin = createClient(url, servicio, { auth: { persistSession: false } });
  const { data: medico } = await admin.from("medicos").select("activo").eq("user_id", uid).maybeSingle<{ activo: boolean }>();
  if (!medico?.activo) return Response.json({ error: "Solo los especialistas activos pueden usar la IA." }, { status: 403 });
  const { data: vinculo } = await admin.from("asignaciones").select("estado").eq("medico_id", uid).eq("paciente_id", pacienteId).eq("estado", "activa").maybeSingle();
  if (!vinculo) return Response.json({ error: "Este paciente no está vinculado contigo." }, { status: 403 });
  if (!dentroDelLimite(`${limite.clave}:${uid}`, limite.porHora)) return Response.json({ error: "Llegaste al límite de solicitudes con IA por ahora. Intenta en un rato." }, { status: 429 });
  return { admin, uid, pacienteId };
}

/** Contexto anónimo del paciente para la IA: sin nombre ni correo. */
export async function contextoPaciente(admin: SupabaseClient, pacienteId: string) {
  const { data: exp } = await admin.from("expedientes").select("perfil").eq("user_id", pacienteId).maybeSingle<{ perfil: Perfil | null }>();
  const perfil = exp?.perfil;
  if (!perfil) return null;
  const a = perfil.alimentacion;
  return {
    sexo: perfil.sexo === "F" ? "mujer" : "hombre",
    edad: perfil.fechaNacimiento ? edadEnAnios(perfil.fechaNacimiento) : null,
    condiciones: (perfil.condiciones ?? []).map((c) => nombreDe(CONDICIONES, c)),
    como_come: a ? nombreDe(PATRONES, a.patron) : null,
    alergias: (a?.alergias ?? []).map((x) => nombreDe(ALERGIAS, x)),
    intolerancias: (a?.intolerancias ?? []).map((x) => nombreDe(INTOLERANCIAS, x)),
    no_come: texto(a?.noCome ?? "", 300),
    tiempo_para_cocinar: a?.tiempoCocina ? nombreDe(TIEMPOS_COCINA, a.tiempoCocina) : null,
    presupuesto: a?.presupuesto ? nombreDe(PRESUPUESTOS, a.presupuesto) : null,
  };
}

/** Variables del plan validadas contra los catálogos. */
export function variablesPlan(p: Record<string, unknown>) {
  return {
    objetivo: texto(String(p.objetivo ?? ""), 60),
    kcal: num(p.kcal, 800, 6000),
    proteina_g: num(p.proteina_g, 0, 600),
    carbohidratos_g: num(p.carbohidratos_g, 0, 1000),
    grasa_g: num(p.grasa_g, 0, 400),
    estilo: lista(p.patron, PATRONES_DIETA),
    priorizar: lista(p.priorizar, PRIORIZAR),
    evitar: lista(p.evitar, EVITAR),
  };
}

/** Equivalentes limpios (0–15 por grupo) de los tiempos indicados. */
export function equivalentesLimpios(crudo: unknown, tiempos: TiempoComida[]): Equivalentes {
  const eq = (crudo ?? {}) as Record<string, Record<string, unknown>>;
  return Object.fromEntries(tiempos.map((t) => [t, Object.fromEntries(GRUPOS_SMAE.map((g) => [g.id, num(eq[t]?.[g.id], 0, 15) ?? 0]).filter(([, n]) => (n as number) > 0))]));
}

/** Equivalentes de un tiempo en forma legible para la IA. */
export function equivalentesParaIA(eq: Equivalentes, t: TiempoComida) {
  return {
    tiempo: t,
    nombre: TIEMPOS_COMIDA.find((x) => x.id === t)!.nombre,
    equivalentes: Object.entries(eq[t] ?? {}).map(([g, n]) => {
      const grupo = GRUPOS_SMAE.find((x) => x.id === (g as GrupoSmae))!;
      return { grupo: grupo.nombre, cantidad: n, ejemplo_de_porcion: grupo.ejemplo };
    }),
  };
}

/** Texto limpio de una línea (sin viñeta ni punto final). */
export const linea = (x: unknown, max = 120) => texto(String(x ?? ""), max).replace(/^\s*(?:[•\-*·]+|(?:paso\s*)?\d+[.):-])\s*/i, "").replace(/\.$/, "").trim();
