import { EJERCICIOS, EJERCICIO_POR_ID } from "@/data/ejercicios";
import type { Ejercicio, Equipo, Molestia, Patron } from "@/data/ejercicios/tipos";
import type { Contexto } from "@/lib/motor";
import type { PreferenciasEntreno } from "@/lib/tipos";

/**
 * Plan de ejercicio semanal. El motor decide lo que importa para la seguridad: qué ejercicios son aptos (equipo,
 * molestias, impacto, nivel), la estructura de la semana y la dosis (series, repeticiones, minutos). Si una IA elige
 * los ejercicios, lo hace solo entre los aptos y la app vuelve a validar su respuesta.
 * Metas de referencia: OMS 2020 (150 a 300 min de actividad moderada y 2 o más días de fuerza a la semana).
 */

export const DIAS_SEMANA = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

export const LUGARES: { id: PreferenciasEntreno["lugar"]; texto: string }[] = [
  { id: "cuerpo", texto: "En casa, solo con mi cuerpo" },
  { id: "casa", texto: "En casa, con mancuernas o ligas" },
  { id: "gimnasio", texto: "En el gimnasio" },
  { id: "parque", texto: "En un parque o al aire libre" },
];
export const MOLESTIAS: { id: Molestia; texto: string }[] = [
  { id: "rodillas", texto: "Rodillas" },
  { id: "espalda", texto: "Espalda baja" },
  { id: "hombros", texto: "Hombros" },
];

const EQUIPO_POR_LUGAR: Record<PreferenciasEntreno["lugar"], Equipo[]> = {
  cuerpo: ["ninguno", "silla"],
  casa: ["ninguno", "silla", "mancuernas", "ligas"],
  gimnasio: ["ninguno", "silla", "mancuernas", "ligas", "gimnasio", "barra"],
  parque: ["ninguno", "silla", "barra"],
};

export type TipoSesion = "fuerza" | "cardio" | "descanso";
export type Plantilla = "completo_a" | "completo_b" | "inferior" | "superior" | "movilidad";

export type Sesion = {
  tipo: TipoSesion;
  titulo: string;
  plantilla?: Plantilla;
  minutos: number;
  calentamiento: string[];
  /** Ejercicios principales: de fuerza en días de fuerza, uno de cardio en días de cardio. */
  ejercicios: string[];
  enfriamiento: string[];
  intervalos?: boolean;
  /** Frase corta para motivar ese día (la escribe la IA). */
  nota?: string;
};

export type PlanEntreno = {
  semana: string;
  creado: string;
  semilla: number;
  dias: Sesion[];
  fuente: "motor" | "ia";
  resumen?: string;
};

// ---------------------------------------------------------------- Qué le conviene

export type RestriccionesEntreno = {
  bloqueo?: string;
  avisos: string[];
  /** 1 principiante, 2 intermedio, 3 avanzado. */
  nivel: 1 | 2 | 3;
  soloBajoImpacto: boolean;
  /** Con enfermedad del corazón: solo actividad suave hasta la valoración médica. */
  suave: boolean;
  equipo: Equipo[];
  molestias: Molestia[];
  prefs: PreferenciasEntreno;
};

export function nivelPersona(c: Contexto): 1 | 2 | 3 {
  const min = c.h("minutos_semana");
  const fuerza = c.h("fuerza_dias");
  let n: 1 | 2 | 3 = !min || min === "0" || min === "<75" ? 1 : min === "75-149" ? 2 : fuerza === "2+" ? 3 : 2;
  if (c.edad >= 65 && n > 2) n = 2;
  return n;
}

export function restriccionesEntreno(c: Contexto, prefs: PreferenciasEntreno): RestriccionesEntreno {
  const suave = c.tiene("cardiovascular");
  const r: RestriccionesEntreno = {
    avisos: [],
    nivel: suave ? 1 : nivelPersona(c),
    soloBajoImpacto: suave || c.edad >= 60 || c.imc >= 32 || prefs.molestias.includes("rodillas"),
    suave,
    equipo: EQUIPO_POR_LUGAR[prefs.lugar],
    molestias: prefs.molestias.filter((m): m is Molestia => ["rodillas", "espalda", "hombros"].includes(m)),
    prefs,
  };
  if (c.tiene("embarazo"))
    r.bloqueo =
      "En el embarazo el ejercicio suele ser muy recomendable, pero la rutina debe ajustarla tu médico según tu trimestre y tu salud. Pídele que te diga qué sí y qué no.";
  if (suave)
    r.avisos.push(
      "Por tu enfermedad del corazón, este plan es suave (caminar y movilidad). Antes de subir la intensidad, pide a tu médico una valoración, como una prueba de esfuerzo.",
    );
  if ((c.v("glucosa") ?? 0) >= 126 || (c.v("hba1c") ?? 0) >= 6.5 || c.tiene("diabetes"))
    r.avisos.push("Con azúcar alta o diabetes, platica con tu médico antes del ejercicio intenso. Si usas insulina, ten a la mano algo dulce por si te baja el azúcar.");
  if (c.tiene("hipertension")) r.avisos.push("Por tu presión: no contengas la respiración al hacer fuerza (exhala al subir) y evita cargas máximas.");
  if (r.molestias.length)
    r.avisos.push("Si un ejercicio te causa dolor (no solo cansancio), detente. Si la molestia dura más de 2 semanas, consulta a un médico o fisioterapeuta.");
  return r;
}

