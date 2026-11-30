import { USO_PEPTIDOS } from "@/data/uso-peptidos";
import { RECETA_POR_ID } from "@/data/recetas";
import type { PlanEntreno, Sesion } from "@/lib/entrenamiento";
import { lunesDe, TIEMPOS, type Dia, type MenuGuardado, type TiempoId } from "@/lib/menu";

/**
 * Seguimiento (diario): lo que la persona hizo de su plan, sus hábitos del día, su peso y cintura, y los tratamientos
 * (péptidos y suplementos) que usa o va a empezar. Todo se guarda en su cuenta como el resto de sus datos.
 */

export type EstadoComida = "hecha" | "cambie" | "no";
export type EstadoSesion = "completa" | "parcial" | "no";

export type RegistroDia = {
  comidas?: Partial<Record<TiempoId, EstadoComida>>;
  ejercicio?: EstadoSesion;
  agua?: number;
  sueno?: number;
  /** 1 muy baja a 5 excelente. */
  energia?: number;
  /** Minutos de ejercicio hechos ese día (se guardan al registrar la sesión: completa = todos, a medias = la mitad). */
  minutosEjercicio?: number;
  /** Suplementos diarios tomados ese día (id del tratamiento → sí). */
  tomas?: Record<string, boolean>;
  /** Lo que midió un dispositivo conectado (anillo o reloj). Nunca reemplaza lo que la persona registró a mano. */
  reloj?: DatosReloj;
};

/** Resumen diario de un dispositivo conectado. */
export type DatosReloj = {
  fuente: "oura";
  pasos?: number;
  /** Minutos de actividad moderada o intensa. */
  minutosActivos?: number;
  /** Horas dormidas la noche que terminó ese día. */
  suenoH?: number;
  /** Frecuencia cardiaca más baja durante el sueño (latidos por minuto). */
  fcReposo?: number;
  /** Variabilidad de la frecuencia cardiaca durante el sueño (ms). */
  vfc?: number;
  /** Puntuación de recuperación del dispositivo (0 a 100). */
  recuperacion?: number;
  entrenos?: number;
  minutosEntreno?: number;
};

/** Conexión con un dispositivo. Las llaves de acceso van cifradas: solo el servidor puede leerlas. */
export type ConexionDispositivo = {
  cifrado: string;
  conectado: string;
  /** Última sincronización (fecha y hora ISO). */
  ultima?: string;
  /** Si la conexión dejó de funcionar (permiso retirado o vencido), se pide volver a conectar. */
  reconectar?: boolean;
};

/** ¿La persona registró algo a mano ese día? (Los datos del dispositivo no cuentan como registro). */
export const tieneRegistro = (r: RegistroDia | undefined) => !!r && Object.keys(r).some((k) => k !== "reloj");

/** Horas de sueño: lo que registró la persona o, si no, lo que midió su dispositivo. */
export const suenoDe = (r: RegistroDia) => r.sueno ?? r.reloj?.suenoH;

export type Medida = { fecha: string; pesoKg?: number; cinturaCm?: number };

export type EstadoTratamiento = "planeado" | "activo" | "pausado" | "terminado";
export type Frecuencia = "diaria" | "semanal" | "personalizada" | "ocasional";
export type Intensidad = "leve" | "moderado" | "fuerte";

export type Tratamiento = {
  id: string;
  tipo: "peptido" | "suplemento";
  /** Id en el catálogo (péptidos o suplementos). */
  ref: string;
  nombre: string;
  estado: EstadoTratamiento;
  /** Fecha de inicio (o la planeada, si aún no empieza). */
  inicio: string;
  fin?: string;
  frecuencia: Frecuencia;
  /** Cada cuántos días, cuando la frecuencia es "personalizada". */
  cadaDias?: number;
  /** Lo que la persona espera mejorar con el tratamiento (para registrar sus avances). */
  objetivo?: string;
  indicadoPorMedico: boolean;
  /** Indicación del médico (portal médico) de la que salió este tratamiento, para seguir sus ajustes de dosis. */
  indicacionId?: string;
  /** Historial de dosis: la última es la actual. */
  dosis: { desde: string; cantidad: string }[];
  aplicaciones: { fecha: string; cantidad: string; zona?: string }[];
  efectos: { fecha: string; lista: string[]; intensidad: Intensidad; nota?: string }[];
  /** Cómo va lo que buscaba: 1 (peor) a 5 (mucho mejor), con nota. */
  avances?: { fecha: string; puntaje: number; nota?: string }[];
  pesoInicio?: number;
  creado: string;
};

