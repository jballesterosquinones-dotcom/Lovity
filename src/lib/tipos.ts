import type { PlanEntreno } from "@/lib/entrenamiento";
import type { MenuGuardado } from "@/lib/menu";
import type { Registro } from "@/lib/registro";

export type Sexo = "M" | "F";

/** Traffic-light status shared by biomarkers, habits and priorities. */
export type Estado = "ok" | "warn" | "risk";

export type Perfil = {
  nombre: string;
  fechaNacimiento: string; // YYYY-MM-DD
  sexo: Sexo;
  pesoKg: number;
  estaturaCm: number;
  condiciones: string[];
  medicamentos: string[];
  /** Personal goals (ids from METAS); optional for profiles saved before goals existed. */
  metas?: string[];
  /** Cómo come la persona; opcional para perfiles guardados antes de que existiera este paso. */
  alimentacion?: Alimentacion;
  /** Preferencias para el plan de ejercicio (se piden en la pantalla del plan). */
  entrenamiento?: PreferenciasEntreno;
};

/** Días por semana, minutos por sesión, dónde entrena y molestias ("rodillas", "espalda", "hombros"). */
export type PreferenciasEntreno = {
  dias: number;
  minutos: number;
  lugar: "cuerpo" | "casa" | "gimnasio" | "parque";
  molestias: string[];
};

/** Tipo de alimentación, alergias, intolerancias y datos prácticos para un menú (ids de data/alimentacion). */
export type Alimentacion = {
  patron: string;
  alergias: string[];
  intolerancias: string[];
  /** Texto libre: lo que no come o no le gusta. */
  noCome: string;
  tiempoCocina?: string;
  presupuesto?: string;
  personas?: string;
};

/** Questionnaire answers: question id -> option id. */
export type Habitos = Record<string, string>;

export type Medicion = { clave: string; valor: number; fecha: string };

export type Datos = {
  perfil: Perfil | null;
  habitos: Habitos | null;
  mediciones: Medicion[];
  /** Menú semanal guardado (lib/menu.ts). */
  menu?: MenuGuardado | null;
  /** Plan de ejercicio de la semana (lib/entrenamiento.ts). */
  entrenamiento?: PlanEntreno | null;
  /** Mi progreso: registro diario, medidas y tratamientos (lib/registro.ts). */
  registro?: Registro | null;
};

export type NivelEvidencia = "A" | "B" | "C";

export type Evidencia = {
  nivel: NivelEvidencia;
  /** Plain-language summary of what the evidence shows. */
  resumen: string;
  fuentes: string[];
};

export type Veredicto = "recomendado" | "precaucion" | "no_recomendado" | "no_necesario" | "faltan_datos";

export type Modulo = "nutricion" | "ejercicio" | "descanso" | "suplementos";

export type Recomendacion = {
  id: string;
  modulo: Modulo;
  titulo: string;
  veredicto: Veredicto;
  /** Why this applies to this person, in plain language. */
  motivo: string;
  /** The person's data that triggered it, e.g. "LDL 165 mg/dL". */
  datos: string[];
  acciones?: string[];
  evidencia: Evidencia;
  /** Higher shows first. */
  prioridad: number;
  /** Goal ids this recommendation serves. */
  metas?: string[];
  /** Label of the person's goal it matches, filled in by the engine. */
  metaUsuario?: string;
};
