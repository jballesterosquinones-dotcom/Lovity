/**
 * Indicadores de un análisis de composición corporal por bioimpedancia (InBody 270/370/570/770 y equipos
 * similares: Tanita, Seca, Omron). Lo usan el lector de reportes (/api/composicion/leer), la captura manual
 * y la interpretación. Los rangos por defecto son los de referencia habituales; si el reporte imprime su
 * propio rango (que depende del peso y la estatura de la persona), se usa ese.
 */

export type Sexo = "F" | "M";
export type GrupoInBody = "composicion" | "musculo_grasa" | "metabolico" | "agua" | "control";

export type Indicador = {
  clave: string;
  nombre: string;
  unidad: string;
  grupo: GrupoInBody;
  /** Qué es y por qué importa, en simple. */
  explica: string;
  /** Qué hacer si está alto o bajo. */
  siAlto?: string;
  siBajo?: string;
  /** Rango de referencia por defecto (si el reporte no trae el suyo). */
  rango?: (s: Sexo) => [number, number];
  /** Algunos indicadores solo tienen un mínimo saludable (no hay "alto" malo). */
  soloMinimo?: boolean;
};

export const GRUPOS: { id: GrupoInBody; nombre: string }[] = [
  { id: "composicion", nombre: "Análisis de composición corporal" },
  { id: "musculo_grasa", nombre: "Músculo, grasa y obesidad" },
  { id: "metabolico", nombre: "Salud metabólica" },
  { id: "agua", nombre: "Agua y estado celular" },
  { id: "control", nombre: "Control de peso (objetivos del equipo)" },
];

