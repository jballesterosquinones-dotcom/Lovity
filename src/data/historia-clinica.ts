/**
 * Historia clínica con la estructura de la NOM-004-SSA3-2012 (apartado 6.1): interrogatorio (ficha de identificación,
 * antecedentes heredofamiliares, personales patológicos y no patológicos, gineco-obstétricos, padecimiento actual,
 * interrogatorio por aparatos y sistemas), exploración física, estudios, diagnósticos, pronóstico e indicación
 * terapéutica. El interrogatorio está escrito para que el paciente lo conteste solo (opción múltiple, lenguaje
 * sencillo); la exploración y lo demás son del médico.
 */

export type TipoPregunta = "texto" | "parrafo" | "numero" | "fecha" | "opcion" | "multiple" | "si_no" | "matriz" | "lista" | "region";
export type Pregunta = {
  id: string;
  texto: string;
  tipo: TipoPregunta;
  ayuda?: string;
  opciones?: string[];
  /** matriz: filas (padecimientos); las columnas son `opciones`. */
  filas?: string[];
  /** lista: campos de cada renglón. */
  campos?: { id: string; texto: string; tipo?: "texto" | "numero" }[];
  unidad?: string;
  requerida?: boolean;
  /** Solo se muestra si otra pregunta de la misma sección tiene ese valor (o lo incluye). */
  si?: { pregunta: string; valor: string };
  /** Solo para mujeres (gineco-obstétricos). */
  soloMujeres?: boolean;
};
export type Seccion = { id: string; titulo: string; descripcion: string; quien: "paciente" | "medico"; soloMujeres?: boolean; preguntas: Pregunta[] };

const NINGUNO = "Ninguno";

