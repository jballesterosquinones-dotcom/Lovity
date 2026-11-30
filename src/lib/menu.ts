import type { GrupoAlimento } from "@/data/alimentacion";
import { RECETAS, RECETA_POR_ID } from "@/data/recetas";
import { INGREDIENTES, PASILLOS, type Pasillo, type Unidad } from "@/data/recetas/ingredientes";
import type { Etiqueta, Momento, Receta } from "@/data/recetas/tipos";
import { recomendacionesNutricion, type Contexto } from "@/lib/motor";

/**
 * Menú semanal. El motor decide qué recetas son aptas para la persona (alergias, tipo de alimentación, lo que no
 * come, tiempo, presupuesto y lo que detectaron sus análisis) y las combina en una semana variada. Si más adelante
 * una IA elige entre las aptas, estas reglas siguen siendo las que garantizan la seguridad.
 */

export const MOMENTOS: Momento[] = ["desayuno", "colacion", "comida", "cena"];
export const NOMBRE_MOMENTO: Record<Momento, string> = { desayuno: "Desayuno", colacion: "Colación", comida: "Comida", cena: "Cena" };

/** Los tiempos de comida de cada día: dos colaciones, como en un plan de alimentación típico. */
export type TiempoId = "desayuno" | "colacion" | "comida" | "colacion_tarde" | "cena";
export const TIEMPOS: { id: TiempoId; momento: Momento; nombre: string }[] = [
  { id: "desayuno", momento: "desayuno", nombre: "Desayuno" },
  { id: "colacion", momento: "colacion", nombre: "Colación de media mañana" },
  { id: "comida", momento: "comida", nombre: "Comida" },
  { id: "colacion_tarde", momento: "colacion", nombre: "Colación de la tarde" },
  { id: "cena", momento: "cena", nombre: "Cena" },
];
export const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

export const NOMBRE_ETIQUETA: Partial<Record<Etiqueta, string>> = {
  fibra: "Alta en fibra",
  proteina: "Alta en proteína",
  bajo_ig: "Cuida tu azúcar",
  grasa_saludable: "Grasas saludables",
  omega3: "Con omega-3",
  hierro: "Rica en hierro",
  ligera: "Ligera",
  bajo_sodio: "Baja en sodio",
};

/** Receta de cada tiempo del día (los menús anteriores no tienen la colación de la tarde). */
export type Dia = Partial<Record<TiempoId, string>>;

export type MenuGuardado = {
  /** Lunes de la semana del menú (AAAA-MM-DD). */
  semana: string;
  creado: string;
  semilla: number;
  dias: Dia[];
  /** "motor" si lo armaron las reglas; "ia" si lo eligió la IA entre las recetas aptas. */
  fuente: "motor" | "ia";
  resumen?: string;
};

// ---------------------------------------------------------------- Qué puede comer

export function gruposDe(r: Receta): GrupoAlimento[] {
  return [...new Set(r.ingredientes.flatMap(([id]) => INGREDIENTES[id]?.grupos ?? []))];
}

const normalizar = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim();

/** Palabras que la gente escribe y los ingredientes a los que se refieren (ya en singular y sin acentos). */
const SINONIMOS: Record<string, string[]> = {
  picante: ["chile", "chipotle"],
  picoso: ["chile", "chipotle"],
  irritante: ["chile", "chipotle"],
  "carne roja": ["res", "bistec", "cerdo"],
  res: ["res", "bistec"],
  puerco: ["cerdo"],
  lacteo: ["leche", "yogur", "queso", "requeson", "crema"],
  pescado: ["pescado", "salmon", "atun", "sardina", "tilapia", "basa", "huachinango"],
  marisco: ["marisco", "camaron", "pulpo", "calamar"],
  nuez: ["nuez", "nuez de la india", "almendra", "cacahuate"],
  tomate: ["jitomate"],
};

/** Singular aproximado de una palabra ya normalizada: "nueces" → "nuez", "mariscos" → "marisco", "res" → "res". */
const singular = (w: string) => (w.length <= 3 ? w : w.replace(/ces$/, "z").replace(/([aeiou])s$/, "$1").replace(/([^aeiou])es$/, "$1"));

