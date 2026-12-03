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
  indicaciones: string;
  hidratacion: string;
  creado: string;
  actualizado: string;
};
export type NuevaDieta = Omit<Dieta, "id" | "medico_id" | "paciente_id" | "estado" | "creado" | "actualizado">;
