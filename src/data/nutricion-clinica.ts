/**
 * Catálogos de la práctica clínica: áreas profesionales (y qué puede indicar cada una), planes de alimentación con el
 * Sistema Mexicano de Alimentos Equivalentes (SMAE) y opciones de selección rápida para el profesional.
 */

// ---------------------------------------------------------------- Áreas profesionales

export type Area = "nutricion" | "medicina_general" | "endocrinologia" | "medicina_interna" | "cardiologia" | "medicina_deporte" | "ginecologia" | "otra";
export type TipoIndicacion = "medicamento" | "peptido" | "suplemento" | "estudio" | "habito" | "otro";

export const AREAS: { id: Area; nombre: string }[] = [
  { id: "nutricion", nombre: "Nutrición" },
  { id: "medicina_general", nombre: "Medicina general" },
  { id: "endocrinologia", nombre: "Endocrinología" },
  { id: "medicina_interna", nombre: "Medicina interna" },
  { id: "cardiologia", nombre: "Cardiología" },
  { id: "medicina_deporte", nombre: "Medicina del deporte" },
  { id: "ginecologia", nombre: "Ginecología" },
  { id: "otra", nombre: "Otra especialidad" },
];
export const NOMBRE_AREA = Object.fromEntries(AREAS.map((a) => [a.id, a.nombre])) as Record<Area, string>;

export const TIPOS_INDICACION: { id: TipoIndicacion; nombre: string; ayuda: string; conDosis: boolean }[] = [
  { id: "medicamento", nombre: "Medicamento", ayuda: "Nombre, presentación y dosis", conDosis: true },
  { id: "peptido", nombre: "Péptido", ayuda: "Del catálogo o escrito a mano", conDosis: true },
  { id: "suplemento", nombre: "Suplemento", ayuda: "Del catálogo o escrito a mano", conDosis: true },
  { id: "estudio", nombre: "Estudio de laboratorio o gabinete", ayuda: "Qué estudio y cuándo hacerlo", conDosis: false },
  { id: "habito", nombre: "Hábito o actividad física", ayuda: "Ejercicio, sueño, hidratación, etc.", conDosis: false },
  { id: "otro", nombre: "Otra indicación", ayuda: "Escríbela con tus palabras", conDosis: false },
];
export const NOMBRE_TIPO = Object.fromEntries(TIPOS_INDICACION.map((t) => [t.id, t.nombre])) as Record<TipoIndicacion, string>;

/** Medicamentos y péptidos inyectables requieren receta médica: nutrición no los indica (la base de datos también lo valida). */
export const tiposPermitidos = (area: Area): TipoIndicacion[] =>
  area === "nutricion" ? ["suplemento", "estudio", "habito", "otro"] : ["medicamento", "peptido", "suplemento", "estudio", "habito", "otro"];

// ---------------------------------------------------------------- Plan de alimentación (SMAE)

export const TIEMPOS_COMIDA = [
  { id: "desayuno", nombre: "Desayuno" },
  { id: "colacion", nombre: "Colación" },
  { id: "comida", nombre: "Comida" },
  { id: "colacion_tarde", nombre: "Colación tarde" },
  { id: "cena", nombre: "Cena" },
] as const;
export type TiempoComida = (typeof TIEMPOS_COMIDA)[number]["id"];