/** Frases de "lo que no come" en singular: "cebollas, hígado, picante" → ["cebolla", "higado", "chile", "chipotle"]. */
export function palabrasNoCome(texto: string): string[] {
  return texto
    .split(/[,;\n.]|\sy\s|\so\s/)
    .map((p) => normalizar(p).split(/\s+/).map(singular).join(" "))
    .filter((p) => p.length >= 3)
    .flatMap((p) => SINONIMOS[p] ?? [p]);
}

/** Si un texto (nombre de receta o ingrediente) contiene la frase como palabras completas: "res" no coincide con "fresas". */
function contienePalabra(texto: string, frase: string): boolean {
  const palabras = texto.split(/[^a-z0-9]+/).map(singular);
  const buscada = frase.split(" ");
  return palabras.some((_, i) => buscada.every((b, j) => palabras[i + j] === b));
}

export type Restricciones = {
  /** Si no conviene un menú automático, el porqué. */
  bloqueo?: string;
  avisos: string[];
  maxMinutos?: number;
  maxCosto: 1 | 2 | 3;
  /** Peso de cada etiqueta al elegir (negativo = evitar en lo posible). */
  preferir: Partial<Record<Etiqueta, number>>;
  /** Etiquetas que no pueden aparecer. */
  excluir: Etiqueta[];
  /** Por qué se prefiere cada etiqueta, para explicarle a la persona. */
  motivos: Partial<Record<Etiqueta, string>>;
  noCome: string[];
  personas: number;
  kcalObjetivo: number;
};

const sumar = (r: Restricciones, etiqueta: Etiqueta, peso: number, motivo?: string) => {
  r.preferir[etiqueta] = (r.preferir[etiqueta] ?? 0) + peso;
  if (motivo && !r.motivos[etiqueta]) r.motivos[etiqueta] = motivo;
};

/** Energía orientativa del día (Mifflin-St Jeor por actividad), con déficit moderado si la meta es bajar de peso. */
function kcalDelDia(c: Contexto, bajar: boolean): number {
  const p = c.perfil;
  const basal = 10 * p.pesoKg + 6.25 * p.estaturaCm - 5 * c.edad + (c.sexo === "M" ? 5 : -161);
  const act = c.h("minutos_semana");
  const factor = act === "300+" ? 1.65 : act === "150-299" ? 1.55 : act === "75-149" ? 1.45 : act === "<75" ? 1.375 : 1.25;
  const total = basal * factor - (bajar ? 500 : 0);
  return Math.round(Math.max(total, c.sexo === "F" ? 1200 : 1500) / 50) * 50;
}