export type RevisionSemana = { creado: string; resumen: string; sugerencias: { area: "menu" | "ejercicio" | "habito"; texto: string; pedido?: string }[] };

export type Registro = {
  dias: Record<string, RegistroDia>;
  medidas: Medida[];
  tratamientos: Tratamiento[];
  /** Revisión con IA por semana (lunes AAAA-MM-DD). */
  revisiones?: Record<string, RevisionSemana>;
  /** Dispositivos conectados. */
  dispositivos?: { oura?: ConexionDispositivo };
};

export const REGISTRO_VACIO: Registro = { dias: {}, medidas: [], tratamientos: [], revisiones: {} };

export const EFECTOS = [
  "Náusea",
  "Vómito",
  "Diarrea",
  "Estreñimiento",
  "Dolor abdominal",
  "Reflujo o agruras",
  "Falta de apetito",
  "Cansancio",
  "Mareo",
  "Dolor de cabeza",
  "Molestia en la zona de aplicación",
  "Otro",
];

export const ZONAS = ["Abdomen", "Muslo", "Brazo"];

/** Identificador único para un tratamiento nuevo. */
export function nuevoId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

// ---------------------------------------------------------------- Fechas

export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function sumarDias(fecha: string, n: number): string {
  const d = new Date(fecha + "T12:00:00");
  d.setDate(d.getDate() + n);
  return iso(d);
}

export function diasEntre(a: string, b: string): number {
  return Math.round((new Date(b + "T12:00:00").getTime() - new Date(a + "T12:00:00").getTime()) / 86_400_000);
}

/** Número de semana ISO 8601: la semana 1 es la que tiene el primer jueves del año (lunes a domingo). */
export function numeroSemana(fecha: string): number {
  const d = new Date(fecha + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + 3 - ((d.getUTCDay() + 6) % 7)); // jueves de esa semana
  const primerJueves = new Date(Date.UTC(d.getUTCFullYear(), 0, 4, 12));
  primerJueves.setUTCDate(primerJueves.getUTCDate() + 3 - ((primerJueves.getUTCDay() + 6) % 7));
  return 1 + Math.round((d.getTime() - primerJueves.getTime()) / (7 * 86_400_000));
}

/** Índice del día en su semana (lunes = 0). */
export const indiceDia = (fecha: string) => (new Date(fecha + "T12:00:00").getDay() + 6) % 7;

// ---------------------------------------------------------------- Qué tocaba ese día

/** Las comidas del menú de ese día, si el menú es de esa semana. */
export function comidasDelDia(menu: MenuGuardado | null | undefined, fecha: string): { tiempo: TiempoId; nombre: string; receta: string }[] {
  if (!menu || menu.semana !== lunesDe(new Date(fecha + "T12:00:00"))) return [];
  const dia: Dia = menu.dias[indiceDia(fecha)] ?? {};
  return TIEMPOS.filter((t) => dia[t.id]).map((t) => ({ tiempo: t.id, nombre: t.nombre, receta: RECETA_POR_ID[dia[t.id]!]?.nombre ?? "" }));
}

/** La sesión de ejercicio de ese día, si el plan es de esa semana. */
export function sesionDelDia(plan: PlanEntreno | null | undefined, fecha: string): Sesion | null {
  if (!plan || plan.semana !== lunesDe(new Date(fecha + "T12:00:00"))) return null;
  return plan.dias[indiceDia(fecha)] ?? null;
}