/** Grupos del SMAE con su aporte promedio por equivalente (kcal, proteína, carbohidratos y lípidos en gramos). */
export const GRUPOS_SMAE = [
  { id: "verduras", nombre: "Verduras", kcal: 25, p: 2, hc: 4, l: 0, ejemplo: "½ taza cocida o 1 taza cruda" },
  { id: "frutas", nombre: "Frutas", kcal: 60, p: 0, hc: 15, l: 0, ejemplo: "1 manzana chica, 1 taza de papaya" },
  { id: "cereales_sg", nombre: "Cereales sin grasa", kcal: 70, p: 2, hc: 15, l: 0, ejemplo: "1 tortilla, ⅓ taza de arroz" },
  { id: "cereales_cg", nombre: "Cereales con grasa", kcal: 115, p: 2, hc: 15, l: 5, ejemplo: "1 tostada frita, 3 galletas" },
  { id: "leguminosas", nombre: "Leguminosas", kcal: 120, p: 8, hc: 20, l: 1, ejemplo: "½ taza de frijol o lenteja" },
  { id: "aoa_mb", nombre: "Origen animal muy bajo en grasa", kcal: 40, p: 7, hc: 0, l: 1, ejemplo: "30 g de pechuga o pescado blanco" },
  { id: "aoa_b", nombre: "Origen animal bajo en grasa", kcal: 55, p: 7, hc: 0, l: 3, ejemplo: "30 g de res magra, 2 claras" },
  { id: "aoa_m", nombre: "Origen animal moderado en grasa", kcal: 75, p: 7, hc: 0, l: 5, ejemplo: "1 huevo, 30 g de queso fresco" },
  { id: "aoa_a", nombre: "Origen animal alto en grasa", kcal: 100, p: 7, hc: 0, l: 8, ejemplo: "30 g de queso amarillo, chorizo" },
  { id: "leche_d", nombre: "Leche descremada", kcal: 95, p: 9, hc: 12, l: 2, ejemplo: "1 taza de leche o yogur light" },
  { id: "leche_s", nombre: "Leche semidescremada", kcal: 110, p: 9, hc: 12, l: 4, ejemplo: "1 taza" },
  { id: "leche_e", nombre: "Leche entera", kcal: 150, p: 9, hc: 12, l: 8, ejemplo: "1 taza" },
  { id: "grasas_sp", nombre: "Grasas sin proteína", kcal: 45, p: 0, hc: 0, l: 5, ejemplo: "1 cdita de aceite, ⅓ de aguacate" },
  { id: "grasas_cp", nombre: "Grasas con proteína", kcal: 70, p: 3, hc: 3, l: 5, ejemplo: "10 almendras, 1 cda de crema de cacahuate" },
  { id: "azucares_sg", nombre: "Azúcares sin grasa", kcal: 40, p: 0, hc: 10, l: 0, ejemplo: "2 cditas de azúcar o miel" },
  { id: "azucares_cg", nombre: "Azúcares con grasa", kcal: 85, p: 0, hc: 10, l: 5, ejemplo: "1 cda de cajeta, chocolate" },
] as const;
export type GrupoSmae = (typeof GRUPOS_SMAE)[number]["id"];
export type Equivalentes = Partial<Record<TiempoComida, Partial<Record<GrupoSmae, number>>>>;

/** Totales del día a partir de los equivalentes. */
export function totalesEquivalentes(eq: Equivalentes) {
  let kcal = 0, p = 0, hc = 0, l = 0;
  for (const tiempo of Object.values(eq)) {
    for (const g of GRUPOS_SMAE) {
      const n = Number(tiempo?.[g.id] ?? 0);
      kcal += n * g.kcal;
      p += n * g.p;
      hc += n * g.hc;
      l += n * g.l;
    }
  }
  return { kcal: Math.round(kcal), proteina: Math.round(p), carbohidratos: Math.round(hc), grasa: Math.round(l) };
}

/** Porcentaje de energía de cada macronutriente. */
export const porcentajes = (proteina: number, carbohidratos: number, grasa: number) => {
  const total = proteina * 4 + carbohidratos * 4 + grasa * 9 || 1;
  return { proteina: Math.round((proteina * 400) / total), carbohidratos: Math.round((carbohidratos * 400) / total), grasa: Math.round((grasa * 900) / total) };
};

export const ACTIVIDAD = [
  { id: 1.2, nombre: "Sedentaria" },
  { id: 1.375, nombre: "Ligera (1–3 días/semana)" },
  { id: 1.55, nombre: "Moderada (3–5 días/semana)" },
  { id: 1.725, nombre: "Alta (6–7 días/semana)" },
];

/** Requerimiento de energía: Mifflin-St Jeor × factor de actividad, con ajuste según el objetivo. */
export function requerimiento(d: { sexo: "F" | "M"; edad: number; pesoKg: number; estaturaCm: number; actividad: number; objetivo: string }) {
  const basal = 10 * d.pesoKg + 6.25 * d.estaturaCm - 5 * d.edad + (d.sexo === "M" ? 5 : -161);
  const total = basal * d.actividad;
  const ajuste = d.objetivo === "Reducción de grasa" ? -0.2 : d.objetivo === "Ganancia de masa muscular" ? 0.1 : 0;
  return { basal: Math.round(basal), kcal: Math.round((total * (1 + ajuste)) / 10) * 10 };
}