export function restricciones(c: Contexto): Restricciones {
  const a = c.perfil.alimentacion;
  const r: Restricciones = {
    avisos: [],
    maxCosto: a?.presupuesto === "economico" ? 2 : 3,
    maxMinutos: a?.tiempoCocina === "poco" ? 20 : a?.tiempoCocina === "medio" ? 35 : undefined,
    preferir: {},
    excluir: [],
    motivos: {},
    noCome: palabrasNoCome(a?.noCome ?? ""),
    personas: a?.personas === "5+" ? 5 : Number(a?.personas ?? 1) || 1,
    kcalObjetivo: 0,
  };

  if (c.tiene("trastorno_alimentario"))
    r.bloqueo =
      "Con un trastorno de la conducta alimentaria, un menú automático puede hacerte daño. Lo ideal es armar tu alimentación con un nutriólogo y tu equipo de salud.";
  else if (c.tiene("embarazo"))
    r.bloqueo = "En el embarazo y la lactancia tus necesidades cambian mucho. Lo ideal es que un nutriólogo arme tu alimentación contigo.";
  else if (c.tiene("renal") || (c.v("tfge") ?? 100) < 30)
    r.bloqueo = "Con enfermedad de los riñones, la alimentación (proteína, sodio, potasio y fósforo) debe ajustarla un nutriólogo contigo.";

  if (c.tiene("diabetes") && c.toma("antidiabeticos"))
    r.avisos.push("Si usas insulina u otros medicamentos para el azúcar, platica con tu médico antes de cambiar tu alimentación: puede ser necesario ajustar la dosis.");

  const recs = new Set(recomendacionesNutricion(c).map((x) => x.id));
  sumar(r, "fibra", 1);
  if (recs.has("nut-colesterol")) {
    sumar(r, "fibra", 3, "por tu colesterol");
    sumar(r, "grasa_saludable", 2, "por tu colesterol");
    sumar(r, "omega3", 1, "por tu colesterol");
  }
  if (recs.has("nut-trigliceridos")) {
    sumar(r, "bajo_ig", 2, "por tus triglicéridos");
    sumar(r, "omega3", 2, "por tus triglicéridos");
  }
  if (recs.has("nut-glucosa")) {
    sumar(r, "bajo_ig", 3, "por tu azúcar");
    sumar(r, "fibra", 2, "por tu azúcar");
  }
  const bajar = recs.has("nut-peso");
  if (bajar) {
    sumar(r, "ligera", 2, "para bajar de peso");
    sumar(r, "proteina", 1, "para cuidar tu músculo mientras bajas");
  }
  if (recs.has("nut-proteina")) sumar(r, "proteina", 3, c.quiere("musculo") ? "para ganar músculo" : "para cuidar tu músculo");
  if (recs.has("nut-hierro-bajo")) sumar(r, "hierro", 3, "por tu hierro bajo");
  if (recs.has("nut-hierro-alto")) sumar(r, "hierro", -2);
  if (recs.has("nut-acido-urico")) r.excluir.push("alta_purinas");
  if (c.tiene("hipertension")) sumar(r, "bajo_sodio", 2, "por tu presión");
  if (c.quiere("corazon")) sumar(r, "grasa_saludable", 1, "para cuidar tu corazón");

  r.kcalObjetivo = kcalDelDia(c, bajar);
  return r;
}

/** Si la receta es apta para la persona, sin excepción: alergias, tipo de alimentación, lo que no come y límites. */
export function esApta(receta: Receta, c: Contexto, r: Restricciones): boolean {
  if (gruposDe(receta).some((g) => !c.come(g))) return false;
  if (receta.etiquetas.some((e) => r.excluir.includes(e))) return false;
  if (receta.costo > r.maxCosto) return false;
  // En colaciones no se limita el tiempo: casi todas son rápidas y las demás se preparan con anticipación.
  if (r.maxMinutos && receta.momento !== "colacion" && receta.minutos > r.maxMinutos) return false;
  if (r.noCome.length) {
    const textos = [receta.nombre, ...receta.ingredientes.map(([id]) => INGREDIENTES[id]?.nombre ?? id)].map(normalizar);
    if (r.noCome.some((p) => textos.some((t) => contienePalabra(t, p)))) return false;
  }
  return true;
}

export function recetasAptas(c: Contexto, r = restricciones(c)): Receta[] {
  return RECETAS.filter((x) => esApta(x, c, r));
}

/** Por qué esta receta te conviene, p. ej. ["Alta en fibra · por tu colesterol"]. */
export function porQueTeConviene(receta: Receta, r: Restricciones): string[] {
  return receta.etiquetas
    .filter((e) => (r.preferir[e] ?? 0) > 1 && r.motivos[e])
    .sort((x, y) => (r.preferir[y] ?? 0) - (r.preferir[x] ?? 0))
    .slice(0, 2)
    .map((e) => `${NOMBRE_ETIQUETA[e]} · ${r.motivos[e]}`);
}

// ---------------------------------------------------------------- Armar la semana