export function esApto(e: Ejercicio, r: RestriccionesEntreno): boolean {
  if (!e.equipo.every((q) => r.equipo.includes(q))) return false;
  if (e.evitarSi.some((m) => r.molestias.includes(m))) return false;
  if (r.soloBajoImpacto && e.impacto === "alto") return false;
  if (e.nivel > r.nivel) return false;
  return true;
}

export const ejerciciosAptos = (r: RestriccionesEntreno) => EJERCICIOS.filter((e) => esApto(e, r));

// ---------------------------------------------------------------- Dosis

/** Series, repeticiones o tiempo y descanso, según el nivel. Lo decide siempre el motor, nunca la IA. */
export function dosis(e: Ejercicio, r: RestriccionesEntreno, minutosCardio = 20): string {
  if (e.tipo === "cardio") return `${minutosCardio} minutos`;
  if (e.tipo === "movilidad") return e.medida === "reps" ? "8 a 10 repeticiones" : "30 segundos (por lado, si aplica)";
  const series = { 1: 2, 2: 3, 3: 4 }[r.nivel];
  if (e.medida === "segundos") return `${series} × ${{ 1: 20, 2: 30, 3: 45 }[r.nivel]} segundos · descansa 45 s`;
  return `${series} × ${{ 1: "10 a 12", 2: "8 a 12", 3: "6 a 10" }[r.nivel]} repeticiones · descansa ${{ 1: "60 s", 2: "60 a 90 s", 3: "90 s" }[r.nivel]}`;
}

export function intensidadCardio(r: RestriccionesEntreno, intervalos?: boolean): string {
  if (r.suave) return "Suave: puedes platicar sin esfuerzo.";
  if (intervalos) return "Intervalos: 1 minuto fuerte y 2 minutos suave, repite. Calienta 5 minutos antes.";
  return "Moderada: puedes hablar, pero no cantar.";
}

// ---------------------------------------------------------------- Estructura de la semana

const PLANTILLAS: Record<Exclude<Plantilla, "movilidad">, Patron[]> = {
  completo_a: ["sentadilla", "empuje_horizontal", "bisagra", "jalon_horizontal", "core", "zancada", "empuje_vertical"],
  completo_b: ["zancada", "empuje_vertical", "gluteo", "jalon_vertical", "core", "sentadilla", "brazos"],
  inferior: ["sentadilla", "bisagra", "zancada", "gluteo", "core", "pantorrilla", "core"],
  superior: ["empuje_horizontal", "jalon_horizontal", "empuje_vertical", "jalon_vertical", "brazos", "core", "brazos"],
};
const TITULOS: Record<Plantilla, string> = {
  completo_a: "Fuerza: cuerpo completo A",
  completo_b: "Fuerza: cuerpo completo B",
  inferior: "Fuerza: piernas y glúteo",
  superior: "Fuerza: pecho, espalda y brazos",
  movilidad: "Movilidad y fuerza suave",
};
/** Si no hay ejercicio apto para un patrón (p. ej. zancadas con dolor de rodilla), se usa otro parecido. */
const RESPALDO: Partial<Record<Patron, Patron[]>> = {
  zancada: ["gluteo", "sentadilla"],
  sentadilla: ["gluteo"],
  bisagra: ["gluteo"],
  jalon_vertical: ["jalon_horizontal"],
  empuje_vertical: ["empuje_horizontal"],
  pantorrilla: ["core"],
  brazos: ["core"],
};

type Dia = { tipo: TipoSesion; plantilla?: Plantilla; intervalos?: boolean; largo?: boolean };
const F = (plantilla: Plantilla): Dia => ({ tipo: "fuerza", plantilla });
const C = (extra: Partial<Dia> = {}): Dia => ({ tipo: "cardio", ...extra });
const D: Dia = { tipo: "descanso" };