export const INDICADORES: Indicador[] = [
  // ---------------------------------------------------------------- Composición
  { clave: "agua_total", nombre: "Agua corporal total", unidad: "L", grupo: "composicion", explica: "Toda el agua de tu cuerpo, dentro y fuera de las células. La mayor parte vive en el músculo.", siBajo: "Puede indicar poca masa muscular o deshidratación: toma agua suficiente y trabaja fuerza.", siAlto: "Si va con hinchazón, coméntalo con tu médico." },
  { clave: "agua_intracelular", nombre: "Agua intracelular", unidad: "L", grupo: "composicion", explica: "El agua dentro de tus células. Va de la mano con la cantidad y la salud de tu músculo.", siBajo: "Suele mejorar al ganar músculo con ejercicio de fuerza y proteína suficiente." },
  { clave: "agua_extracelular", nombre: "Agua extracelular", unidad: "L", grupo: "composicion", explica: "El agua fuera de las células (sangre y líquido entre tejidos). Sube con inflamación, retención o hinchazón.", siAlto: "Revisa la relación agua extracelular/total: si también está alta, coméntalo con tu médico." },
  { clave: "proteina", nombre: "Proteína", unidad: "kg", grupo: "composicion", explica: "La proteína de tus tejidos, sobre todo del músculo. Refleja tu estado de nutrición.", siBajo: "Aumenta la proteína en tus comidas y haz ejercicio de fuerza; tu nutrióloga te dice cuánta." },
  { clave: "minerales", nombre: "Minerales", unidad: "kg", grupo: "composicion", explica: "Los minerales del cuerpo, la mayor parte en los huesos.", siBajo: "Puede relacionarse con huesos débiles: calcio, vitamina D y ejercicio con carga. Coméntalo con tu médico." },
  { clave: "mineral_oseo", nombre: "Contenido mineral óseo", unidad: "kg", grupo: "composicion", explica: "La parte de los minerales que está en tus huesos. Es una estimación; la densitometría es la prueba exacta.", siBajo: "Platica con tu médico si conviene una densitometría." },
  { clave: "masa_grasa", nombre: "Masa grasa", unidad: "kg", grupo: "composicion", explica: "Los kilos de grasa de tu cuerpo.", siAlto: "Bajar grasa conservando músculo es la meta: déficit moderado de calorías, proteína y fuerza.", siBajo: "Muy poca grasa también afecta hormonas y defensas." },
  { clave: "masa_libre_grasa", nombre: "Masa libre de grasa", unidad: "kg", grupo: "composicion", explica: "Todo lo que no es grasa: músculo, agua, huesos y órganos.", siBajo: "Trabaja fuerza y proteína para recuperarla." },
  { clave: "masa_celular", nombre: "Masa celular corporal", unidad: "kg", grupo: "composicion", explica: "La parte activa de tu cuerpo (células que consumen energía). Es un buen reflejo de tu estado nutricional.", siBajo: "Puede indicar desnutrición o pérdida de músculo: coméntalo con tu médico." },

  // ---------------------------------------------------------------- Músculo y grasa
  { clave: "musculo_esqueletico", nombre: "Masa muscular esquelética", unidad: "kg", grupo: "musculo_grasa", explica: "El músculo que mueves a voluntad. Es tu mejor protección para el metabolismo, los huesos y la vejez.", siBajo: "Ejercicio de fuerza 2 a 3 veces por semana y proteína en cada comida." },
  { clave: "grasa_pct", nombre: "Porcentaje de grasa corporal", unidad: "%", grupo: "musculo_grasa", explica: "Qué parte de tu peso es grasa. Dice más de tu salud que el peso solo.", rango: (s) => (s === "M" ? [10, 20] : [18, 28]), siAlto: "Bájalo poco a poco cuidando el músculo; tu plan de nutrición te guía.", siBajo: "Muy bajo puede afectar hormonas: revísalo con tu médico." },
  { clave: "imc", nombre: "Índice de masa corporal (IMC)", unidad: "kg/m²", grupo: "musculo_grasa", explica: "Relación entre peso y estatura. No distingue músculo de grasa: úsalo junto con el % de grasa.", rango: () => [18.5, 25], siAlto: "Revísalo junto con tu % de grasa: si también está alto, hay exceso de grasa.", siBajo: "Puede indicar bajo peso: revisa tu alimentación con tu nutrióloga." },
  { clave: "smi", nombre: "Índice de masa muscular esquelética (SMI)", unidad: "kg/m²", grupo: "musculo_grasa", explica: "El músculo de brazos y piernas ajustado a tu estatura. Se usa para detectar sarcopenia (pérdida de músculo).", rango: (s) => (s === "M" ? [7, 99] : [5.7, 99]), soloMinimo: true, siBajo: "Está en zona de baja masa muscular: prioriza fuerza y proteína, y coméntalo con tu médico." },
  { clave: "grado_obesidad", nombre: "Grado de obesidad", unidad: "%", grupo: "musculo_grasa", explica: "Tu peso comparado con el peso ideal para tu estatura (100% es el ideal).", rango: () => [90, 110], siAlto: "Por arriba de 110% hay sobrepeso; arriba de 120%, obesidad.", siBajo: "Por debajo de 90% hay bajo peso." },
  { clave: "fmi", nombre: "Índice de masa grasa (FMI)", unidad: "kg/m²", grupo: "musculo_grasa", explica: "Los kilos de grasa ajustados a tu estatura.", siAlto: "Indica exceso de grasa para tu estatura." },
  { clave: "ffmi", nombre: "Índice de masa libre de grasa (FFMI)", unidad: "kg/m²", grupo: "musculo_grasa", explica: "Lo que no es grasa ajustado a tu estatura; refleja tu musculatura.", siBajo: "Trabaja fuerza y proteína para aumentarlo." },

  // ---------------------------------------------------------------- Metabólico
  { clave: "grasa_visceral_nivel", nombre: "Nivel de grasa visceral", unidad: "nivel", grupo: "metabolico", explica: "La grasa que rodea tus órganos dentro del abdomen. Es la más relacionada con diabetes, presión alta e infarto.", rango: () => [1, 9], siAlto: "Arriba de 10 hay riesgo: baja azúcares y harinas, muévete a diario y duerme bien. Es la grasa que más rápido responde." },
  { clave: "area_grasa_visceral", nombre: "Área de grasa visceral", unidad: "cm²", grupo: "metabolico", explica: "La misma grasa abdominal medida como área. Arriba de 100 cm² aumenta el riesgo cardiometabólico.", rango: () => [0, 100], siAlto: "Reducirla baja tu riesgo de diabetes y del corazón: alimentación, actividad diaria y sueño." },
  { clave: "relacion_cintura_cadera", nombre: "Relación cintura-cadera", unidad: "", grupo: "metabolico", explica: "Compara tu cintura con tu cadera. Más alta significa más grasa en el abdomen.", rango: (s) => (s === "M" ? [0.8, 0.9] : [0.75, 0.85]), siAlto: "Indica grasa abdominal: misma recomendación que la grasa visceral." },
  { clave: "cintura", nombre: "Circunferencia de cintura", unidad: "cm", grupo: "metabolico", explica: "La medida de tu cintura. Arriba de 90 cm en hombres u 80 cm en mujeres aumenta el riesgo (México).", rango: (s) => (s === "M" ? [60, 90] : [55, 80]), siAlto: "Reducirla unos centímetros ya mejora tu riesgo cardiometabólico." },
  { clave: "cadera", nombre: "Circunferencia de cadera", unidad: "cm", grupo: "metabolico", explica: "La medida de tu cadera; se usa para la relación cintura-cadera." },
  { clave: "tmb", nombre: "Metabolismo basal", unidad: "kcal/día", grupo: "metabolico", explica: "Las calorías que tu cuerpo gasta en reposo. Sube cuando ganas músculo.", siBajo: "Ganar músculo es la forma más sana de aumentarlo." },
  { clave: "puntuacion", nombre: "Puntuación del equipo (InBody Score)", unidad: "/100", grupo: "metabolico", explica: "Calificación general de tu composición corporal que da el equipo. 80 o más es buena.", rango: () => [80, 100], soloMinimo: true, siBajo: "Sube al ganar músculo y bajar grasa." },

  // ---------------------------------------------------------------- Agua y estado celular
  { clave: "ecw_tbw", nombre: "Relación agua extracelular / total (ECW/TBW)", unidad: "", grupo: "agua", explica: "Indica si el agua está en equilibrio. Lo normal es entre 0.360 y 0.390. Más alto sugiere inflamación, retención o hinchazón.", rango: () => [0.36, 0.39], siAlto: "Por arriba de 0.390 coméntalo con tu médico: puede haber inflamación, retención de líquidos o problemas de riñón o corazón.", siBajo: "Un poco bajo suele ser normal en personas con mucho músculo." },
  { clave: "angulo_fase", nombre: "Ángulo de fase", unidad: "°", grupo: "agua", explica: "Refleja la salud e integridad de tus células. Más alto es mejor; baja con la edad, la inflamación y la pérdida de músculo.", rango: () => [5, 99], soloMinimo: true, siBajo: "Por debajo de 5° conviene revisar nutrición, músculo e inflamación con tu médico." },

  // ---------------------------------------------------------------- Control (objetivos)
  { clave: "peso_objetivo", nombre: "Peso objetivo", unidad: "kg", grupo: "control", explica: "El peso que el equipo sugiere como meta según tu composición." },
  { clave: "control_peso", nombre: "Control de peso", unidad: "kg", grupo: "control", explica: "Cuánto peso sugiere el equipo subir (+) o bajar (−)." },
  { clave: "control_grasa", nombre: "Control de grasa", unidad: "kg", grupo: "control", explica: "Cuánta grasa sugiere el equipo bajar (−) o subir (+)." },
  { clave: "control_musculo", nombre: "Control de músculo", unidad: "kg", grupo: "control", explica: "Cuánto músculo sugiere el equipo ganar (+)." },
  { clave: "calorias_recomendadas", nombre: "Ingesta calórica recomendada", unidad: "kcal/día", grupo: "control", explica: "Las calorías diarias que sugiere el equipo; tu nutrióloga la ajusta a tu plan." },
];