export const OBJETIVOS_DIETA = ["Reducción de grasa", "Mantenimiento", "Ganancia de masa muscular", "Control de glucosa", "Salud cardiovascular", "Salud digestiva", "Embarazo o lactancia", "Otro"];

export const PATRONES_DIETA = [
  "Mediterránea",
  "DASH (presión arterial)",
  "Baja en carbohidratos",
  "Bajo índice glucémico",
  "Alta en proteína",
  "Antiinflamatoria",
  "Vegetariana",
  "Vegana",
  "Sin gluten",
  "Sin lactosa",
  "Cetogénica",
  "Ayuno intermitente",
];

export const EVITAR = [
  "Azúcar añadida",
  "Bebidas azucaradas",
  "Harinas refinadas",
  "Ultraprocesados",
  "Embutidos",
  "Frituras",
  "Alcohol",
  "Exceso de sal",
  "Carnes rojas",
  "Lácteos",
  "Gluten",
  "Cafeína",
  "Picante",
];

export const PRIORIZAR = [
  "Verduras en cada comida",
  "Leguminosas",
  "Pescado 2–3 veces por semana",
  "Proteína magra",
  "Grasas saludables",
  "Fibra",
  "Granos enteros",
  "Fruta entera",
  "Lácteos bajos en grasa",
  "Agua natural",
  "Proteína en el desayuno",
];

export type Receta = { minutos: number | null; pasos: string[]; consejo: string };
export type MenuOpcion = { titulo: string; alimentos: string[]; receta?: Receta };
export type MenuTiempo = { tiempo: TiempoComida; opciones: MenuOpcion[] };

/** Nombre corto de cada grupo para mostrar las porciones de un tiempo de comida. */
export const GRUPO_CORTO: Record<GrupoSmae, string> = {
  verduras: "Verdura", frutas: "Fruta", cereales_sg: "Cereal", cereales_cg: "Cereal con grasa", leguminosas: "Leguminosa",
  aoa_mb: "Proteína muy magra", aoa_b: "Proteína magra", aoa_m: "Proteína moderada en grasa", aoa_a: "Proteína alta en grasa",
  leche_d: "Lácteo descremado", leche_s: "Lácteo semidescremado", leche_e: "Lácteo entero",
  grasas_sp: "Grasa", grasas_cp: "Grasa con proteína", azucares_sg: "Azúcar", azucares_cg: "Azúcar con grasa",
};

/** Lo que el profesional guarda como plan de alimentación. */
export type Dieta = {
  id: string;
  medico_id: string;
  paciente_id: string;
  estado: "activa" | "terminada";
  nombre: string;
  objetivo: string;
  kcal: number | null;
  proteina_g: number | null;
  carbohidratos_g: number | null;
  grasa_g: number | null;
  comidas: number;
  patron: string[];
  evitar: string[];
  priorizar: string[];
  equivalentes: Equivalentes;
  /** Menús de ejemplo por tiempo de comida (los propone la IA o el especialista). */
  menus: MenuTiempo[];
  indicaciones: string;
  hidratacion: string;
  creado: string;
  actualizado: string;
};
export type NuevaDieta = Omit<Dieta, "id" | "medico_id" | "paciente_id" | "estado" | "creado" | "actualizado">;

// ---------------------------------------------------------------- Distribución automática de equivalentes

/** Tiempos de comida según cuántas comidas hace al día (3: sin colaciones; 4: una; 5: dos). */
export const tiemposPara = (comidas: number): TiempoComida[] =>
  comidas <= 3 ? ["desayuno", "comida", "cena"] : comidas === 4 ? ["desayuno", "colacion", "comida", "cena"] : ["desayuno", "colacion", "comida", "colacion_tarde", "cena"];