export const dosisActual = (t: Tratamiento) => t.dosis.at(-1)?.cantidad ?? "";

/** Cada cuántos días toca el tratamiento (null si es ocasional). */
export function intervaloDias(t: Tratamiento): number | null {
  if (t.frecuencia === "diaria") return 1;
  if (t.frecuencia === "semanal") return 7;
  if (t.frecuencia === "personalizada") return t.cadaDias && t.cadaDias >= 1 ? Math.round(t.cadaDias) : null;
  return null;
}

export const ultimaAplicacion = (t: Tratamiento) => t.aplicaciones.map((a) => a.fecha).sort().at(-1);

/** Próxima aplicación de un tratamiento con intervalo (semanal, cada N días o diario): después de la última, o desde el inicio. */
export function proximaAplicacion(t: Tratamiento): string | null {
  const cada = intervaloDias(t);
  if (t.estado !== "activo" || !cada) return null;
  const ultima = ultimaAplicacion(t);
  return ultima ? sumarDias(ultima, cada) : t.inicio;
}

/** Zona sugerida para la siguiente aplicación: la que sigue a la última usada (rotación). */
export const siguienteZona = (t: Tratamiento) => ZONAS[(ZONAS.indexOf(t.aplicaciones.at(-1)?.zona ?? "") + 1) % ZONAS.length];

/** Días de retraso de la próxima aplicación (0 si va al día) y qué dice la etiqueta sobre una dosis olvidada. */
export function retrasoAplicacion(t: Tratamiento, hoy: string): { dias: number; consejo?: string } | null {
  const proxima = proximaAplicacion(t);
  if (!proxima) return null;
  const dias = Math.max(0, diasEntre(proxima, hoy));
  const olvido = t.tipo === "peptido" ? USO_PEPTIDOS[t.ref]?.esquema?.olvido : undefined;
  return { dias, consejo: dias > 0 && olvido ? olvido.texto : undefined };
}

/** En qué etapa del esquema de la etiqueta va la persona y cuándo empieza la siguiente. */
export function etapaEsquema(t: Tratamiento, hoy: string): { actual: { desdeSemana: number; cantidad: string }; indice: number; siguiente?: { desdeSemana: number; cantidad: string; fecha: string } } | null {
  const esquema = t.tipo === "peptido" ? USO_PEPTIDOS[t.ref]?.esquema : undefined;
  if (!esquema || t.estado === "planeado") return null;
  const semana = semanaDeTratamiento(t, hoy);
  let indice = 0;
  esquema.etapas.forEach((e, i) => {
    if (semana >= e.desdeSemana) indice = i;
  });
  const sig = esquema.etapas[indice + 1];
  return { actual: esquema.etapas[indice], indice, siguiente: sig ? { ...sig, fecha: sumarDias(t.inicio, (sig.desdeSemana - 1) * 7) } : undefined };
}

export type DiaCalendario = { fecha: string; aplicada: boolean; tocaba: boolean; proxima: boolean; futuro: boolean };

/** Calendario de las últimas `semanas` (lunes a domingo): qué días se aplicó, cuáles tocaba y cuál es la próxima. */
export function calendarioAplicaciones(t: Tratamiento, hoy: string, semanas = 8): DiaCalendario[][] {
  const cada = intervaloDias(t);
  const aplicadas = new Set(t.aplicaciones.map((a) => a.fecha));
  // Días en que tocaba: desde el inicio, cada N días, reanclando en cada aplicación real.
  const tocaba = new Set<string>();
  if (cada && t.estado !== "planeado") {
    let f = t.inicio;
    const fin = t.fin && t.fin < hoy ? t.fin : hoy;
    const fechas = [...aplicadas].sort();
    while (f <= fin) {
      tocaba.add(f);
      const siguienteReal = fechas.find((x) => x >= f);
      f = sumarDias(siguienteReal && siguienteReal <= sumarDias(f, cada) ? siguienteReal : f, cada);
    }
  }
  const proxima = proximaAplicacion(t);
  const lunesHoy = lunesDe(new Date(hoy + "T12:00:00"));
  return Array.from({ length: semanas }, (_, s) => {
    const lunes = sumarDias(lunesHoy, -7 * (semanas - 1 - s));
    return Array.from({ length: 7 }, (_, d) => {
      const fecha = sumarDias(lunes, d);
      return { fecha, aplicada: aplicadas.has(fecha), tocaba: tocaba.has(fecha), proxima: fecha === proxima, futuro: fecha > hoy };
    });
  });
}