/** Generador pseudoaleatorio con semilla: el mismo menú se puede reconstruir y "Crear otro" da uno distinto. */
function azar(semilla: number) {
  let t = semilla >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

const puntaje = (receta: Receta, r: Restricciones) => receta.etiquetas.reduce((s, e) => s + (r.preferir[e] ?? 0), 0);

/** Familia de platillo por sus primeras palabras ("tostadas de atun", "tofu a la"): evita dos parecidos el mismo día. */
export const familia = (x: Receta) => normalizar(x.nombre).split(" ").slice(0, 3).join(" ");

type Evitar = { base?: string; familiasDia?: Set<string>; familiasSemana?: Map<string, number> };

/** Elige una receta entre las mejores que no se hayan usado, con un poco de azar para que haya variedad. */
function elegir(candidatas: Receta[], usadas: Set<string>, evitar: Evitar, r: Restricciones, rnd: () => number): Receta | undefined {
  const libres = candidatas.filter((x) => !usadas.has(x.id));
  const base = libres.length ? libres : candidatas;
  // Nunca dos platillos de la misma familia el mismo día ni el mismo platillo base dos días seguidos (si hay opción).
  const pool = base.filter((x) => !evitar.familiasDia?.has(familia(x)) && x.ingredientes[0]?.[0] !== evitar.base);
  const lista = pool.length ? pool : base.filter((x) => !evitar.familiasDia?.has(familia(x)));
  const final = lista.length ? lista : base;
  if (!final.length) return undefined;
  // En la semana, las familias ya usadas bajan de puntaje para que haya variedad.
  const ordenadas = final
    .map((x) => ({ x, p: puntaje(x, r) + rnd() * 2.5 - 2 * (evitar.familiasSemana?.get(familia(x)) ?? 0) }))
    .sort((a, b) => b.p - a.p);
  return ordenadas[0].x;
}

export function lunesDe(fecha = new Date()): string {
  const d = new Date(fecha);
  const dia = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - dia);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export type ResultadoMenu = { menu: MenuGuardado } | { error: string };

export function armarMenu(c: Contexto, semilla = Date.now() % 1_000_000): ResultadoMenu {
  const r = restricciones(c);
  if (r.bloqueo) return { error: r.bloqueo };
  const aptas = recetasAptas(c, r);
  const faltan = MOMENTOS.filter((m) => !aptas.some((x) => x.momento === m));
  if (faltan.length)
    return {
      error: `Con tus restricciones no encontramos recetas para ${faltan.map((m) => NOMBRE_MOMENTO[m].toLowerCase()).join(" ni ")}. Revisa "lo que no comes", el tiempo para cocinar o el presupuesto en tu perfil.`,
    };

  const rnd = azar(semilla);
  const dias: Dia[] = Array.from({ length: 7 }, () => ({}));
  // Las dos colaciones comparten las recetas usadas, para no repetir la misma en la semana.
  const usadasPorMomento = new Map<Momento, Set<string>>();
  const familiasSemana = new Map<string, number>();
  for (const t of TIEMPOS) {
    const candidatas = aptas.filter((x) => x.momento === t.momento);
    const usadas = usadasPorMomento.get(t.momento) ?? new Set<string>();
    usadasPorMomento.set(t.momento, usadas);
    for (let d = 0; d < 7; d++) {
      // Si hay pocas opciones se permiten repetir, pero nunca el mismo platillo base dos días seguidos.
      if (usadas.size >= candidatas.length) usadas.clear();
      const anterior = d > 0 ? RECETA_POR_ID[dias[d - 1][t.id] ?? ""]?.ingredientes[0]?.[0] : undefined;
      const mismoDia = TIEMPOS.map((x) => dias[d][x.id]).filter((x): x is string => !!x);
      const familiasDia = new Set(mismoDia.map((id) => familia(RECETA_POR_ID[id])));
      const x = elegir(candidatas, new Set([...usadas, ...mismoDia]), { base: anterior, familiasDia, familiasSemana }, r, rnd)!;
      usadas.add(x.id);
      familiasSemana.set(familia(x), (familiasSemana.get(familia(x)) ?? 0) + 1);
      dias[d][t.id] = x.id;
    }
  }
  return { menu: { semana: lunesDe(), creado: new Date().toISOString(), semilla, dias, fuente: "motor" } };
}

/**
 * Revisa un menú que viene de fuera (la IA): cada platillo debe ser una receta apta para la persona, del momento
 * correcto, y sin dos platillos de la misma familia el mismo día. Lo que no cumpla lo reemplaza el motor.
 */
export function validarMenu(diasEntrada: Dia[], c: Contexto, semilla = Date.now() % 1_000_000): { dias: Dia[]; corregidos: number } {
  const r = restricciones(c);
  const aptas = new Map(recetasAptas(c, r).map((x) => [x.id, x]));
  const rnd = azar(semilla);
  let corregidos = 0;
  const familiasSemana = new Map<string, number>();
  const usos = new Map<string, number>();
  const dias: Dia[] = Array.from({ length: 7 }, (_, d) => {
    const entrada = diasEntrada[d] ?? {};
    const dia: Dia = {};
    const familiasDia = new Set<string>();
    for (const t of TIEMPOS) {
      const propuesta = aptas.get(entrada[t.id] ?? "");
      // Una misma receta, máximo 2 veces en la semana.
      const valida = propuesta && propuesta.momento === t.momento && !familiasDia.has(familia(propuesta)) && (usos.get(propuesta.id) ?? 0) < 2;
      const x = valida
        ? propuesta
        : elegir(
            [...aptas.values()].filter((y) => y.momento === t.momento),
            new Set(Object.values(dia).filter((y): y is string => !!y)),
            { familiasDia, familiasSemana },
            r,
            rnd,
          );
      if (!valida) corregidos++;
      if (!x) continue;
      usos.set(x.id, (usos.get(x.id) ?? 0) + 1);
      dia[t.id] = x.id;
      familiasDia.add(familia(x));
      familiasSemana.set(familia(x), (familiasSemana.get(familia(x)) ?? 0) + 1);
    }
    return dia;
  });
  return { dias, corregidos };
}

/** Todas las recetas del menú (con repeticiones), en orden de días y tiempos. */
export function recetasDelMenu(menu: MenuGuardado): string[] {
  return menu.dias.flatMap((d) => TIEMPOS.map((t) => d[t.id]).filter((x): x is string => !!x));
}

/** Cambia un platillo por otro apto que no esté ya en la semana. */
export function cambiarPlatillo(menu: MenuGuardado, dia: number, tiempo: TiempoId, c: Contexto): MenuGuardado {
  const r = restricciones(c);
  const momento = TIEMPOS.find((t) => t.id === tiempo)!.momento;
  const enSemana = new Set(recetasDelMenu(menu));
  const candidatas = recetasAptas(c, r).filter((x) => x.momento === momento && x.id !== menu.dias[dia][tiempo]);
  const otrasDelDia = TIEMPOS.filter((t) => t.id !== tiempo).map((t) => menu.dias[dia][t.id]).filter((x): x is string => !!x);
  const familiasDia = new Set(otrasDelDia.map((id) => familia(RECETA_POR_ID[id])));
  const familiasSemana = new Map<string, number>();
  for (const id of recetasDelMenu(menu)) if (RECETA_POR_ID[id]) familiasSemana.set(familia(RECETA_POR_ID[id]), (familiasSemana.get(familia(RECETA_POR_ID[id])) ?? 0) + 1);
  const rnd = azar(Date.now() % 1_000_000);
  const nueva = elegir(candidatas, enSemana, { familiasDia, familiasSemana }, r, rnd);
  if (!nueva) return menu;
  const dias = menu.dias.map((d, i) => (i === dia ? { ...d, [tiempo]: nueva.id } : d));
  return { ...menu, dias };
}

/** kcal aproximadas de un día del menú, con una porción de cada receta. */
export function kcalDia(d: Dia): number {
  return TIEMPOS.reduce((s, t) => s + (RECETA_POR_ID[d[t.id] ?? ""]?.kcal ?? 0), 0);
}

/**
 * Qué tanto servirse de cada receta para acercarse a la referencia del día, en cuartos (¾, 1, 1¼…), entre ¾ y 1¾.
 * Así un menú de recetas ligeras no se queda corto para quien necesita más energía.
 */
export function porcionSugerida(menu: MenuGuardado, r: Restricciones): number {
  const promedio = menu.dias.reduce((s, d) => s + kcalDia(d), 0) / menu.dias.length;
  if (!promedio) return 1;
  return Math.min(1.75, Math.max(0.75, Math.round((r.kcalObjetivo / promedio) * 4) / 4));
}

export function textoPorcion(p: number): string {
  const entero = Math.floor(p);
  const fraccion = { 0: "", 0.25: "¼", 0.5: "½", 0.75: "¾" }[p - entero] ?? "";
  return entero ? `${entero}${fraccion}` : fraccion;
}

/** Recetas del menú que ya no son aptas (p. ej. si la persona agregó una alergia después de crearlo). */
export function recetasNoAptas(menu: MenuGuardado, c: Contexto): string[] {
  const r = restricciones(c);
  return [...new Set(recetasDelMenu(menu))].filter((id) => {
    const x = RECETA_POR_ID[id];
    return !x || !esApta(x, c, r);
  });
}

// ---------------------------------------------------------------- Lista del súper

export type ArticuloSuper = { id: string; nombre: string; cantidad: string };

function formatoCantidad(total: number, unidad: Unidad): string {
  if (total <= 0) return "al gusto";
  if (unidad === "g") return total >= 1000 ? `${(total / 1000).toFixed(1).replace(/\.0$/, "")} kg` : `${Math.ceil(total / 10) * 10} g`;
  if (unidad === "ml") return total >= 1000 ? `${(total / 1000).toFixed(1).replace(/\.0$/, "")} L` : `${Math.ceil(total / 10) * 10} ml`;
  if (unidad === "pza") return `${Math.ceil(total)} ${Math.ceil(total) === 1 ? "pieza" : "piezas"}`;
  const n = Math.ceil(total);
  return unidad === "cda" ? `${n} ${n === 1 ? "cucharada" : "cucharadas"}` : `${n} ${n === 1 ? "cucharadita" : "cucharaditas"}`;
}

/**
 * Ingredientes de toda la semana, agrupados por pasillo del súper: la porción sugerida para la persona
 * más una porción normal por cada quien que coma en casa.
 */
export function listaDelSuper(menu: MenuGuardado, personas: number, porcion = 1): { pasillo: string; articulos: ArticuloSuper[] }[] {
  const factor = porcion + Math.max(0, personas - 1);
  const totales = new Map<string, number>();
  for (const id of recetasDelMenu(menu))
    for (const [ing, cant] of RECETA_POR_ID[id]?.ingredientes ?? []) totales.set(ing, (totales.get(ing) ?? 0) + cant * factor);

  const porPasillo = new Map<Pasillo, ArticuloSuper[]>();
  for (const [id, total] of totales) {
    const ing = INGREDIENTES[id];
    if (!ing) continue;
    const lista = porPasillo.get(ing.pasillo) ?? [];
    lista.push({ id, nombre: ing.nombre, cantidad: formatoCantidad(total, ing.unidad) });
    porPasillo.set(ing.pasillo, lista);
  }
  return (Object.keys(PASILLOS) as Pasillo[])
    .filter((p) => porPasillo.has(p))
    .map((p) => ({ pasillo: PASILLOS[p], articulos: porPasillo.get(p)!.sort((a, b) => a.nombre.localeCompare(b.nombre, "es")) }));
}

/** Texto de una cantidad por porción, p. ej. "80 g", "2 piezas", "al gusto". */
export function cantidadPorcion(id: string, cantidad: number): string {
  const ing = INGREDIENTES[id];
  if (!ing || cantidad <= 0) return "al gusto";
  const n = Number.isInteger(cantidad) ? String(cantidad) : cantidad.toFixed(1).replace(/\.0$/, "");
  const u = { g: "g", ml: "ml", pza: cantidad === 1 ? "pieza" : "piezas", cda: cantidad === 1 ? "cucharada" : "cucharadas", cdita: cantidad === 1 ? "cucharadita" : "cucharaditas" }[ing.unidad];
  return `${n} ${u}`;
}
