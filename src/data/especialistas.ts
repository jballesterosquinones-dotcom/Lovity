/**
 * Directorio de especialistas. Solo aparece quien lo pidió (formulario /profesionales) y cuya cédula verificamos en el
 * Registro Nacional de Profesionistas de la SEP. Nunca se agrega a nadie sin su consentimiento.
 */

export type EspecialidadId = "endocrinologia" | "medicina_interna" | "medicina_deporte" | "nutricion" | "fisioterapia" | "entrenamiento";
export type GrupoEspecialidad = "medicos" | "nutricion" | "movimiento";

export const ESPECIALIDADES: Record<
  EspecialidadId,
  { nombre: string; grupo: GrupoEspecialidad; queHace: string; requiere: "cedula" | "certificacion" }
> = {
  endocrinologia: {
    nombre: "Endocrinología y obesidad",
    grupo: "medicos",
    queHace: "Azúcar, tiroides, hormonas y peso. Es quien valora y supervisa medicamentos como semaglutida o tirzepatida.",
    requiere: "cedula",
  },
  medicina_interna: {
    nombre: "Medicina interna",
    grupo: "medicos",
    queHace: "Visión completa del adulto: colesterol, presión, riñón, hígado y resultados que salen de rango.",
    requiere: "cedula",
  },
  medicina_deporte: {
    nombre: "Medicina del deporte",
    grupo: "medicos",
    queHace: "Valoración antes de entrenar fuerte, lesiones y rendimiento, sobre todo si tienes alguna condición del corazón.",
    requiere: "cedula",
  },
  nutricion: {
    nombre: "Nutrición",
    grupo: "nutricion",
    queHace: "Aterriza tu menú a tu día a día y a tus análisis, y ajusta porciones y horarios contigo.",
    requiere: "cedula",
  },
  fisioterapia: {
    nombre: "Fisioterapia",
    grupo: "movimiento",
    queHace: "Dolor o molestias de rodilla, espalda u hombro, y regreso seguro al ejercicio.",
    requiere: "cedula",
  },
  entrenamiento: {
    nombre: "Entrenamiento físico",
    grupo: "movimiento",
    queHace: "Técnica, progresión y constancia en tu plan de fuerza y cardio.",
    requiere: "certificacion",
  },
};

export const GRUPOS: { id: GrupoEspecialidad; nombre: string }[] = [
  { id: "medicos", nombre: "Médicos" },
  { id: "nutricion", nombre: "Nutrición" },
  { id: "movimiento", nombre: "Movimiento" },
];

/** Enfoques con los que el especialista se describe; sirven para emparejarlo con lo que la persona necesita. */
export const ENFOQUES = [
  { id: "obesidad", texto: "Obesidad y control de peso", corto: "Obesidad y peso" },
  { id: "glp1", texto: "Supervisa GLP-1 (semaglutida, tirzepatida)", corto: "Supervisa GLP-1" },
  { id: "diabetes", texto: "Diabetes y prediabetes", corto: "Diabetes" },
  { id: "tiroides", texto: "Tiroides y hormonas", corto: "Tiroides" },
  { id: "colesterol", texto: "Colesterol y corazón", corto: "Colesterol" },
  { id: "renal", texto: "Riñón e hígado", corto: "Riñón e hígado" },
  { id: "deportiva", texto: "Deporte y rendimiento", corto: "Deporte" },
  { id: "composicion", texto: "Composición corporal", corto: "Composición corporal" },
  { id: "bariatrica", texto: "Cirugía bariátrica", corto: "Bariátrica" },
  { id: "vegetariana", texto: "Alimentación vegetariana o vegana", corto: "Vegetariana" },
  { id: "lesiones", texto: "Lesiones y dolor", corto: "Lesiones" },
  { id: "fuerza", texto: "Entrenamiento de fuerza", corto: "Fuerza" },
  { id: "adultos_mayores", texto: "Adultos mayores", corto: "Adultos mayores" },
  { id: "mujer", texto: "Salud de la mujer y menopausia", corto: "Salud de la mujer" },
] as const;
export type EnfoqueId = (typeof ENFOQUES)[number]["id"];
export const ENFOQUE_POR_ID = Object.fromEntries(ENFOQUES.map((e) => [e.id, e])) as Record<EnfoqueId, (typeof ENFOQUES)[number]>;

export const IDIOMAS = ["Español", "Inglés", "Francés", "Portugués"];

export type Especialista = {
  id: string;
  nombre: string;
  especialidad: EspecialidadId;
  /** Foto profesional (ruta en /public o URL que nos compartió). Sin foto se muestran sus iniciales. */
  foto?: string;
  enfoques: EnfoqueId[];
  experienciaAnios?: number;
  idiomas?: string[];
  /** Enlace a su agenda en línea (Doctoralia, Calendly, su sitio), si la tiene. */
  agenda?: string;
  /** Cédula profesional (o de especialidad) verificada en la SEP; para entrenadores, la certificación. */
  cedula?: string;
  certificacion?: string;
  verificadoEl: string;
  municipio: "Guadalajara" | "Zapopan" | "Tlaquepaque" | "Tonalá" | "Tlajomulco" | string;
  domicilio?: string;
  modalidad: "presencial" | "en_linea" | "ambas";
  /** Solo dígitos, 10 números (México). */
  whatsapp?: string;
  telefono?: string;
  horario?: string;
  costo?: string;
  descripcion?: string;
};

export const ESPECIALISTAS: Especialista[] = [];