/** Aplicaciones hechas contra las que tocaban desde el inicio (solo tratamientos con intervalo). */
export function cumplimientoAplicaciones(t: Tratamiento, hoy: string): { hechas: number; esperadas: number; porcentaje: number | null } {
  const cada = intervaloDias(t);
  const hechas = t.aplicaciones.filter((a) => a.fecha >= t.inicio && a.fecha <= hoy).length;
  if (!cada || t.estado === "planeado") return { hechas, esperadas: 0, porcentaje: null };
  const fin = t.fin && t.fin < hoy ? t.fin : hoy;
  const esperadas = Math.floor(Math.max(0, diasEntre(t.inicio, fin)) / cada) + 1;
  return { hechas, esperadas, porcentaje: Math.min(100, Math.round((hechas / esperadas) * 100)) };
}

/** Análisis clave del péptido: el último valor antes de empezar contra el más reciente desde que empezó. */
export function analisisDesdeInicio(t: Tratamiento, mediciones: { clave: string; valor: number; fecha: string }[], claves: string[]): { clave: string; antes?: { valor: number; fecha: string }; despues?: { valor: number; fecha: string } }[] {
  return claves
    .filter((c) => c !== "imc")
    .map((clave) => {
      const serie = mediciones.filter((m) => m.clave === clave).sort((a, b) => a.fecha.localeCompare(b.fecha));
      const antes = [...serie].reverse().find((m) => m.fecha <= t.inicio);
      const despues = [...serie].reverse().find((m) => m.fecha > t.inicio);
      return { clave, antes, despues };
    })
    .filter((x) => x.antes || x.despues);
}

/** Tratamientos que tocan ese día: suplementos diarios y aplicaciones semanales pendientes. */
export function tratamientosDelDia(registro: Registro, fecha: string): { t: Tratamiento; tipo: "toma" | "aplicacion"; hecho: boolean }[] {
  const out: { t: Tratamiento; tipo: "toma" | "aplicacion"; hecho: boolean }[] = [];
  for (const t of registro.tratamientos) {
    if (t.estado !== "activo" || t.inicio > fecha) continue;
    const aplicadoEseDia = t.aplicaciones.some((a) => a.fecha === fecha);
    if (t.frecuencia === "diaria") {
      out.push(t.tipo === "peptido" ? { t, tipo: "aplicacion", hecho: aplicadoEseDia } : { t, tipo: "toma", hecho: !!registro.dias[fecha]?.tomas?.[t.id] });
    } else if (t.frecuencia === "semanal" || t.frecuencia === "personalizada") {
      const proxima = proximaAplicacion(t);
      if (aplicadoEseDia || (proxima && proxima <= fecha)) out.push({ t, tipo: "aplicacion", hecho: aplicadoEseDia });
    }
  }
  return out;
}

/** Semana de tratamiento en la que va la persona (1 = la primera). */
export const semanaDeTratamiento = (t: Tratamiento, hoy: string) => Math.floor(Math.max(0, diasEntre(t.inicio, t.fin && t.fin < hoy ? t.fin : hoy)) / 7) + 1;

// ---------------------------------------------------------------- Resumen de la semana