/** Días de entrenamiento repartidos en la semana, de lunes a domingo. */
const SEMANAS: Record<number, Dia[]> = {
  2: [F("completo_a"), D, D, F("completo_b"), D, D, D],
  3: [F("completo_a"), D, C(), D, F("completo_b"), D, D],
  4: [F("completo_a"), C(), D, F("completo_b"), D, C({ largo: true }), D],
  5: [F("inferior"), C(), F("superior"), D, F("completo_a"), C({ largo: true }), D],
  6: [F("inferior"), C(), F("superior"), C({ intervalos: true }), F("completo_a"), C({ largo: true }), D],
};

function principalesPorMinutos(minutos: number): number {
  return minutos <= 20 ? 4 : minutos <= 30 ? 5 : minutos <= 45 ? 6 : 7;
}

function azar(semilla: number) {
  let t = semilla >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** Elige el mejor ejercicio apto para un patrón: cercano al nivel de la persona, poco usado en la semana y con algo de azar. */
function elegir(aptos: Ejercicio[], patron: Patron, excluir: Set<string>, usos: Map<string, number>, r: RestriccionesEntreno, rnd: () => number): Ejercicio | undefined {
  for (const p of [patron, ...(RESPALDO[patron] ?? [])]) {
    const opciones = aptos.filter((e) => e.patron === p && !excluir.has(e.id));
    if (!opciones.length) continue;
    return opciones
      .map((e) => ({ e, p: -Math.abs(r.nivel - e.nivel) - 1.5 * (usos.get(e.id) ?? 0) + rnd() * 1.5 }))
      .sort((a, b) => b.p - a.p)[0].e;
  }
  return undefined;
}

function elegirVarios(aptos: Ejercicio[], filtro: (e: Ejercicio) => boolean, n: number, usos: Map<string, number>, rnd: () => number): string[] {
  return aptos
    .filter(filtro)
    .map((e) => ({ e, p: -(usos.get(e.id) ?? 0) + rnd() }))
    .sort((a, b) => b.p - a.p)
    .slice(0, n)
    .map(({ e }) => {
      usos.set(e.id, (usos.get(e.id) ?? 0) + 1);
      return e.id;
    });
}

export function lunesDe(fecha = new Date()): string {
  const d = new Date(fecha);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export type ResultadoEntreno = { plan: PlanEntreno } | { error: string };

export function armarPlan(c: Contexto, prefs: PreferenciasEntreno, semilla = Date.now() % 1_000_000): ResultadoEntreno {
  const r = restriccionesEntreno(c, prefs);
  if (r.bloqueo) return { error: r.bloqueo };
  const aptos = ejerciciosAptos(r);
  if (!aptos.some((e) => e.tipo === "cardio") || !aptos.some((e) => e.tipo === "movilidad"))
    return { error: "No encontramos suficientes ejercicios para tus condiciones. Revisa dónde entrenas o tus molestias." };

  const rnd = azar(semilla);
  const usos = new Map<string, number>();
  const minutos = prefs.minutos;
  const semana = SEMANAS[Math.min(6, Math.max(2, prefs.dias))];

  const dias: Sesion[] = semana.map((d) => {
    const calentamiento = elegirVarios(aptos, (e) => e.tipo === "movilidad" && e.medida === "reps", 2, usos, rnd);
    const enfriamiento = elegirVarios(aptos, (e) => e.tipo === "movilidad" && e.medida === "segundos", 2, usos, rnd);

    if (d.tipo === "descanso")
      return { tipo: "descanso", titulo: "Descanso activo", minutos: 0, calentamiento: [], ejercicios: [], enfriamiento: [] };

    if (d.tipo === "cardio" || r.suave) {
      // Con enfermedad del corazón, los días de fuerza se vuelven caminata suave más movilidad.
      const bajo = aptos.filter((e) => e.tipo === "cardio" && (r.suave ? e.nivel === 1 && e.impacto === "bajo" : true));
      const cardio = elegirVarios(bajo, () => true, 1, usos, rnd);
      const largo = d.largo ? Math.round(minutos * 1.3) : minutos;
      if (r.suave && d.tipo === "fuerza")
        return {
          tipo: "fuerza",
          plantilla: "movilidad",
          titulo: TITULOS.movilidad,
          minutos,
          calentamiento,
          ejercicios: elegirVarios(aptos, (e) => e.tipo === "movilidad", 5, usos, rnd),
          enfriamiento,
        };
      return {
        tipo: "cardio",
        titulo: d.intervalos && r.nivel >= 2 ? "Cardio por intervalos" : d.largo ? "Cardio largo" : "Cardio",
        minutos: largo,
        calentamiento: [],
        ejercicios: cardio,
        enfriamiento: enfriamiento.slice(0, 1),
        intervalos: d.intervalos && r.nivel >= 2,
      };
    }

    const patrones = PLANTILLAS[d.plantilla as Exclude<Plantilla, "movilidad">].slice(0, principalesPorMinutos(minutos));
    const enSesion = new Set<string>();
    const ejercicios: string[] = [];
    for (const p of patrones) {
      const e = elegir(aptos.filter((x) => x.tipo === "fuerza"), p, enSesion, usos, r, rnd);
      if (!e) continue;
      enSesion.add(e.id);
      usos.set(e.id, (usos.get(e.id) ?? 0) + 1);
      ejercicios.push(e.id);
    }
    return { tipo: "fuerza", plantilla: d.plantilla, titulo: TITULOS[d.plantilla!], minutos, calentamiento, ejercicios, enfriamiento };
  });

  return { plan: { semana: lunesDe(), creado: new Date().toISOString(), semilla, dias, fuente: "motor" } };
}

// ---------------------------------------------------------------- Validación de respuestas de la IA

/**
 * Revisa los ejercicios que propone la IA para cada día: deben ser aptos, del tipo correcto (fuerza en días de fuerza,
 * cardio en días de cardio) y sin repetirse en la sesión; entre 3 y 8 en fuerza. Si un día no cumple, se queda el del motor.
 */
export function validarPlan(
  base: PlanEntreno,
  propuestos: { ejercicios: string[]; nota?: string }[],
  c: Contexto,
  prefs: PreferenciasEntreno,
): { dias: Sesion[]; corregidos: number } {
  const r = restriccionesEntreno(c, prefs);
  let corregidos = 0;
  const dias = base.dias.map((s, i) => {
    const nota = (propuestos[i]?.nota ?? "").slice(0, 160) || undefined;
    if (s.tipo === "descanso" || s.plantilla === "movilidad") return { ...s, nota };
    const ids = [...new Set(propuestos[i]?.ejercicios ?? [])].filter((id) => {
      const e = EJERCICIO_POR_ID[id];
      return e && esApto(e, r) && e.tipo === (s.tipo === "cardio" ? "cardio" : "fuerza");
    });
    const ok = s.tipo === "cardio" ? ids.length >= 1 : ids.length >= 3;
    if (!ok) {
      corregidos++;
      return { ...s, nota };
    }
    return { ...s, nota, ejercicios: s.tipo === "cardio" ? ids.slice(0, 1) : ids.slice(0, 8) };
  });
  return { dias, corregidos };
}

/** Cambia un ejercicio por otro apto del mismo tipo de movimiento que no esté ya en la sesión. */
export function cambiarEjercicio(plan: PlanEntreno, dia: number, indice: number, c: Contexto, prefs: PreferenciasEntreno): PlanEntreno {
  const r = restriccionesEntreno(c, prefs);
  const sesion = plan.dias[dia];
  const actual = EJERCICIO_POR_ID[sesion.ejercicios[indice]];
  if (!actual) return plan;
  const usos = new Map<string, number>();
  for (const s of plan.dias) for (const id of s.ejercicios) usos.set(id, (usos.get(id) ?? 0) + 1);
  const aptos = ejerciciosAptos(r).filter((e) => e.tipo === actual.tipo);
  const nuevo = elegir(aptos, actual.patron, new Set(sesion.ejercicios), usos, r, azar(Date.now() % 1_000_000));
  if (!nuevo) return plan;
  const ejercicios = sesion.ejercicios.map((id, i) => (i === indice ? nuevo.id : id));
  return { ...plan, dias: plan.dias.map((s, i) => (i === dia ? { ...s, ejercicios } : s)) };
}

/** Plan que ya no es apto (p. ej. si la persona cambió sus molestias o su lugar después de crearlo). */
export function ejerciciosNoAptos(plan: PlanEntreno, c: Contexto, prefs: PreferenciasEntreno): string[] {
  const r = restriccionesEntreno(c, prefs);
  const ids = plan.dias.flatMap((s) => [...s.calentamiento, ...s.ejercicios, ...s.enfriamiento]);
  return [...new Set(ids)].filter((id) => !EJERCICIO_POR_ID[id] || !esApto(EJERCICIO_POR_ID[id], r));
}

/** Minutos de actividad aeróbica y días de fuerza de la semana, para compararlos con la meta de la OMS. */
export function resumenSemana(plan: PlanEntreno): { cardio: number; fuerza: number } {
  return {
    cardio: plan.dias.filter((s) => s.tipo === "cardio").reduce((t, s) => t + s.minutos, 0),
    fuerza: plan.dias.filter((s) => s.tipo === "fuerza" && s.plantilla !== "movilidad").length,
  };
}