// Peso relativo de cada grupo en cada tiempo de comida (cómo se suele repartir en un plan mexicano).
const PESOS: Record<string, Record<TiempoComida, number>> = {
  verduras: { desayuno: 1, colacion: 0.5, comida: 2, colacion_tarde: 0.5, cena: 1.5 },
  frutas: { desayuno: 1, colacion: 1, comida: 0, colacion_tarde: 1, cena: 0.3 },
  cereales: { desayuno: 1, colacion: 0.3, comida: 1.3, colacion_tarde: 0.3, cena: 0.8 },
  leguminosas: { desayuno: 0.3, colacion: 0, comida: 1, colacion_tarde: 0, cena: 0.5 },
  aoa: { desayuno: 1, colacion: 0.3, comida: 1.5, colacion_tarde: 0.3, cena: 1 },
  leche: { desayuno: 1, colacion: 0.3, comida: 0, colacion_tarde: 0.6, cena: 0.3 },
  grasas_sp: { desayuno: 1, colacion: 0.2, comida: 1.2, colacion_tarde: 0.2, cena: 1 },
  grasas_cp: { desayuno: 0.3, colacion: 1, comida: 0, colacion_tarde: 1, cena: 0.2 },
};
const familia = (g: GrupoSmae) => (g.startsWith("aoa") ? "aoa" : g.startsWith("leche") ? "leche" : g.startsWith("cereales") ? "cereales" : g);

/** Reparte `n` equivalentes enteros entre los tiempos según sus pesos (método del residuo mayor). */
function repartir(n: number, tiempos: TiempoComida[], pesos: Record<TiempoComida, number>): Partial<Record<TiempoComida, number>> {
  const total = tiempos.reduce((s, t) => s + pesos[t], 0) || 1;
  const exactos = tiempos.map((t) => ({ t, x: (n * pesos[t]) / total }));
  const salida = Object.fromEntries(exactos.map(({ t, x }) => [t, Math.floor(x)])) as Record<TiempoComida, number>;
  let faltan = n - Object.values(salida).reduce((s, v) => s + v, 0);
  for (const { t } of [...exactos].sort((a, b) => b.x - Math.floor(b.x) - (a.x - Math.floor(a.x)))) {
    if (faltan <= 0) break;
    salida[t]++;
    faltan--;
  }
  return salida;
}

/**
 * Distribución de equivalentes SMAE que cuadra con la meta de proteína, carbohidratos y grasas, respetando el estilo
 * de alimentación (vegetariana, vegana, sin lácteos, cetogénica, baja en carbohidratos) y lo que se quiere priorizar.
 * Es un cálculo determinista (no IA): el profesional lo revisa y ajusta en la tabla.
 */