export const SECCIONES_HISTORIA: Seccion[] = [
  {
    id: "ficha",
    titulo: "Ficha de identificación",
    descripcion: "Tus datos generales y de contacto de emergencia.",
    quien: "paciente",
    preguntas: [
      { id: "nombre", texto: "Nombre completo", tipo: "texto", requerida: true },
      { id: "nacimiento", texto: "Fecha de nacimiento", tipo: "fecha", requerida: true },
      { id: "sexo", texto: "Sexo", tipo: "opcion", opciones: ["Mujer", "Hombre"], requerida: true },
      { id: "curp", texto: "CURP", tipo: "texto", ayuda: "Opcional; ayuda a integrar tu expediente." },
      { id: "estado_civil", texto: "Estado civil", tipo: "opcion", opciones: ["Soltero(a)", "Casado(a)", "Unión libre", "Divorciado(a)", "Viudo(a)"] },
      { id: "escolaridad", texto: "Escolaridad", tipo: "opcion", opciones: ["Primaria", "Secundaria", "Preparatoria", "Licenciatura", "Posgrado"] },
      { id: "ocupacion", texto: "Ocupación", tipo: "texto", requerida: true },
      { id: "residencia", texto: "Ciudad donde vives", tipo: "texto", requerida: true },
      { id: "originario", texto: "Lugar de nacimiento", tipo: "texto" },
      { id: "etnia", texto: "¿Perteneces a algún pueblo indígena o hablas alguna lengua indígena?", tipo: "si_no" },
      { id: "sangre", texto: "Tipo de sangre", tipo: "opcion", opciones: ["O+", "O−", "A+", "A−", "B+", "B−", "AB+", "AB−", "No lo sé"] },
      { id: "seguro", texto: "Servicio de salud", tipo: "multiple", opciones: ["IMSS", "ISSSTE", "Seguro de gastos médicos privado", "Otro público", NINGUNO] },
      { id: "emergencia", texto: "Contacto de emergencia", tipo: "lista", campos: [{ id: "nombre", texto: "Nombre" }, { id: "parentesco", texto: "Parentesco" }, { id: "telefono", texto: "Teléfono" }], requerida: true },
    ],
  },
  {
    id: "motivo",
    titulo: "Motivo de consulta y padecimiento actual",
    descripcion: "Qué te trae con nosotros y cómo ha evolucionado.",
    quien: "paciente",
    preguntas: [
      { id: "motivos", texto: "¿Por qué buscas atención?", tipo: "multiple", requerida: true, opciones: ["Bajar de peso", "Diabetes", "Prediabetes o resistencia a la insulina", "Presión alta", "Colesterol o triglicéridos", "Prevención y chequeo general", "Energía y longevidad", "Piel y estética", "Hormonas", "Rendimiento deportivo", "Otro"] },
      { id: "descripcion", texto: "Cuéntanos con tus palabras: ¿desde cuándo, cómo empezó y cómo ha cambiado?", tipo: "parrafo", requerida: true },
      { id: "tratamientos_previos", texto: "¿Qué has intentado antes y cómo te fue?", tipo: "parrafo", ayuda: "Dietas, medicamentos, péptidos, cirugías, programas…" },
      { id: "objetivo", texto: "¿Qué te gustaría lograr en 3 a 6 meses?", tipo: "parrafo" },
      { id: "peso_max", texto: "Tu peso más alto en la vida adulta", tipo: "numero", unidad: "kg" },
    ],
  },
  {
    id: "heredofamiliares",
    titulo: "Antecedentes heredofamiliares",
    descripcion: "Enfermedades en tu familia directa. Marca quién las ha tenido.",
    quien: "paciente",
    preguntas: [
      {
        id: "familia",
        texto: "¿Alguno de tus familiares ha tenido…?",
        tipo: "matriz",
        filas: ["Diabetes", "Presión alta", "Infarto o enfermedad del corazón", "Embolia (derrame cerebral)", "Colesterol alto", "Obesidad", "Cáncer", "Enfermedad de los riñones", "Enfermedad de tiroides", "Depresión u otra enfermedad mental", "Alzheimer o demencia"],
        opciones: ["Padre", "Madre", "Hermanos", "Abuelos", "Hijos"],
      },
      { id: "cancer_tipo", texto: "Si hay cáncer en la familia, ¿de qué tipo y en quién?", tipo: "texto" },
      { id: "muerte_temprana", texto: "¿Algún familiar directo murió de un problema del corazón antes de los 55 (hombres) o 65 años (mujeres)?", tipo: "si_no" },
    ],
  },
  {
    id: "patologicos",
    titulo: "Antecedentes personales patológicos",
    descripcion: "Tus enfermedades, cirugías, alergias y medicamentos.",
    quien: "paciente",
    preguntas: [
      {
        id: "enfermedades",
        texto: "¿Te han diagnosticado alguna de estas enfermedades?",
        tipo: "multiple",
        requerida: true,
        opciones: ["Diabetes tipo 1", "Diabetes tipo 2", "Prediabetes / resistencia a la insulina", "Presión alta", "Colesterol o triglicéridos altos", "Hígado graso", "Enfermedad del corazón", "Embolia", "Enfermedad de los riñones", "Hipotiroidismo o hipertiroidismo", "Síndrome de ovario poliquístico", "Apnea del sueño", "Asma o EPOC", "Gota o ácido úrico alto", "Artritis", "Pancreatitis", "Cáncer", "Ansiedad", "Depresión", "Trastorno de la conducta alimentaria", NINGUNO],
      },
      { id: "enfermedades_detalle", texto: "Detalles (año del diagnóstico, control, quién te atiende)", tipo: "parrafo" },
      { id: "medicamentos", texto: "Medicamentos que tomas actualmente", tipo: "lista", campos: [{ id: "nombre", texto: "Medicamento" }, { id: "dosis", texto: "Dosis" }, { id: "frecuencia", texto: "¿Cada cuándo?" }] },
      { id: "suplementos", texto: "Suplementos, vitaminas o péptidos que usas", tipo: "texto" },
      { id: "alergia_medicamentos", texto: "¿Eres alérgico(a) a algún medicamento?", tipo: "si_no", requerida: true, ayuda: "Si sí, ¿a cuál y qué te pasó?" },
      { id: "alergia_otras", texto: "¿Otras alergias (alimentos, látex, picaduras)?", tipo: "si_no" },
      { id: "cirugias", texto: "Cirugías", tipo: "lista", campos: [{ id: "cirugia", texto: "Cirugía" }, { id: "anio", texto: "Año", tipo: "numero" }] },
      { id: "hospitalizaciones", texto: "Hospitalizaciones (no quirúrgicas)", tipo: "lista", campos: [{ id: "motivo", texto: "Motivo" }, { id: "anio", texto: "Año", tipo: "numero" }] },
      { id: "traumatismos", texto: "¿Fracturas o accidentes importantes?", tipo: "si_no" },
      { id: "transfusiones", texto: "¿Has recibido transfusiones de sangre?", tipo: "si_no" },
      { id: "infecciosas", texto: "Enfermedades infecciosas que has tenido", tipo: "multiple", opciones: ["COVID-19", "Hepatitis", "Tuberculosis", "Infección de transmisión sexual", "Varicela", NINGUNO] },
    ],
  },
  {
    id: "no_patologicos",
    titulo: "Antecedentes personales no patológicos",
    descripcion: "Tu estilo de vida: hábitos, alimentación, sueño y vacunas.",
    quien: "paciente",
    preguntas: [
      { id: "tabaco", texto: "Tabaco o vapeo", tipo: "opcion", requerida: true, opciones: ["Nunca", "Lo dejé", "Fumo o vapeo actualmente"] },
      { id: "tabaco_detalle", texto: "¿Cuántos al día y desde hace cuántos años?", tipo: "texto", si: { pregunta: "tabaco", valor: "Fumo o vapeo actualmente" } },
      { id: "alcohol", texto: "Alcohol", tipo: "opcion", requerida: true, opciones: ["No tomo", "Ocasional (menos de 1 vez por semana)", "1 a 3 veces por semana", "4 o más veces por semana"] },
      { id: "alcohol_copas", texto: "Cuando tomas, ¿cuántas copas en promedio?", tipo: "numero", si: { pregunta: "alcohol", valor: "veces" } },
      { id: "sustancias", texto: "¿Usas otras sustancias (marihuana u otras)?", tipo: "si_no" },
      { id: "actividad", texto: "Actividad física", tipo: "opcion", requerida: true, opciones: ["Casi nada", "Menos de 150 min a la semana", "150 min o más a la semana", "Entreno fuerza y cardio regularmente"] },
      { id: "alimentacion", texto: "Tu alimentación", tipo: "opcion", opciones: ["Como de todo", "Vegetariana", "Vegana", "Baja en carbohidratos / keto", "Ayuno intermitente", "Otra"] },
      { id: "comidas", texto: "Comidas al día", tipo: "opcion", opciones: ["1–2", "3", "4–5", "Picoteo todo el día"] },
      { id: "bebidas", texto: "Refrescos o bebidas azucaradas", tipo: "opcion", opciones: ["Nunca", "Ocasional", "1 al día", "2 o más al día"] },
      { id: "sueno", texto: "Horas de sueño por noche", tipo: "opcion", opciones: ["Menos de 5", "5–6", "7–8", "Más de 8"] },
      { id: "ronquido", texto: "¿Roncas fuerte o te han dicho que dejas de respirar dormido(a)?", tipo: "si_no" },
      { id: "estres", texto: "Nivel de estrés", tipo: "opcion", opciones: ["Bajo", "Moderado", "Alto", "Muy alto"] },
      { id: "vacunas", texto: "Vacunas que tienes al día", tipo: "multiple", opciones: ["Influenza (último año)", "COVID-19", "Tétanos (últimos 10 años)", "Hepatitis B", "Neumococo", "VPH", "No lo sé"] },
      { id: "vivienda", texto: "Tu vivienda cuenta con", tipo: "multiple", opciones: ["Agua potable", "Drenaje", "Electricidad", "Convivencia con mascotas"] },
      { id: "exposicion", texto: "¿Tu trabajo te expone a químicos, polvo, turnos nocturnos o mucho tiempo sentado?", tipo: "texto" },
    ],
  },
  {
    id: "gineco",
    titulo: "Antecedentes gineco-obstétricos",
    descripcion: "Salud menstrual, embarazos y prevención.",
    quien: "paciente",
    soloMujeres: true,
    preguntas: [
      { id: "menarca", texto: "Edad de tu primera menstruación", tipo: "numero", unidad: "años" },
      { id: "ciclos", texto: "Tus ciclos", tipo: "opcion", opciones: ["Regulares", "Irregulares", "Ya no menstrúo (menopausia)", "Sin menstruación por otra causa"] },
      { id: "fum", texto: "Fecha de tu última menstruación", tipo: "fecha", si: { pregunta: "ciclos", valor: "ulares" } },
      { id: "menopausia_edad", texto: "Edad de la menopausia", tipo: "numero", unidad: "años", si: { pregunta: "ciclos", valor: "menopausia" } },
      { id: "embarazos", texto: "Embarazos", tipo: "lista", campos: [{ id: "gestas", texto: "Embarazos", tipo: "numero" }, { id: "partos", texto: "Partos", tipo: "numero" }, { id: "cesareas", texto: "Cesáreas", tipo: "numero" }, { id: "abortos", texto: "Abortos", tipo: "numero" }] },
      { id: "diabetes_gestacional", texto: "¿Tuviste diabetes o presión alta en algún embarazo?", tipo: "si_no" },
      { id: "embarazo_actual", texto: "¿Estás embarazada, lactando o buscando embarazo?", tipo: "opcion", requerida: true, opciones: ["No", "Embarazada", "Lactando", "Buscando embarazo"] },
      { id: "anticonceptivo", texto: "Método anticonceptivo", tipo: "opcion", opciones: ["Ninguno", "Pastillas", "DIU", "Implante", "Inyección", "Preservativo", "Salpingoclasia o vasectomía de la pareja", "Otro"] },
      { id: "terapia_hormonal", texto: "¿Usas terapia hormonal?", tipo: "si_no" },
      { id: "papanicolaou", texto: "Último Papanicolaou o VPH", tipo: "fecha" },
      { id: "mastografia", texto: "Última mastografía (40 años o más)", tipo: "fecha" },
    ],
  },
  {
    id: "sistemas",
    titulo: "Interrogatorio por aparatos y sistemas",
    descripcion: "Marca los síntomas que has tenido en los últimos 3 meses.",
    quien: "paciente",
    preguntas: [
      { id: "general", texto: "Generales", tipo: "multiple", opciones: ["Cansancio", "Cambio de peso sin querer", "Fiebre o sudores nocturnos", "Mucha hambre"] },
      { id: "endocrino", texto: "Endocrinológico", tipo: "multiple", opciones: ["Mucha sed", "Orinar muy seguido", "Intolerancia al frío o al calor", "Caída de cabello", "Manchas oscuras en cuello o axilas"] },
      { id: "cardio", texto: "Corazón y circulación", tipo: "multiple", opciones: ["Dolor o presión en el pecho", "Palpitaciones", "Hinchazón de pies", "Falta de aire al caminar"] },
      { id: "respiratorio", texto: "Respiratorio", tipo: "multiple", opciones: ["Tos persistente", "Silbido de pecho", "Ronquido o pausas al dormir"] },
      { id: "digestivo", texto: "Digestivo", tipo: "multiple", opciones: ["Agruras o reflujo", "Estreñimiento", "Diarrea", "Dolor abdominal", "Inflamación", "Náusea"] },
      { id: "urinario", texto: "Urinario y sexual", tipo: "multiple", opciones: ["Ardor al orinar", "Levantarse a orinar en la noche", "Disminución del deseo sexual", "Disfunción eréctil"] },
      { id: "neurologico", texto: "Neurológico", tipo: "multiple", opciones: ["Dolor de cabeza frecuente", "Mareo", "Hormigueo o ardor en pies o manos", "Visión borrosa", "Problemas de memoria"] },
      { id: "musculo", texto: "Músculos y articulaciones", tipo: "multiple", opciones: ["Dolor de articulaciones", "Dolor de espalda", "Calambres", "Debilidad"] },
      { id: "piel", texto: "Piel", tipo: "multiple", opciones: ["Heridas que tardan en sanar", "Resequedad", "Acné", "Manchas"] },
      { id: "animo", texto: "Ánimo y sueño", tipo: "multiple", opciones: ["Tristeza la mayor parte del tiempo", "Ansiedad o nervios", "Insomnio", "Atracones o comer por ansiedad"] },
      { id: "otros", texto: "Otros síntomas", tipo: "parrafo" },
    ],
  },
  // ---------------------------------------------------------------- Médico
  {
    id: "exploracion",
    titulo: "Exploración física",
    descripcion: "Signos vitales, somatometría y exploración por regiones.",
    quien: "medico",
    preguntas: [
      { id: "ta_sis", texto: "Presión sistólica", tipo: "numero", unidad: "mmHg", requerida: true },
      { id: "ta_dia", texto: "Presión diastólica", tipo: "numero", unidad: "mmHg", requerida: true },
      { id: "fc", texto: "Frecuencia cardiaca", tipo: "numero", unidad: "lpm", requerida: true },
      { id: "fr", texto: "Frecuencia respiratoria", tipo: "numero", unidad: "rpm", requerida: true },
      { id: "temp", texto: "Temperatura", tipo: "numero", unidad: "°C", requerida: true },
      { id: "sato2", texto: "Saturación de oxígeno", tipo: "numero", unidad: "%" },
      { id: "glucosa_capilar", texto: "Glucosa capilar", tipo: "numero", unidad: "mg/dL" },
      { id: "peso", texto: "Peso", tipo: "numero", unidad: "kg", requerida: true },
      { id: "talla", texto: "Talla", tipo: "numero", unidad: "cm", requerida: true },
      { id: "cintura", texto: "Circunferencia de cintura", tipo: "numero", unidad: "cm", requerida: true },
      { id: "cadera", texto: "Circunferencia de cadera", tipo: "numero", unidad: "cm" },
      { id: "grasa", texto: "Grasa corporal (bioimpedancia)", tipo: "numero", unidad: "%" },
      { id: "habitus", texto: "Habitus exterior", tipo: "parrafo", ayuda: "Edad aparente, constitución, estado de conciencia, actitud, marcha." },
      { id: "cabeza", texto: "Cabeza y cuello (incluye tiroides)", tipo: "region" },
      { id: "torax", texto: "Tórax (cardiopulmonar)", tipo: "region" },
      { id: "abdomen", texto: "Abdomen", tipo: "region" },
      { id: "extremidades", texto: "Extremidades (pulsos, edema, pies)", tipo: "region" },
      { id: "piel_exp", texto: "Piel y anexos (acantosis, estrías, lesiones)", tipo: "region" },
      { id: "neuro", texto: "Neurológico (sensibilidad con monofilamento si hay diabetes)", tipo: "region" },
      { id: "genitales", texto: "Genitales (si está indicado)", tipo: "region" },
    ],
  },
  {
    id: "estudios",
    titulo: "Resultados de estudios",
    descripcion: "Laboratorio y gabinete previos y actuales.",
    quien: "medico",
    preguntas: [
      { id: "laboratorio", texto: "Laboratorio relevante", tipo: "parrafo", ayuda: "Los que el paciente capturó en la app aparecen debajo como referencia." },
      { id: "gabinete", texto: "Gabinete (ultrasonido, ECG, densitometría…)", tipo: "parrafo" },
    ],
  },
  {
    id: "diagnostico",
    titulo: "Diagnósticos o problemas clínicos",
    descripcion: "Impresión diagnóstica con clave CIE-10 si se conoce.",
    quien: "medico",
    preguntas: [{ id: "diagnosticos", texto: "Diagnósticos", tipo: "lista", requerida: true, campos: [{ id: "diagnostico", texto: "Diagnóstico" }, { id: "cie10", texto: "CIE-10" }] }],
  },
  {
    id: "pronostico",
    titulo: "Pronóstico",
    descripcion: "Para la vida y para la función.",
    quien: "medico",
    preguntas: [
      { id: "vida", texto: "Para la vida", tipo: "opcion", requerida: true, opciones: ["Bueno", "Reservado", "Malo"] },
      { id: "funcion", texto: "Para la función", tipo: "opcion", requerida: true, opciones: ["Bueno", "Reservado", "Malo"] },
      { id: "comentario", texto: "Comentario", tipo: "texto" },
    ],
  },
  {
    id: "plan",
    titulo: "Indicación terapéutica y plan",
    descripcion: "Tratamiento, estudios solicitados y seguimiento.",
    quien: "medico",
    preguntas: [
      { id: "tratamiento", texto: "Indicación terapéutica", tipo: "parrafo", requerida: true, ayuda: "Medicamentos y péptidos también se registran en Indicaciones para que el paciente los siga en su app." },
      { id: "estudios_solicitados", texto: "Estudios solicitados", tipo: "parrafo" },
      { id: "referencias", texto: "Referencia a otros especialistas", tipo: "texto" },
      { id: "seguimiento", texto: "Próxima revisión", tipo: "opcion", opciones: ["2 semanas", "1 mes", "2 meses", "3 meses", "6 meses"] },
    ],
  },
];

