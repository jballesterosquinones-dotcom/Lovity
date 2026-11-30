/**
 * Tipos de la biblioteca de ejercicios. La dosis (series, repeticiones, minutos) NO va en el ejercicio:
 * la calcula el motor según el nivel de la persona.
 */

/** Qué movimiento o función cubre el ejercicio; con esto el motor arma sesiones equilibradas. */
export type Patron =
  | "sentadilla" // piernas: sentadillas y prensa
  | "zancada" // piernas a una pierna: zancadas, subidas a banco, split
  | "bisagra" // cadena posterior: peso muerto, buenos días
  | "gluteo" // puente, patada de glúteo, abducción
  | "empuje_horizontal" // pecho: lagartijas, press de pecho
  | "empuje_vertical" // hombros: press de hombro
  | "jalon_horizontal" // espalda: remos
  | "jalon_vertical" // espalda: jalón, dominadas
  | "brazos" // bíceps, tríceps
  | "pantorrilla"
  | "core" // plancha, bicho muerto, pallof
  | "cardio"
  | "movilidad"; // calentamiento, estiramiento y movilidad

export type TipoEjercicio = "fuerza" | "cardio" | "movilidad";

/** Equipo que necesita. "silla" incluye banco, escalón o sillón firme. */
export type Equipo = "ninguno" | "silla" | "mancuernas" | "ligas" | "gimnasio" | "barra";

/** Molestias frecuentes: si la persona las tiene, se evitan los ejercicios marcados. */
export type Molestia = "rodillas" | "espalda" | "hombros";

export type Ejercicio = {
  id: string;
  nombre: string;
  patron: Patron;
  tipo: TipoEjercicio;
  /** Todo lo que necesita (["ninguno"] si es solo con el cuerpo). */
  equipo: Equipo[];
  /** 1 principiante, 2 intermedio, 3 avanzado. */
  nivel: 1 | 2 | 3;
  /** Alto impacto = saltos o carrera. */
  impacto: "bajo" | "alto";
  /** Cómo se mide cada serie: repeticiones o segundos (planchas, cardio y estiramientos van en segundos o minutos). */
  medida: "reps" | "segundos";
  /** Si la persona tiene esta molestia, no se le asigna. */
  evitarSi: Molestia[];
  /** 2 a 4 indicaciones cortas de técnica, en imperativo. */
  indicaciones: string[];
};