export function distribuirEquivalentes(meta: { proteina: number; carbohidratos: number; grasa: number }, comidas: number, d: { patron: string[]; evitar: string[]; priorizar: string[] }): Equivalentes {
  const tiene = (l: string[], x: string) => l.includes(x);
  const vegano = tiene(d.patron, "Vegana");
  const vegetariano = vegano || tiene(d.patron, "Vegetariana");
  const keto = tiene(d.patron, "Cetogénica");
  const bajaHc = keto || tiene(d.patron, "Baja en carbohidratos");
  const sinLacteos = vegano || keto || tiene(d.patron, "Sin lactosa") || tiene(d.evitar, "Lácteos");
  const sinCarneRoja = vegetariano || tiene(d.evitar, "Carnes rojas");

  const dia: Partial<Record<GrupoSmae, number>> = {};
  dia.verduras = tiene(d.priorizar, "Verduras en cada comida") || keto ? 6 : 5;
  dia.frutas = keto ? 0 : bajaHc ? 1 : tiene(d.priorizar, "Fruta entera") ? 3 : 2;
  dia.leche_d = sinLacteos ? 0 : tiene(d.priorizar, "Lácteos bajos en grasa") ? 2 : 1;
  dia.leguminosas = keto ? 0 : vegano ? 3 : vegetariano || tiene(d.priorizar, "Leguminosas") ? 2 : 1;

  const aporte = () => {
    let p = 0, hc = 0, l = 0;
    for (const g of GRUPOS_SMAE) {
      const n = dia[g.id] ?? 0;
      p += n * g.p;
      hc += n * g.hc;
      l += n * g.l;
    }
    return { p, hc, l };
  };

  const base = { ...dia };
  const fuente = (n: number) => {
    // Reparte `n` equivalentes de proteína entre las fuentes que permite el estilo de alimentación.
    if (vegano) return { leguminosas: (base.leguminosas ?? 0) + n };
    if (vegetariano) return { aoa_m: Math.min(4, n), leguminosas: (base.leguminosas ?? 0) + Math.max(0, n - 4) };
    if (keto) return { aoa_m: Math.ceil(n / 2), aoa_b: Math.floor(n / 2) };
    const mb = Math.ceil(n * (sinCarneRoja ? 0.6 : 0.5));
    return { aoa_mb: mb, aoa_b: n - mb };
  };
  // Ajuste fino: proteína, carbohidratos y grasas se influyen entre sí (los cereales también aportan proteína),
  // así que se recalcula unas veces hasta que cuadra.
  let nProteina = 0, nCereales = 0, nGrasaCp = 0, nGrasaSp = 0;
  const armar = () => {
    for (const k of ["aoa_mb", "aoa_b", "aoa_m"] as const) delete dia[k];
    Object.assign(dia, base, fuente(nProteina), { cereales_sg: nCereales, grasas_cp: nGrasaCp, grasas_sp: nGrasaSp });
  };
  // Con metas altas de carbohidratos, antes de cargar todo a cereales se suben fruta, leguminosas y lácteos
  // (planes más variados y porciones realistas por comida).
  const hcFaltante = meta.carbohidratos - aporte().hc;
  if (!bajaHc && hcFaltante > 150) {
    base.frutas = Math.min(4, (base.frutas ?? 0) + Math.round((hcFaltante - 150) / 60));
    if (!keto) base.leguminosas = Math.min(vegano ? 7 : 3, (base.leguminosas ?? 0) + (hcFaltante > 220 ? 1 : 0));
    if (!sinLacteos && hcFaltante > 260) base.leche_d = Math.min(2, (base.leche_d ?? 0) + 1);
  }
  for (let vuelta = 0; vuelta < 4; vuelta++) {
    armar();
    const porProteina = vegano ? 8 : 7;
    nProteina = Math.max(0, nProteina + Math.round((meta.proteina - aporte().p) / porProteina));
    armar();
    nCereales = keto ? 0 : Math.max(0, nCereales + Math.round((meta.carbohidratos - aporte().hc) / 15));
    armar();
    const faltaL = meta.grasa - aporte().l + nGrasaCp * 5 + nGrasaSp * 5;
    nGrasaCp = Math.max(0, vegano || keto || tiene(d.priorizar, "Grasas saludables") ? Math.min(3, Math.round(faltaL / 10)) : Math.min(1, Math.round(faltaL / 10)));
    nGrasaSp = Math.max(0, Math.round((faltaL - nGrasaCp * 5) / 5));
  }
  armar();

  const tiempos = tiemposPara(comidas);
  const salida: Equivalentes = Object.fromEntries(tiempos.map((t) => [t, {}]));
  for (const g of GRUPOS_SMAE) {
    const n = dia[g.id] ?? 0;
    if (!n) continue;
    const porTiempo = repartir(n, tiempos, PESOS[familia(g.id)] ?? PESOS.aoa);
    for (const t of tiempos) if (porTiempo[t]) (salida[t] as Partial<Record<GrupoSmae, number>>)[g.id] = porTiempo[t];
  }
  // Ningún tiempo de comida queda vacío: se le pasa un equivalente ligero (fruta, lácteo, oleaginosa…) de otro tiempo.
  const cuenta = (t: TiempoComida) => Object.values(salida[t] ?? {}).reduce((x, n) => x + (n ?? 0), 0);
  for (const vacio of tiempos.filter((t) => cuenta(t) === 0)) {
    for (const g of ["frutas", "leche_d", "grasas_cp", "aoa_b", "aoa_mb", "aoa_m", "leguminosas", "cereales_sg"] as GrupoSmae[]) {
      const origen = tiempos.filter((t) => t !== vacio && (salida[t]?.[g] ?? 0) > 0 && cuenta(t) > 2).sort((x, y) => (salida[y]?.[g] ?? 0) - (salida[x]?.[g] ?? 0))[0];
      if (!origen) continue;
      const o = salida[origen]!;
      o[g] = (o[g] ?? 0) - 1;
      if (!o[g]) delete o[g];
      salida[vacio] = { ...salida[vacio], [g]: (salida[vacio]?.[g] ?? 0) + 1 };
      break;
    }
  }
  return salida;
}