export type Respuestas = Record<string, Record<string, unknown>>;

/** ¿Se muestra la pregunta? (condición dentro de la sección y sexo). */
export function visible(p: Pregunta, seccion: Record<string, unknown> | undefined): boolean {
  if (!p.si) return true;
  const v = seccion?.[p.si.pregunta];
  return Array.isArray(v) ? v.some((x) => String(x).includes(p.si!.valor)) : typeof v === "string" && v.includes(p.si.valor);
}

export const respondida = (v: unknown): boolean => {
  if (v === undefined || v === null || v === "") return false;
  if (Array.isArray(v)) return v.length > 0 && v.some((x) => (typeof x === "object" && x ? Object.values(x).some((y) => y !== "" && y !== undefined) : true));
  if (typeof v === "object") return Object.values(v as object).some((x) => respondida(x));
  return true;
};

/** Secciones que aplican a la persona (gineco-obstétricos solo para mujeres). */
export const seccionesPara = (sexo: string | undefined, quien?: "paciente" | "medico") =>
  SECCIONES_HISTORIA.filter((s) => (!s.soloMujeres || sexo === "Mujer") && (!quien || s.quien === quien));

/** Avance: preguntas obligatorias contestadas (y total contestadas) por sección. */
export function avance(secciones: Seccion[], r: Respuestas) {
  let req = 0;
  let ok = 0;
  const porSeccion: Record<string, { req: number; ok: number }> = {};
  for (const s of secciones) {
    const v = r[s.id] ?? {};
    const reqs = s.preguntas.filter((p) => p.requerida && visible(p, v));
    const hechas = reqs.filter((p) => respondida(v[p.id]) || (p.tipo === "si_no" && v[p.id] !== undefined));
    porSeccion[s.id] = { req: reqs.length, ok: hechas.length };
    req += reqs.length;
    ok += hechas.length;
  }
  return { porcentaje: req ? Math.round((ok / req) * 100) : 100, porSeccion };
}