export type ResumenSemanal = {
  lunes: string;
  comidas: { planeadas: number; registradas: number; cumplimiento: number | null };
  ejercicio: { planeadas: number; completas: number; parciales: number; minutos: number };
  agua: number | null;
  sueno: number | null;
  energia: number | null;
  diasRegistrados: number;
  racha: number;
  /** Tiempos de comida que más se saltan, p. ej. ["Desayuno"]. */
  seSalta: string[];
};

const promedio = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null);
const redondo = (x: number | null) => (x === null ? null : Math.round(x));

export function resumenSemanal(registro: Registro, menu: MenuGuardado | null | undefined, plan: PlanEntreno | null | undefined, hoy: string, lunes = lunesDe(new Date(hoy + "T12:00:00"))): ResumenSemanal {
  const dias = Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i)).filter((f) => f <= hoy);
  // Solo cuenta lo que ya existía: un menú o plan creado el sábado no tenía nada "planeado" de lunes a viernes.
  const desdeMenu = menu?.creado ? iso(new Date(menu.creado)) : "";
  const desdePlan = plan?.creado ? iso(new Date(plan.creado)) : "";
  let planeadas = 0;
  let registradas = 0;
  let puntos = 0;
  const saltos = new Map<string, number>();
  let sesiones = 0;
  let completas = 0;
  let parciales = 0;
  let minutos = 0;
  for (const f of dias) {
    const r = registro.dias[f] ?? {};
    for (const c of f >= desdeMenu ? comidasDelDia(menu, f) : []) {
      planeadas++;
      const e = r.comidas?.[c.tiempo];
      if (!e) continue;
      registradas++;
      puntos += e === "hecha" ? 1 : e === "cambie" ? 0.5 : 0;
      if (e === "no") saltos.set(c.nombre, (saltos.get(c.nombre) ?? 0) + 1);
    }
    const s = f >= desdePlan ? sesionDelDia(plan, f) : null;
    if (s && s.tipo !== "descanso") {
      sesiones++;
      if (r.ejercicio === "completa") {
        completas++;
        minutos += s.tipo === "cardio" ? s.minutos : Math.round(s.minutos * 0.4);
      } else if (r.ejercicio === "parcial") {
        parciales++;
        minutos += Math.round((s.tipo === "cardio" ? s.minutos : s.minutos * 0.4) / 2);
      }
    }
  }
  // Racha: días seguidos con algún registro, contando hacia atrás desde hoy (o ayer, si hoy aún no registra).
  let racha = 0;
  let f = tieneRegistro(registro.dias[hoy]) ? hoy : sumarDias(hoy, -1);
  while (tieneRegistro(registro.dias[f])) {
    racha++;
    f = sumarDias(f, -1);
  }
  const conDatos = dias.map((d) => registro.dias[d]).filter(Boolean) as RegistroDia[];
  const manuales = conDatos.filter(tieneRegistro);
  return {
    lunes,
    comidas: { planeadas, registradas, cumplimiento: registradas ? Math.round((puntos / registradas) * 100) : null },
    ejercicio: { planeadas: sesiones, completas, parciales, minutos },
    agua: promedio(manuales.map((d) => d.agua).filter((x): x is number => x !== undefined)),
    sueno: promedio(conDatos.map(suenoDe).filter((x): x is number => x !== undefined)),
    energia: promedio(manuales.map((d) => d.energia).filter((x): x is number => x !== undefined)),
    diasRegistrados: manuales.length,
    racha,
    seSalta: [...saltos.entries()].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).map(([n]) => n),
  };
}

/** Efectos fuertes o de alarma recientes que ameritan atención médica. */
export function alertaEfectos(t: Tratamiento): string | null {
  const recientes = t.efectos.filter((e) => e.intensidad === "fuerte").map((e) => e.lista).flat();
  if (!recientes.length) return null;
  const glp1 = ["semaglutida", "tirzepatida", "liraglutida", "retatrutida"].includes(t.ref);
  if (glp1 && recientes.includes("Dolor abdominal"))
    return "Un dolor abdominal fuerte que no se quita, sobre todo con vómito, puede ser pancreatitis: acude a urgencias.";
  return "Registraste un efecto fuerte. Si no mejora o te preocupa, busca atención médica hoy y avisa a quien te indicó el tratamiento.";
}