export const INDICADOR = Object.fromEntries(INDICADORES.map((i) => [i.clave, i])) as Record<string, Indicador>;

/** Segmentos del cuerpo del análisis segmentario. */
export const SEGMENTOS = [
  { id: "brazo_der", nombre: "Brazo derecho" },
  { id: "brazo_izq", nombre: "Brazo izquierdo" },
  { id: "tronco", nombre: "Tronco" },
  { id: "pierna_der", nombre: "Pierna derecha" },
  { id: "pierna_izq", nombre: "Pierna izquierda" },
] as const;
export type Segmento = (typeof SEGMENTOS)[number]["id"];

/** Columnas del análisis segmentario: masa magra (kg y % de lo esperado), grasa (kg y %) y ECW/TBW por segmento. */
export const COLUMNAS_SEGMENTO = [
  { id: "magra_kg", nombre: "Masa magra", unidad: "kg" },
  { id: "magra_pct", nombre: "Magra vs. esperado", unidad: "%" },
  { id: "grasa_kg", nombre: "Grasa", unidad: "kg" },
  { id: "grasa_pct", nombre: "Grasa vs. esperado", unidad: "%" },
  { id: "ecw_tbw", nombre: "ECW/TBW", unidad: "" },
] as const;
export type ColumnaSegmento = (typeof COLUMNAS_SEGMENTO)[number]["id"];

/** Clave plana de un dato segmentario (por ejemplo "seg_brazo_der_magra_kg"). */
export const claveSegmento = (s: Segmento, c: ColumnaSegmento) => `seg_${s}_${c}`;
export const CLAVES_SEGMENTO = SEGMENTOS.flatMap((s) => COLUMNAS_SEGMENTO.map((c) => claveSegmento(s.id, c.id)));

