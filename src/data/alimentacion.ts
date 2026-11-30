import type { Alimentacion } from "@/lib/tipos";

/**
 * Cómo come la persona: tipo de alimentación, alergias, intolerancias y datos prácticos para armar un menú.
 * Las recomendaciones usan `come()` para no sugerir alimentos que la persona no puede o no quiere comer.
 */

export const PATRONES = [
  { id: "omnivoro", texto: "Como de todo" },
  { id: "pescetariano", texto: "Sin carne, pero sí pescado y mariscos" },
  { id: "vegetariano", texto: "Vegetariano: sin carne ni pescado, sí huevo y lácteos" },
  { id: "vegano", texto: "Vegano: nada de origen animal" },
] as const;

export const ALERGIAS = [
  { id: "cacahuate", texto: "Cacahuate" },
  { id: "nueces", texto: "Nueces, almendras y otras nueces de árbol" },
  { id: "pescado", texto: "Pescado" },
  { id: "mariscos", texto: "Mariscos (camarón, pulpo, etc.)" },
  { id: "huevo", texto: "Huevo" },
  { id: "leche", texto: "Leche de vaca (proteína de la leche)" },
  { id: "trigo", texto: "Trigo" },
  { id: "soya", texto: "Soya" },
  { id: "ajonjoli", texto: "Ajonjolí" },
] as const;

export const INTOLERANCIAS = [
  { id: "lactosa", texto: "Lactosa (me caen mal los lácteos)" },
  { id: "gluten", texto: "Gluten (celiaquía o sensibilidad)" },
] as const;

export const TIEMPOS_COCINA = [
  { id: "poco", texto: "Poco: 15 minutos o menos" },
  { id: "medio", texto: "Medio: 15 a 30 minutos" },
  { id: "mucho", texto: "Me gusta cocinar: más de 30 minutos" },
] as const;

export const PRESUPUESTOS = [
  { id: "economico", texto: "Económico" },
  { id: "medio", texto: "Medio" },
  { id: "amplio", texto: "Sin problema" },
] as const;

export const PERSONAS_CASA = ["1", "2", "3", "4", "5+"] as const;

/**
 * Grupos de alimentos que mencionan las recomendaciones y que se calculan de los ingredientes de cada receta.
 * "trigo" es trigo (y por lo tanto gluten); "gluten" es gluten de otros cereales (avena común, cebada, centeno).
 */
export type GrupoAlimento = "carne" | "pescado" | "mariscos" | "huevo" | "lacteos" | "nueces" | "cacahuate" | "soya" | "trigo" | "gluten" | "ajonjoli";

const EXCLUYE_PATRON: Record<string, GrupoAlimento[]> = {
  omnivoro: [],
  pescetariano: ["carne"],
  vegetariano: ["carne", "pescado", "mariscos"],
  vegano: ["carne", "pescado", "mariscos", "huevo", "lacteos"],
};

/** Si la persona come ese grupo. Sin datos de alimentación se asume que come de todo. */
export function comeGrupo(a: Alimentacion | undefined, grupo: GrupoAlimento): boolean {
  if (!a) return true;
  if (EXCLUYE_PATRON[a.patron]?.includes(grupo)) return false;
  const alergia: Partial<Record<GrupoAlimento, string>> = {
    pescado: "pescado",
    mariscos: "mariscos",
    huevo: "huevo",
    lacteos: "leche",
    nueces: "nueces",
    cacahuate: "cacahuate",
    soya: "soya",
    trigo: "trigo",
    ajonjoli: "ajonjoli",
  };
  if (alergia[grupo] && a.alergias.includes(alergia[grupo]!)) return false;
  if ((grupo === "trigo" || grupo === "gluten") && a.intolerancias.includes("gluten")) return false;
  return true;
}

const texto = (lista: readonly { id: string; texto: string }[], id: string) => lista.find((x) => x.id === id)?.texto ?? id;

/** Resumen corto para mostrar, p. ej. "Vegetariano · Sin cacahuate · Sin lactosa". */
export function resumenAlimentacion(a: Alimentacion): string[] {
  const patron = { omnivoro: "Come de todo", pescetariano: "Pescetariano", vegetariano: "Vegetariano", vegano: "Vegano" }[a.patron] ?? a.patron;
  return [
    patron,
    ...a.alergias.map((x) => `Alergia: ${texto(ALERGIAS, x).split(" (")[0].split(",")[0].toLowerCase()}`),
    ...a.intolerancias.map((x) => `Sin ${x === "lactosa" ? "lactosa" : "gluten"}`),
  ];
}