// ---------------------------------------------------------------- Evolución

export type SemanaHistorial = {
  lunes: string;
  diasRegistrados: number;
  /** Cumplimiento de las comidas que registró esa semana (0 a 100). */
  cumplimiento: number | null;
  sesiones: number;
  minutos: number;
  agua: number | null;
  sueno: number | null;
  energia: number | null;
  peso: number | null;
  cintura: number | null;
  /** Del dispositivo conectado: promedios diarios de la semana. */
  pasos: number | null;
  fcReposo: number | null;
};

/**
 * Las últimas `n` semanas, calculadas solo con lo registrado (los menús y planes de semanas pasadas ya no existen,
 * así que el cumplimiento es sobre lo que la persona registró).
 */
export function historialSemanas(registro: Registro, hoy: string, n = 8): SemanaHistorial[] {
  const lunesHoy = lunesDe(new Date(hoy + "T12:00:00"));
  return Array.from({ length: n }, (_, i) => sumarDias(lunesHoy, -7 * (n - 1 - i))).map((lunes) => {
    const dias = Array.from({ length: 7 }, (_, d) => sumarDias(lunes, d)).filter((f) => f <= hoy);
    const todos = dias.map((f) => registro.dias[f]).filter((r): r is RegistroDia => !!r);
    const regs = todos.filter(tieneRegistro);
    const reloj = todos.map((r) => r.reloj).filter((x): x is DatosReloj => !!x);
    let registradas = 0;
    let puntos = 0;
    let sesiones = 0;
    let minutos = 0;
    for (const r of regs) {
      for (const e of Object.values(r.comidas ?? {})) {
        registradas++;
        puntos += e === "hecha" ? 1 : e === "cambie" ? 0.5 : 0;
      }
      if (r.ejercicio === "completa") sesiones++;
      else if (r.ejercicio === "parcial") sesiones += 0.5;
      minutos += r.minutosEjercicio ?? 0;
    }
    // Días sin sesión registrada a mano: cuentan los entrenamientos que detectó el dispositivo.
    for (const r of todos) if (r.minutosEjercicio === undefined && r.reloj?.minutosEntreno) minutos += r.reloj.minutosEntreno;
    const medidas = registro.medidas.filter((m) => m.fecha >= lunes && m.fecha <= sumarDias(lunes, 6));
    return {
      lunes,
      diasRegistrados: regs.length,
      cumplimiento: registradas ? Math.round((puntos / registradas) * 100) : null,
      sesiones,
      minutos,
      agua: promedio(regs.map((r) => r.agua).filter((x): x is number => x !== undefined)),
      sueno: promedio(todos.map(suenoDe).filter((x): x is number => x !== undefined)),
      energia: promedio(regs.map((r) => r.energia).filter((x): x is number => x !== undefined)),
      peso: medidas.filter((m) => m.pesoKg).at(-1)?.pesoKg ?? null,
      cintura: medidas.filter((m) => m.cinturaCm).at(-1)?.cinturaCm ?? null,
      pasos: redondo(promedio(reloj.map((x) => x.pasos).filter((x): x is number => x !== undefined))),
      fcReposo: redondo(promedio(reloj.map((x) => x.fcReposo).filter((x): x is number => x !== undefined))),
    };
  });
}

/** Primera y última medición de peso y de cintura. */
export function medidasInicioYAhora(registro: Registro): { peso?: [Medida, Medida]; cintura?: [Medida, Medida] } {
  const pesos = registro.medidas.filter((m) => m.pesoKg);
  const cinturas = registro.medidas.filter((m) => m.cinturaCm);
  return {
    peso: pesos.length >= 2 ? [pesos[0], pesos.at(-1)!] : undefined,
    cintura: cinturas.length >= 2 ? [cinturas[0], cinturas.at(-1)!] : undefined,
  };
}