/** Lo que se guarda del reporte completo dentro de `composicion.inbody`. */
export type DatosInBody = {
  valores: Record<string, number>;
  /** Rangos impresos en el reporte (dependen del peso y la estatura de la persona). */
  rangos: Record<string, [number, number]>;
  equipo?: string;
  /** Si los valores salieron de un reporte leído por la IA. */
  leido?: boolean;
};

export type Estado = "bajo" | "normal" | "alto" | "sin_rango";

export function rangoDe(clave: string, sexo: Sexo, d?: DatosInBody): [number, number] | null {
  return d?.rangos[clave] ?? INDICADOR[clave]?.rango?.(sexo) ?? null;
}

export function estadoDe(clave: string, valor: number, sexo: Sexo, d?: DatosInBody): Estado {
  const r = rangoDe(clave, sexo, d);
  if (!r) return "sin_rango";
  if (valor < r[0]) return "bajo";
  if (valor > r[1] && !INDICADOR[clave]?.soloMinimo) return "alto";
  return "normal";
}

/** Estado de un segmento: masa magra o grasa como % de lo esperado (normal 90–110 % y 80–160 %), ECW/TBW 0.360–0.390. */
export function estadoSegmento(c: ColumnaSegmento, valor: number): Estado {
  if (c === "magra_pct") return valor < 90 ? "bajo" : valor > 110 ? "alto" : "normal";
  if (c === "grasa_pct") return valor < 80 ? "bajo" : valor > 160 ? "alto" : "normal";
  if (c === "ecw_tbw") return valor > 0.39 ? "alto" : valor < 0.36 ? "bajo" : "normal";
  return "sin_rango";
}

/** Hallazgos principales para el resumen, de lo más importante a lo menos. */
export function hallazgos(d: DatosInBody, sexo: Sexo): { tono: "ok" | "warn" | "risk"; texto: string }[] {
  const v = d.valores;
  const out: { tono: "ok" | "warn" | "risk"; texto: string }[] = [];
  const fuera = (k: string) => (v[k] !== undefined ? estadoDe(k, v[k], sexo, d) : "sin_rango");
  if (v.grasa_visceral_nivel !== undefined && v.grasa_visceral_nivel >= 10) out.push({ tono: v.grasa_visceral_nivel >= 15 ? "risk" : "warn", texto: `Grasa visceral en nivel ${v.grasa_visceral_nivel}: es la que más eleva el riesgo de diabetes y del corazón.` });
  else if (v.area_grasa_visceral !== undefined && v.area_grasa_visceral > 100) out.push({ tono: "warn", texto: `Área de grasa visceral de ${v.area_grasa_visceral} cm² (arriba de 100): hay grasa abdominal de riesgo.` });
  if (v.ecw_tbw !== undefined && v.ecw_tbw > 0.39) out.push({ tono: v.ecw_tbw > 0.4 ? "risk" : "warn", texto: `Relación de agua ECW/TBW de ${v.ecw_tbw}: sugiere inflamación o retención de líquidos. Coméntalo con tu médico.` });
  if (fuera("smi") === "bajo") out.push({ tono: "risk", texto: `Índice de músculo (SMI) de ${v.smi} kg/m²: está en zona de baja masa muscular.` });
  else if (fuera("musculo_esqueletico") === "bajo") out.push({ tono: "warn", texto: "Tu masa muscular está por debajo de lo esperado para tu peso y estatura." });
  if (fuera("grasa_pct") === "alto") out.push({ tono: v.grasa_pct > (sexo === "M" ? 25 : 32) ? "risk" : "warn", texto: `Grasa corporal de ${v.grasa_pct}%, por arriba del rango saludable.` });
  if (fuera("angulo_fase") === "bajo") out.push({ tono: "warn", texto: `Ángulo de fase de ${v.angulo_fase}°: conviene revisar nutrición, músculo e inflamación.` });
  // Diferencia entre lados (más de 6 % entre derecho e izquierdo).
  for (const [a, b, nombre] of [["brazo_der", "brazo_izq", "brazos"], ["pierna_der", "pierna_izq", "piernas"]] as const) {
    const x = v[claveSegmento(a, "magra_kg")];
    const y = v[claveSegmento(b, "magra_kg")];
    if (x && y && Math.abs(x - y) / Math.max(x, y) > 0.06) out.push({ tono: "warn", texto: `Hay diferencia de músculo entre tus ${nombre} (${x} vs ${y} kg): un plan de fuerza puede equilibrarla.` });
  }
  if (!out.length) out.push({ tono: "ok", texto: "Tus indicadores principales están dentro de los rangos de referencia. ¡Sigue así!" });
  return out;
}
