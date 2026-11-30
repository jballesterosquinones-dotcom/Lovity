import type { Contexto } from "@/lib/motor";
import type { Evidencia, Veredicto } from "@/lib/tipos";

/**
 * Catálogo de péptidos. Regla: la evidencia nivel C (solo estudios en animales) nunca puede dar "recomendado";
 * como máximo "precaucion". Los medicamentos con receta siempre requieren médico.
 * Estado regulatorio a 2026-09; pendiente de revisión por un profesional de la salud.
 */
export type ResultadoPeptido = { veredicto: Veredicto; motivo: string; datos: string[] };

/** Resultado de una revisión de seguridad para la persona: pasa, pide cuidado, lo impide o no tenemos el dato. */
export type EstadoFiltro = "ok" | "cuidado" | "alerta" | "sin_dato";
export type Filtro = { nombre: string; revisar: (c: Contexto) => { estado: EstadoFiltro; detalle: string } };

/** Familias en las que se agrupa el catálogo cuando se muestra completo. */
export type FamiliaPeptido = "metabolismo" | "reparacion" | "crecimiento" | "piel" | "sexual" | "neuro" | "longevidad" | "mezcla" | "no_peptido";
export const FAMILIAS: { id: FamiliaPeptido; nombre: string; descripcion: string }[] = [
  { id: "metabolismo", nombre: "Incretinas y control metabólico", descripcion: "Peso, azúcar y apetito. Es la familia con más evidencia: varios son medicamentos aprobados." },
  { id: "crecimiento", nombre: "Eje de la hormona de crecimiento", descripcion: "Estimulan la hormona de crecimiento o imitan fragmentos de ella. Solo uno está aprobado, y para una indicación muy específica." },
  { id: "reparacion", nombre: "Reparación de tejidos", descripcion: "Se promueven para lesiones y recuperación. La evidencia es casi toda en animales." },
  { id: "piel", nombre: "Piel y colágeno", descripcion: "Desde suplementos orales con estudios modestos hasta péptidos inyectados sin estudios de seguridad." },
  { id: "sexual", nombre: "Deseo sexual y pigmentación", descripcion: "Actúan sobre los receptores de melanocortina: uno está aprobado, otro se vende de forma ilegal." },
  { id: "neuro", nombre: "Neuromoduladores", descripcion: "Se atribuyen efectos sobre memoria y estrés; fuera de Rusia la evidencia es escasa." },
  { id: "longevidad", nombre: "Longevidad y mitocondrias", descripcion: "Hipótesis atractivas con evidencia muy limitada, casi siempre sin réplica independiente." },
  { id: "mezcla", nombre: "Mezclas en un mismo frasco", descripcion: "Combinan péptidos sin estudios. Juntarlos no mejora la evidencia de ninguno." },
  {
    id: "no_peptido",
    nombre: "Se venden junto a los péptidos (no son péptidos)",
    descripcion: "Se ofrecen en las mismas tiendas y se inyectan igual, pero son otro tipo de molécula. Los evaluamos con el mismo criterio.",
  },
];

export type Peptido = {
  id: string;
  nombre: string;
  tipo: "Medicamento aprobado" | "En investigación (no aprobado)" | "Suplemento alimenticio";
  /** Qué tipo de molécula es, en una línea ("Agonista del receptor de GLP-1"). */
  clase: string;
  familia: FamiliaPeptido;
  /** Otros nombres con los que se vende o se busca. */
  alias?: string[];
  /** Se vende junto a los péptidos pero no lo es (se marca en su ficha). */
  noEsPeptido?: true;
  queEs: string;
  paraQueSeEstudia: string;
  evidencia: Evidencia;
  regulacion: { fda: string; mexico: string; deporte?: string };
  contraindicaciones: string[];
  efectosAdversos: string[];
  /** Ids de las metas con las que se relaciona. */
  metas: string[];
  evaluar: (c: Contexto) => ResultadoPeptido;
  /** Lo que se revisa antes de considerarlo; se muestra como lista con el resultado de cada punto. */
  filtros: Filtro[];
  /** Análisis que importan para este péptido (claves del catálogo, o "imc"). */
  valoresClave: string[];
  /** Lo que un médico suele pedir antes de iniciarlo. */
  antesDeEmpezar: string[];
  /** Qué se vigila durante el uso y cuándo. */
  seguimiento: { cuando: string; que: string }[];
};

const glucosaAlta = (c: Contexto) =>
  (c.v("glucosa") ?? 0) >= 100 || (c.v("hba1c") ?? 0) >= 5.7 || c.tiene("prediabetes") || c.tiene("diabetes");

// ---------------------------------------------------------------- Filtros de seguridad

/** Filtro por un antecedente del perfil. */
const porCondicion = (id: string, nombre: string, gravedad: "alerta" | "cuidado" = "alerta"): Filtro => ({
  nombre,
  revisar: (c) => (c.tiene(id) ? { estado: gravedad, detalle: "Lo marcaste en tu perfil" } : { estado: "ok", detalle: "No lo marcaste en tu perfil" }),
});

const F_MEDULAR = porCondicion("tiroides_medular", "Cáncer medular de tiroides o MEN2 (tú o tu familia)");
const F_EMBARAZO = porCondicion("embarazo", "Embarazo, lactancia o buscando embarazo");
const F_PANCREATITIS = porCondicion("pancreatitis", "Pancreatitis", "cuidado");
const F_TCA = porCondicion("trastorno_alimentario", "Trastorno de la conducta alimentaria");
const F_CANCER = porCondicion("cancer", "Cáncer actual o en los últimos 5 años");
const F_PRESION = porCondicion("hipertension", "Presión alta");
const F_CORAZON = porCondicion("cardiovascular", "Enfermedad del corazón, infarto o derrame");

const F_ANTIDIABETICOS: Filtro = {
  nombre: "Medicamentos para el azúcar",
  revisar: (c) =>
    c.toma("antidiabeticos")
      ? { estado: "cuidado", detalle: "Los tomas: con insulina u otros, el azúcar puede bajar de más y el médico ajusta la dosis" }
      : { estado: "ok", detalle: "No los marcaste en tu perfil" },
};

/** Azúcar en sangre: para lo que puede subirla. */
const filtroAzucar = (gravedad: "alerta" | "cuidado"): Filtro => ({
  nombre: "Azúcar en sangre",
  revisar: (c) => {
    const claves = ["glucosa", "hba1c"].filter((k) => c.v(k) !== undefined);
    if (glucosaAlta(c)) return { estado: gravedad, detalle: claves.length ? `Elevada: ${claves.map(c.dato).join(" · ")}` : "Marcaste diabetes o prediabetes" };
    if (!claves.length) return { estado: "sin_dato", detalle: "Sube un estudio con glucosa o HbA1c" };
    return { estado: "ok", detalle: claves.map(c.dato).join(" · ") };
  },
});

const F_RINON: Filtro = {
  nombre: "Función de los riñones",
  revisar: (c) => {
    const tfge = c.v("tfge");
    if (c.tiene("renal") || (tfge !== undefined && tfge < 30))
      return { estado: "cuidado", detalle: tfge !== undefined ? c.dato("tfge") : "Marcaste enfermedad de los riñones" };
    if (tfge === undefined) return { estado: "sin_dato", detalle: "Sube un estudio con creatinina" };
    return { estado: "ok", detalle: c.dato("tfge") };
  },
};

const F_WILSON: Filtro = {
  nombre: "Enfermedad de Wilson u otro trastorno del cobre",
  revisar: () => ({ estado: "sin_dato", detalle: "No lo preguntamos: coméntalo con tu médico" }),
};

const FILTROS_GLP1 = [F_MEDULAR, F_EMBARAZO, F_TCA, F_PANCREATITIS, F_ANTIDIABETICOS];
const FILTROS_NO_APROBADO = [F_CANCER, F_EMBARAZO];

// ---------------------------------------------------------------- Protocolos

const GLP1_ANTES = [
  "Glucosa en ayunas y hemoglobina glucosilada (HbA1c)",
  "Perfil de lípidos (colesterol y triglicéridos)",
  "Función de riñones (creatinina) y de hígado (ALT, AST)",
  "Revisar antecedentes de pancreatitis, vesícula y cáncer medular de tiroides",
  "Prueba de embarazo si hay posibilidad",
];
const GLP1_SEGUIMIENTO = [
  { cuando: "Cada 4 semanas", que: "Peso, náusea o molestias digestivas y ajuste de dosis con tu médico" },
  { cuando: "A los 3 meses", que: "HbA1c o glucosa, perfil de lípidos y peso" },
  { cuando: "Cada 6 a 12 meses", que: "Química sanguínea, función de riñones y de hígado" },
  { cuando: "Todo el tiempo", que: "Proteína suficiente y ejercicio de fuerza para no perder músculo" },
  { cuando: "Señal de alarma", que: "Dolor abdominal fuerte que no se quita: acude a urgencias" },
];
const SIN_PROTOCOLO: Pick<Peptido, "antesDeEmpezar" | "seguimiento"> = { antesDeEmpezar: [], seguimiento: [] };

/** Weight-related conditions that, with BMI ≥ 27, make GLP-1 drugs an option. */
function comorbilidadesPeso(c: Contexto): string[] {
  const out: string[] = [];
  if (glucosaAlta(c)) out.push("azúcar elevada");
  if (c.tiene("hipertension")) out.push("presión alta");
  if (c.tiene("colesterol") || (c.v("ldl") ?? 0) >= 130 || (c.v("trigliceridos") ?? 0) >= 150) out.push("colesterol o triglicéridos altos");
  if (c.tiene("cardiovascular")) out.push("enfermedad cardiovascular");
  return out;
}

function evaluarGlp1(c: Contexto, nombre: string): ResultadoPeptido {
  const imcTxt = `IMC: ${c.imc.toFixed(1)}`;
  if (c.tiene("tiroides_medular"))
    return { veredicto: "no_recomendado", motivo: `Está contraindicado si tú o tu familia tienen cáncer medular de tiroides o MEN2.`, datos: ["Antecedente de cáncer medular de tiroides o MEN2"] };
  if (c.tiene("embarazo")) return { veredicto: "no_recomendado", motivo: "No se usa en embarazo ni lactancia.", datos: ["Embarazo o lactancia"] };
  if (c.tiene("trastorno_alimentario"))
    return { veredicto: "no_recomendado", motivo: "Con un trastorno de la conducta alimentaria, un medicamento para bajar de peso puede ser dañino.", datos: ["Trastorno de la conducta alimentaria"] };

  const comorb = comorbilidadesPeso(c);
  const indicado = c.imc >= 30 || (c.imc >= 27 && comorb.length > 0) || c.tiene("diabetes");
  if (!indicado)
    return {
      veredicto: "no_recomendado",
      motivo: `Con tu peso y resultados actuales no tienes indicación médica para ${nombre}. Los beneficios se estudiaron en personas con obesidad, sobrepeso con otras enfermedades, o diabetes.`,
      datos: [imcTxt],
    };
  if (c.tiene("pancreatitis"))
    return {
      veredicto: "precaucion",
      motivo: "Por tu peso podría estar indicado, pero tuviste pancreatitis: se usa con mucha cautela. Tu médico debe valorarlo.",
      datos: [imcTxt, "Antecedente de pancreatitis"],
    };
  return {
    veredicto: "recomendado",
    motivo: `Cumples el perfil en el que ${nombre} mostró beneficios (${c.tiene("diabetes") ? "diabetes" : c.imc >= 30 ? "obesidad" : "sobrepeso con " + comorb.join(", ")}). Es un medicamento con receta: platícalo con tu médico.`,
    datos: [imcTxt, ...comorb.map((x) => x[0].toUpperCase() + x.slice(1))],
  };
}

function evaluarNoAprobado(c: Contexto, extra?: (c: Contexto) => ResultadoPeptido | null): ResultadoPeptido {
  if (c.tiene("cancer"))
    return {
      veredicto: "no_recomendado",
      motivo: "Con cáncer actual o reciente no se recomienda: en estudios con animales estimula el crecimiento de tejidos y vasos sanguíneos.",
      datos: ["Antecedente de cáncer"],
    };
  if (c.tiene("embarazo")) return { veredicto: "no_recomendado", motivo: "No hay ningún dato de seguridad en embarazo o lactancia.", datos: ["Embarazo o lactancia"] };
  const r = extra?.(c);
  if (r) return r;
  return {
    veredicto: "precaucion",
    motivo: "No tiene ensayos clínicos en humanos que demuestren que funciona y es seguro, y los productos que se venden no tienen control de calidad regulado. Si lo consideras, hazlo solo con un médico.",
    datos: [],
  };
}

export const PEPTIDOS: Peptido[] = [
  {
    id: "semaglutida",
    metas: ["peso", "azucar", "corazon"],
    nombre: "Semaglutida",
    tipo: "Medicamento aprobado",
    clase: "Agonista del receptor de GLP-1",
    familia: "metabolismo",
    alias: ["Ozempic", "Wegovy"],
    queEs: "Un análogo de GLP-1, una hormona intestinal que reduce el apetito y mejora el control del azúcar. Se aplica una vez por semana.",
    paraQueSeEstudia: "Diabetes tipo 2, obesidad y reducción del riesgo de infarto en personas con obesidad y enfermedad cardiovascular.",
    evidencia: {
      nivel: "A",
      resumen: "En ensayos grandes redujo cerca de 15% del peso corporal en un año y 20% los eventos cardiovasculares graves en personas con obesidad y enfermedad del corazón.",
      fuentes: ["STEP 1, NEJM 2021", "SELECT, NEJM 2023"],
    },
    regulacion: { fda: "Aprobada: diabetes tipo 2 (2017), obesidad (2021), reducción de riesgo cardiovascular (2024)", mexico: "Aprobada para diabetes tipo 2 (Ozempic). Requiere receta." },
    contraindicaciones: ["Cáncer medular de tiroides o MEN2 (personal o familiar)", "Embarazo y lactancia", "Antecedente de pancreatitis (con cautela)"],
    efectosAdversos: ["Náusea, vómito, diarrea o estreñimiento", "Pérdida de masa muscular si no se acompaña de proteína y fuerza", "Problemas de vesícula biliar"],
    evaluar: (c) => evaluarGlp1(c, "la semaglutida"),
    filtros: FILTROS_GLP1,
    valoresClave: ["imc", "hba1c", "glucosa", "trigliceridos", "ldl", "alt", "tfge"],
    antesDeEmpezar: GLP1_ANTES,
    seguimiento: GLP1_SEGUIMIENTO,
  },
  {
    id: "tirzepatida",
    metas: ["peso", "azucar"],
    nombre: "Tirzepatida",
    tipo: "Medicamento aprobado",
    clase: "Coagonista GIP/GLP-1 (doble incretina)",
    familia: "metabolismo",
    alias: ["Mounjaro", "Zepbound"],
    queEs: "Actúa sobre dos hormonas intestinales (GIP y GLP-1): reduce el apetito y mejora el azúcar. Se aplica una vez por semana.",
    paraQueSeEstudia: "Diabetes tipo 2, obesidad y apnea obstructiva del sueño asociada a obesidad.",
    evidencia: {
      nivel: "A",
      resumen: "En el ensayo SURMOUNT-1 redujo en promedio hasta 21% del peso corporal en 72 semanas.",
      fuentes: ["SURMOUNT-1, NEJM 2022", "SURPASS (programa de ensayos en diabetes tipo 2)"],
    },
    regulacion: { fda: "Aprobada: diabetes tipo 2 (2022), obesidad (2023), apnea del sueño con obesidad (2024)", mexico: "Verifica el registro vigente con COFEPRIS. Requiere receta." },
    contraindicaciones: ["Cáncer medular de tiroides o MEN2 (personal o familiar)", "Embarazo y lactancia", "Antecedente de pancreatitis (con cautela)"],
    efectosAdversos: ["Náusea, vómito, diarrea", "Pérdida de masa muscular si no se acompaña de proteína y fuerza", "Problemas de vesícula biliar"],
    evaluar: (c) => evaluarGlp1(c, "la tirzepatida"),
    filtros: FILTROS_GLP1,
    valoresClave: ["imc", "hba1c", "glucosa", "trigliceridos", "ldl", "alt", "tfge"],
    antesDeEmpezar: GLP1_ANTES,
    seguimiento: GLP1_SEGUIMIENTO,
  },
  {
    id: "tesamorelina",
    metas: ["peso"],
    nombre: "Tesamorelina",
    tipo: "Medicamento aprobado",
    clase: "Análogo estabilizado de GHRH (hormona liberadora de hormona de crecimiento)",
    familia: "crecimiento",
    alias: ["Egrifta"],
    queEs: "Un análogo de la hormona que estimula la liberación de hormona de crecimiento (GHRH).",
    paraQueSeEstudia: "Reducir la grasa abdominal en personas con VIH y lipodistrofia. Es su única indicación aprobada.",
    evidencia: {
      nivel: "A",
      resumen: "Redujo la grasa visceral en personas con VIH y lipodistrofia. No hay evidencia sólida para antienvejecimiento ni pérdida de peso en otras personas.",
      fuentes: ["Falutz et al., NEJM 2007"],
    },
    regulacion: { fda: "Aprobada (2010) solo para lipodistrofia asociada a VIH", mexico: "Sin registro sanitario conocido" },
    contraindicaciones: ["Cáncer activo", "Embarazo", "Problemas de hipófisis"],
    efectosAdversos: ["Dolor articular", "Retención de líquidos", "Puede elevar el azúcar en sangre"],
    evaluar: (c) => {
      if (c.tiene("cancer")) return { veredicto: "no_recomendado", motivo: "Está contraindicada con cáncer activo.", datos: ["Antecedente de cáncer"] };
      return {
        veredicto: "no_recomendado",
        motivo: "Solo está aprobada y estudiada para lipodistrofia en personas con VIH. Para otros fines (antienvejecimiento, grasa abdominal en general) no hay evidencia suficiente.",
        datos: [],
      };
    },
    filtros: [F_CANCER, F_EMBARAZO, filtroAzucar("cuidado")],
    valoresClave: ["glucosa", "hba1c"],
    antesDeEmpezar: ["Glucosa en ayunas y HbA1c", "IGF-1 (factor de crecimiento)", "Descartar cáncer activo y problemas de hipófisis"],
    seguimiento: [
      { cuando: "A los 3 meses", que: "Glucosa, HbA1c e IGF-1" },
      { cuando: "Todo el tiempo", que: "Hinchazón, dolor articular u hormigueo en las manos" },
    ],
  },
  {
    id: "bremelanotida",
    metas: [],
    nombre: "Bremelanotida (PT-141)",
    tipo: "Medicamento aprobado",
    clase: "Agonista de receptores de melanocortina (MC4R)",
    familia: "sexual",
    alias: ["PT-141", "Vyleesi"],
    queEs: "Actúa sobre receptores del cerebro relacionados con el deseo sexual. Se aplica antes de la actividad sexual.",
    paraQueSeEstudia: "Deseo sexual bajo que causa angustia en mujeres antes de la menopausia.",
    evidencia: {
      nivel: "A",
      resumen: "En ensayos clínicos (RECONNECT) mejoró de forma modesta el deseo sexual en mujeres premenopáusicas.",
      fuentes: ["Kingsberg et al., Obstetrics & Gynecology 2019"],
    },
    regulacion: { fda: "Aprobada (2019) para mujeres premenopáusicas con deseo sexual hipoactivo", mexico: "Sin registro sanitario conocido" },
    contraindicaciones: ["Presión alta no controlada", "Enfermedad cardiovascular"],
    efectosAdversos: ["Náusea (frecuente)", "Enrojecimiento facial", "Aumento temporal de la presión", "Oscurecimiento de la piel con uso repetido"],
    evaluar: (c) => {
      if (c.tiene("hipertension") || c.tiene("cardiovascular"))
        return { veredicto: "no_recomendado", motivo: "Eleva la presión arterial temporalmente; está contraindicada con presión alta o enfermedad del corazón.", datos: [c.tiene("hipertension") ? "Presión alta" : "Enfermedad cardiovascular"] };
      if (c.sexo === "M") return { veredicto: "no_recomendado", motivo: "Solo está aprobada y estudiada en mujeres premenopáusicas.", datos: [] };
      if (c.tiene("embarazo")) return { veredicto: "no_recomendado", motivo: "No se usa en embarazo.", datos: ["Embarazo o lactancia"] };
      return { veredicto: "precaucion", motivo: "Solo aplica si tienes deseo sexual bajo que te causa angustia y aún no estás en la menopausia. Requiere valoración médica.", datos: [] };
    },
    filtros: [F_PRESION, F_CORAZON, F_EMBARAZO],
    valoresClave: [],
    antesDeEmpezar: ["Medición de presión arterial", "Descartar otras causas del deseo bajo: medicamentos, hormonas, depresión o problemas de pareja"],
    seguimiento: [
      { cuando: "Primeras aplicaciones", que: "Náusea y presión arterial" },
      { cuando: "Con uso repetido", que: "Manchas oscuras en cara, encías o pecho" },
    ],
  },
  {
    id: "colageno",
    metas: ["piel", "longevidad"],
    nombre: "Péptidos de colágeno (oral)",
    tipo: "Suplemento alimenticio",
    clase: "Péptidos de colágeno hidrolizado, por vía oral",
    familia: "piel",
    queEs: "Colágeno hidrolizado en fragmentos pequeños que se toman en polvo o cápsulas.",
    paraQueSeEstudia: "Elasticidad e hidratación de la piel, dolor articular y, junto con ejercicio, masa muscular.",
    evidencia: {
      nivel: "B",
      resumen: "Ensayos clínicos muestran mejoras modestas en elasticidad de la piel y dolor articular. La calidad de los estudios es variable y muchos los financia la industria.",
      fuentes: ["de Miranda et al., meta-análisis, Int J Dermatol 2021", "García-Coronado et al., meta-análisis (osteoartritis), Int Orthop 2019"],
    },
    regulacion: { fda: "Se vende como suplemento dietético (no es medicamento)", mexico: "Suplemento alimenticio" },
    contraindicaciones: ["Alergia a la fuente (pescado, bovino)"],
    efectosAdversos: ["Molestias digestivas leves"],
    evaluar: (c) => {
      if (c.tiene("renal") || (c.v("tfge") ?? 100) < 30)
        return { veredicto: "precaucion", motivo: "Suma proteína a tu dieta; con riñones que filtran poco, consúltalo con tu médico.", datos: [c.dato("tfge")] };
      if (c.edad >= 40)
        return { veredicto: "recomendado", motivo: "A partir de los 40 la producción de colágeno baja; podría ayudarte con piel y articulaciones. El efecto es modesto.", datos: [`Edad: ${c.edad} años`] };
      return { veredicto: "no_necesario", motivo: "A tu edad el beneficio esperado es pequeño; una dieta con suficiente proteína es suficiente.", datos: [`Edad: ${c.edad} años`] };
    },
    filtros: [F_RINON],
    valoresClave: ["tfge"],
    antesDeEmpezar: [],
    seguimiento: [{ cuando: "A los 3 meses", que: "Valora si notas cambio en piel o articulaciones; si no, no vale la pena seguir" }],
  },
  {
    id: "bpc-157",
    metas: ["piel"],
    nombre: "BPC-157",
    tipo: "En investigación (no aprobado)",
    clase: "Pentadecapéptido derivado de una proteína gástrica",
    familia: "reparacion",
    queEs: "Un fragmento de una proteína del jugo gástrico, promovido para la recuperación de lesiones de tendones, músculos e intestino.",
    paraQueSeEstudia: "Cicatrización de tendones, ligamentos, músculo y mucosa intestinal.",
    evidencia: {
      nivel: "C",
      resumen: "Casi toda la evidencia viene de estudios en animales. No hay ensayos clínicos controlados en humanos que demuestren eficacia o seguridad.",
      fuentes: ["Seiwerth et al., revisión, Curr Pharm Des 2018"],
    },
    regulacion: {
      fda: "No aprobado. En 2023 la FDA lo clasificó entre las sustancias con posibles riesgos de seguridad para farmacias magistrales.",
      mexico: "Sin registro sanitario",
      deporte: "Prohibido por la Agencia Mundial Antidopaje (WADA)",
    },
    contraindicaciones: ["Cáncer actual o reciente (estimula la formación de vasos sanguíneos en animales)", "Embarazo y lactancia"],
    efectosAdversos: ["Desconocidos en humanos por falta de estudios", "Riesgo de contaminación o dosis incorrecta en productos no regulados"],
    evaluar: (c) => evaluarNoAprobado(c),
    filtros: FILTROS_NO_APROBADO,
    valoresClave: [],
    ...SIN_PROTOCOLO,
  },
  {
    id: "tb-500",
    metas: ["piel", "musculo"],
    nombre: "TB-500 (timosina beta-4)",
    tipo: "En investigación (no aprobado)",
    clase: "Fragmento sintético de la timosina beta-4",
    familia: "reparacion",
    queEs: "Un fragmento sintético de la timosina beta-4, una proteína que participa en la reparación de tejidos.",
    paraQueSeEstudia: "Recuperación de lesiones musculares y de tejidos blandos.",
    evidencia: {
      nivel: "C",
      resumen: "La evidencia es de estudios en animales y de laboratorio. No hay ensayos clínicos en humanos para los usos con los que se promueve.",
      fuentes: ["Goldstein et al., revisión, Expert Opin Biol Ther 2012"],
    },
    regulacion: {
      fda: "No aprobado. En 2023 la FDA lo clasificó entre las sustancias con posibles riesgos de seguridad para farmacias magistrales.",
      mexico: "Sin registro sanitario",
      deporte: "Prohibido por la Agencia Mundial Antidopaje (WADA)",
    },
    contraindicaciones: ["Cáncer actual o reciente", "Embarazo y lactancia"],
    efectosAdversos: ["Desconocidos en humanos por falta de estudios", "Riesgo de contaminación en productos no regulados"],
    evaluar: (c) => evaluarNoAprobado(c),
    filtros: FILTROS_NO_APROBADO,
    valoresClave: [],
    ...SIN_PROTOCOLO,
  },
  {
    id: "cjc-ipamorelina",
    metas: ["musculo", "longevidad"],
    nombre: "CJC-1295 / Ipamorelina",
    tipo: "En investigación (no aprobado)",
    clase: "Análogo de GHRH (CJC-1295) + secretagogo de hormona de crecimiento (ipamorelina)",
    familia: "crecimiento",
    alias: ["CJC-1295", "Ipamorelina"],
    queEs: "Péptidos que estimulan la liberación de hormona de crecimiento. Se venden juntos para \"antienvejecimiento\" y composición corporal.",
    paraQueSeEstudia: "Aumentar la hormona de crecimiento y el IGF-1.",
    evidencia: {
      nivel: "C",
      resumen: "Hay estudios pequeños en humanos que muestran que suben la hormona de crecimiento, pero ninguno demuestra beneficios de salud ni seguridad a largo plazo.",
      fuentes: ["Teichman et al., J Clin Endocrinol Metab 2006 (CJC-1295)"],
    },
    regulacion: {
      fda: "No aprobados. En 2023 la FDA los clasificó entre las sustancias con posibles riesgos de seguridad para farmacias magistrales.",
      mexico: "Sin registro sanitario",
      deporte: "Prohibidos por la Agencia Mundial Antidopaje (WADA)",
    },
    contraindicaciones: ["Cáncer actual o reciente", "Diabetes o prediabetes (pueden subir el azúcar)", "Embarazo y lactancia"],
    efectosAdversos: ["Retención de líquidos", "Aumento del azúcar en sangre", "Dolor articular"],
    evaluar: (c) =>
      evaluarNoAprobado(c, (c) =>
        glucosaAlta(c)
          ? {
              veredicto: "no_recomendado",
              motivo: "Al subir la hormona de crecimiento pueden elevar tu azúcar, que ya está por arriba de lo normal.",
              datos: ["glucosa", "hba1c"].filter((k) => c.v(k) !== undefined).map(c.dato),
            }
          : null,
      ),
    filtros: [F_CANCER, F_EMBARAZO, filtroAzucar("alerta")],
    valoresClave: ["glucosa", "hba1c", "insulina"],
    antesDeEmpezar: ["Glucosa en ayunas y HbA1c", "IGF-1 (factor de crecimiento)"],
    seguimiento: [
      { cuando: "A los 3 meses", que: "Glucosa, HbA1c e IGF-1: si suben, se suspende" },
      { cuando: "Todo el tiempo", que: "Hinchazón o dolor articular" },
    ],
  },
  {
    id: "ghk-cu",
    metas: ["piel"],
    nombre: "GHK-Cu (péptido de cobre)",
    tipo: "En investigación (no aprobado)",
    clase: "Tripéptido unido a cobre (glicil-histidil-lisina)",
    familia: "piel",
    alias: ["Péptido de cobre"],
    queEs: "Un pequeño péptido unido a cobre que existe de forma natural en el cuerpo. Se usa en cremas y, sin aprobación, inyectado.",
    paraQueSeEstudia: "Piel (arrugas, firmeza, cicatrización) y cabello.",
    evidencia: {
      nivel: "C",
      resumen: "Hay estudios pequeños de uso tópico en piel con resultados favorables. Para uso inyectable no hay estudios de eficacia ni seguridad en humanos.",
      fuentes: ["Pickart et al., revisión, Int J Mol Sci 2018"],
    },
    regulacion: { fda: "No aprobado como medicamento; se usa como ingrediente cosmético tópico", mexico: "Solo como ingrediente cosmético" },
    contraindicaciones: ["Enfermedad de Wilson u otros trastornos del cobre", "Embarazo y lactancia (uso inyectable)"],
    efectosAdversos: ["Irritación local (tópico)", "Desconocidos si se inyecta"],
    evaluar: (c) =>
      evaluarNoAprobado(c, () => ({
        veredicto: "precaucion",
        motivo: "En crema es de bajo riesgo y puede ayudar un poco a la piel. Inyectado no tiene estudios de seguridad: no lo recomendamos de esa forma.",
        datos: [],
      })),
    filtros: [F_WILSON, ...FILTROS_NO_APROBADO],
    valoresClave: [],
    antesDeEmpezar: [],
    seguimiento: [{ cuando: "En crema", que: "Irritación o enrojecimiento: si aparece, suspéndelo" }],
  },
  {
    id: "liraglutida",
    nombre: "Liraglutida",
    tipo: "Medicamento aprobado",
    clase: "Agonista del receptor de GLP-1, de aplicación diaria",
    familia: "metabolismo",
    alias: ["Saxenda", "Victoza"],
    metas: ["peso", "azucar", "corazon"],
    queEs: "Un análogo de GLP-1 de aplicación diaria, de la misma familia que la semaglutida pero más antiguo.",
    paraQueSeEstudia: "Diabetes tipo 2 y obesidad.",
    evidencia: {
      nivel: "A",
      resumen: "Redujo en promedio 8% del peso en un año y, en personas con diabetes y riesgo cardiovascular, disminuyó los eventos cardiovasculares.",
      fuentes: ["SCALE Obesity and Prediabetes, NEJM 2015", "LEADER, NEJM 2016"],
    },
    regulacion: { fda: "Aprobada: diabetes tipo 2 (2010), obesidad (2014)", mexico: "Disponible con receta (Victoza, Saxenda); verifica el registro vigente con COFEPRIS." },
    contraindicaciones: ["Cáncer medular de tiroides o MEN2 (personal o familiar)", "Embarazo y lactancia", "Antecedente de pancreatitis (con cautela)"],
    efectosAdversos: ["Náusea, vómito, diarrea", "Problemas de vesícula biliar", "Se aplica todos los días"],
    evaluar: (c) => evaluarGlp1(c, "la liraglutida"),
    filtros: FILTROS_GLP1,
    valoresClave: ["imc", "hba1c", "glucosa", "trigliceridos", "ldl", "alt", "tfge"],
    antesDeEmpezar: GLP1_ANTES,
    seguimiento: GLP1_SEGUIMIENTO,
  },
  {
    id: "aod-9604",
    nombre: "AOD-9604",
    tipo: "En investigación (no aprobado)",
    clase: "Fragmento sintético de la hormona de crecimiento (aminoácidos 176 a 191)",
    familia: "crecimiento",
    metas: ["peso"],
    queEs: "Un fragmento modificado de la hormona de crecimiento, promovido para \"quemar grasa\".",
    paraQueSeEstudia: "Se desarrolló como tratamiento para la obesidad.",
    evidencia: {
      nivel: "B",
      resumen: "Sí se probó en humanos: en ensayos clínicos para obesidad no logró una pérdida de peso significativa frente a placebo y su desarrollo se abandonó.",
      fuentes: ["Stier et al., seguridad en humanos, J Endocrinol Metab 2013"],
    },
    regulacion: { fda: "No aprobado", mexico: "Sin registro sanitario", deporte: "Prohibido por la Agencia Mundial Antidopaje (WADA)" },
    contraindicaciones: ["Embarazo y lactancia", "Cáncer actual o reciente"],
    efectosAdversos: ["Poco estudiados a largo plazo", "Riesgo de contaminación en productos no regulados"],
    evaluar: () => ({
      veredicto: "no_recomendado",
      motivo: "Se probó en personas para bajar de peso y no funcionó mejor que el placebo. Hay opciones con evidencia real para eso.",
      datos: [],
    }),
    filtros: FILTROS_NO_APROBADO,
    valoresClave: [],
    ...SIN_PROTOCOLO,
  },
  {
    id: "epitalon",
    nombre: "Epitalón",
    tipo: "En investigación (no aprobado)",
    clase: "Tetrapéptido sintético (Ala-Glu-Asp-Gly)",
    familia: "longevidad",
    alias: ["Epitalon", "Epithalon"],
    metas: ["longevidad"],
    queEs: "Un péptido sintético de 4 aminoácidos promovido como \"antienvejecimiento\" por su supuesto efecto sobre los telómeros.",
    paraQueSeEstudia: "Envejecimiento, sueño y telómeros.",
    evidencia: {
      nivel: "C",
      resumen: "La evidencia proviene casi toda de un mismo grupo de investigación en Rusia, principalmente en animales y sin réplica independiente.",
      fuentes: ["Khavinson, Peptides and Ageing, Neuro Endocrinol Lett 2002"],
    },
    regulacion: { fda: "No aprobado", mexico: "Sin registro sanitario" },
    contraindicaciones: ["Cáncer actual o reciente", "Embarazo y lactancia"],
    efectosAdversos: ["Desconocidos en humanos por falta de estudios"],
    evaluar: (c) => evaluarNoAprobado(c),
    filtros: FILTROS_NO_APROBADO,
    valoresClave: [],
    ...SIN_PROTOCOLO,
  },
  {
    id: "mots-c",
    nombre: "MOTS-c",
    tipo: "En investigación (no aprobado)",
    clase: "Péptido codificado en el ADN mitocondrial",
    familia: "longevidad",
    metas: ["longevidad", "energia", "peso"],
    queEs: "Un péptido producido por las mitocondrias que en ratones mejora el uso de la glucosa y la capacidad física.",
    paraQueSeEstudia: "Metabolismo, resistencia a la insulina y envejecimiento.",
    evidencia: {
      nivel: "C",
      resumen: "Los resultados son en ratones y en laboratorio. No hay ensayos clínicos en humanos que demuestren beneficios ni seguridad.",
      fuentes: ["Lee et al., Cell Metabolism 2015"],
    },
    regulacion: { fda: "No aprobado", mexico: "Sin registro sanitario" },
    contraindicaciones: ["Cáncer actual o reciente", "Embarazo y lactancia"],
    efectosAdversos: ["Desconocidos en humanos por falta de estudios"],
    evaluar: (c) => evaluarNoAprobado(c),
    filtros: FILTROS_NO_APROBADO,
    valoresClave: [],
    ...SIN_PROTOCOLO,
  },
  {
    id: "retatrutida",
    nombre: "Retatrutida",
    tipo: "En investigación (no aprobado)",
    clase: "Triagonista GIP/GLP-1/glucagón",
    familia: "metabolismo",
    metas: ["peso", "azucar"],
    queEs: "Actúa sobre tres hormonas a la vez (GLP-1, GIP y glucagón): reduce el apetito, mejora el azúcar y aumenta el gasto de energía. Se aplica una vez por semana.",
    paraQueSeEstudia: "Obesidad, diabetes tipo 2 e hígado graso.",
    evidencia: {
      nivel: "B",
      resumen:
        "En un ensayo controlado de fase 2 redujo en promedio 24% del peso corporal en 48 semanas con la dosis más alta. Los ensayos de fase 3, que confirman eficacia y seguridad a gran escala, siguen en curso.",
      fuentes: ["Jastreboff et al., NEJM 2023 (fase 2)", "Programa de ensayos de fase 3 TRIUMPH (Eli Lilly)"],
    },
    regulacion: {
      fda: "No aprobada: en ensayos de fase 3",
      mexico: "Sin registro sanitario. Lo que se vende en línea no es el medicamento de los estudios.",
    },
    contraindicaciones: ["Cáncer medular de tiroides o MEN2 (personal o familiar)", "Embarazo y lactancia", "Antecedente de pancreatitis (con cautela)"],
    efectosAdversos: ["Náusea, vómito, diarrea o estreñimiento (dependen de la dosis)", "Aumento de la frecuencia cardiaca", "Pérdida de masa muscular si no se acompaña de proteína y fuerza"],
    evaluar: (c) => {
      const r = evaluarGlp1(c, "la retatrutida");
      if (r.veredicto === "no_recomendado") return r;
      // Aun con el perfil indicado, no está aprobada: como máximo "con precaución", y siempre con el aviso.
      const aviso = "Además, aún no está aprobada y lo que se vende hoy no es el medicamento de los ensayos. Para tu perfil existen opciones aprobadas (semaglutida o tirzepatida): platícalas con tu médico.";
      return {
        veredicto: "precaucion",
        motivo:
          r.veredicto === "recomendado"
            ? "Tu perfil es el de las personas en las que se estudia, pero aún no está aprobada y lo que se vende hoy no es el medicamento de los ensayos. Para tu perfil existen opciones aprobadas (semaglutida o tirzepatida): platícalas con tu médico."
            : `${r.motivo} ${aviso}`,
        datos: r.datos,
      };
    },
    filtros: FILTROS_GLP1,
    valoresClave: ["imc", "hba1c", "glucosa", "trigliceridos", "ldl", "alt", "tfge"],
    antesDeEmpezar: GLP1_ANTES,
    seguimiento: GLP1_SEGUIMIENTO,
  },
  {
    id: "glow",
    nombre: "Mezcla GLOW (GHK-Cu + BPC-157 + TB-500)",
    tipo: "En investigación (no aprobado)",
    clase: "Mezcla: GHK-Cu + BPC-157 + TB-500",
    familia: "mezcla",
    metas: ["piel"],
    queEs: "Un frasco que combina tres péptidos (GHK-Cu, BPC-157 y TB-500) y se vende inyectable para piel, recuperación y \"brillo\".",
    paraQueSeEstudia: "Se promueve para piel, cicatrización y recuperación. La mezcla como tal nunca se ha estudiado.",
    evidencia: {
      nivel: "C",
      resumen:
        "No existe ningún estudio de la mezcla. Cada componente por separado tiene evidencia solo en animales o, en el caso del GHK-Cu, en cremas; ninguno tiene estudios de seguridad inyectado en personas.",
      fuentes: ["Pickart et al., revisión, Int J Mol Sci 2018 (GHK-Cu)", "Seiwerth et al., revisión, Curr Pharm Des 2018 (BPC-157)"],
    },
    regulacion: {
      fda: "No aprobada. BPC-157 y TB-500 están entre las sustancias que la FDA señaló con posibles riesgos de seguridad.",
      mexico: "Sin registro sanitario",
      deporte: "Prohibida por la Agencia Mundial Antidopaje (WADA) por contener BPC-157 y TB-500",
    },
    contraindicaciones: ["Cáncer actual o reciente", "Enfermedad de Wilson u otros trastornos del cobre", "Embarazo y lactancia"],
    efectosAdversos: ["Desconocidos en humanos por falta de estudios", "Riesgo de contaminación o dosis incorrecta en productos no regulados"],
    evaluar: (c) =>
      evaluarNoAprobado(c, () => ({
        veredicto: "no_recomendado",
        motivo:
          "Mezcla tres sustancias sin estudios en personas, y nadie ha estudiado la combinación. Para la piel, el GHK-Cu en crema es la opción de bajo riesgo.",
        datos: [],
      })),
    filtros: [F_WILSON, ...FILTROS_NO_APROBADO],
    valoresClave: [],
    ...SIN_PROTOCOLO,
  },
  {
    id: "cagrilintida",
    nombre: "Cagrilintida",
    tipo: "En investigación (no aprobado)",
    clase: "Análogo de amilina de acción prolongada",
    familia: "metabolismo",
    alias: ["CagriSema (con semaglutida)"],
    metas: ["peso", "azucar"],
    queEs: "Un análogo de la amilina, una hormona que el páncreas libera junto con la insulina y que frena el vaciado del estómago y aumenta la saciedad. Se estudia sola y combinada con semaglutida (CagriSema).",
    paraQueSeEstudia: "Obesidad y control del azúcar, en ensayos de fase 3.",
    evidencia: {
      nivel: "B",
      resumen:
        "En ensayos de fase 2, combinada con semaglutida logró pérdidas de peso mayores que la semaglutida sola. Los ensayos de fase 3 (REDEFINE) siguen en curso; no hay resultados de seguridad a largo plazo.",
      fuentes: ["Frias et al., Lancet 2023 (fase 2, CagriSema)", "Programa de ensayos REDEFINE (Novo Nordisk)"],
    },
    regulacion: { fda: "No aprobada: en ensayos de fase 3", mexico: "Sin registro sanitario. Lo que se vende en línea no es el medicamento de los estudios." },
    contraindicaciones: ["Embarazo y lactancia", "Trastorno de la conducta alimentaria", "Gastroparesia (vaciado lento del estómago)"],
    efectosAdversos: ["Náusea, vómito y estreñimiento", "Baja de azúcar si se combina con insulina o sulfonilureas", "Reacciones en el sitio de aplicación"],
    evaluar: (c) => {
      const r = evaluarGlp1(c, "la cagrilintida");
      if (r.veredicto === "no_recomendado") return r;
      return {
        veredicto: "precaucion",
        motivo:
          r.veredicto === "recomendado"
            ? "Tu perfil es el de las personas en las que se estudia, pero aún no está aprobada y lo que se vende hoy no es el medicamento de los ensayos. Para tu perfil existen opciones aprobadas (semaglutida o tirzepatida): platícalas con tu médico."
            : `${r.motivo} Además, no está aprobada y lo que se vende hoy no es el medicamento de los ensayos.`,
        datos: r.datos,
      };
    },
    filtros: [F_EMBARAZO, F_TCA, F_PANCREATITIS, F_ANTIDIABETICOS],
    valoresClave: ["imc", "hba1c", "glucosa", "trigliceridos"],
    antesDeEmpezar: GLP1_ANTES,
    seguimiento: GLP1_SEGUIMIENTO,
  },
  {
    id: "sermorelina",
    nombre: "Sermorelina",
    tipo: "En investigación (no aprobado)",
    clase: "Fragmento activo (1-29) de la GHRH, hormona liberadora de hormona de crecimiento",
    familia: "crecimiento",
    alias: ["Geref", "GRF 1-29"],
    metas: ["musculo", "longevidad", "sueno"],
    queEs: "Un fragmento de la hormona que le ordena a la hipófisis liberar hormona de crecimiento. Se usó como prueba diagnóstica y en niños con deficiencia; hoy se vende en farmacias magistrales para \"antienvejecimiento\".",
    paraQueSeEstudia: "Aumentar la hormona de crecimiento propia; se promueve para masa muscular, sueño y energía.",
    evidencia: {
      nivel: "C",
      resumen:
        "Sí eleva la hormona de crecimiento en estudios pequeños, pero no hay ensayos que demuestren que eso se traduzca en más músculo, mejor sueño o más años de vida en adultos sanos, ni datos de seguridad a largo plazo.",
      fuentes: ["Vittone et al., Metabolism 1997 (adultos mayores, 16 semanas)", "Walker, Clin Interv Aging 2006 (revisión)"],
    },
    regulacion: {
      fda: "El producto original (Geref) fue aprobado con fines diagnósticos y se retiró del mercado en 2008; hoy solo existe en farmacias magistrales, sin aprobación para antienvejecimiento",
      mexico: "Sin registro sanitario",
      deporte: "Prohibida por la Agencia Mundial Antidopaje (WADA)",
    },
    contraindicaciones: ["Cáncer actual o reciente", "Diabetes o prediabetes (puede subir el azúcar)", "Embarazo y lactancia"],
    efectosAdversos: ["Enrojecimiento y dolor en el sitio de aplicación", "Dolor de cabeza y bochornos", "Retención de líquidos y aumento del azúcar"],
    evaluar: (c) =>
      evaluarNoAprobado(c, (c) =>
        glucosaAlta(c)
          ? {
              veredicto: "no_recomendado",
              motivo: "Al subir la hormona de crecimiento puede elevar tu azúcar, que ya está por arriba de lo normal.",
              datos: ["glucosa", "hba1c"].filter((k) => c.v(k) !== undefined).map(c.dato),
            }
          : null,
      ),
    filtros: [F_CANCER, F_EMBARAZO, filtroAzucar("alerta")],
    valoresClave: ["glucosa", "hba1c", "insulina"],
    antesDeEmpezar: ["Glucosa en ayunas y HbA1c", "IGF-1 (factor de crecimiento)"],
    seguimiento: [
      { cuando: "A los 3 meses", que: "Glucosa, HbA1c e IGF-1: si suben, se suspende" },
      { cuando: "Todo el tiempo", que: "Hinchazón, dolor articular o adormecimiento de manos" },
    ],
  },
  {
    id: "melanotan-2",
    nombre: "Melanotan-2",
    tipo: "En investigación (no aprobado)",
    clase: "Análogo sintético de la hormona alfa-MSH (agonista no selectivo de melanocortinas)",
    familia: "sexual",
    alias: ["MT-2", "Barbie peptide"],
    metas: ["piel"],
    queEs: "Un péptido que oscurece la piel al estimular la producción de melanina y que también afecta el apetito y el deseo sexual. Se vende de forma ilegal para \"broncearse sin sol\".",
    paraQueSeEstudia: "Se estudió para proteger la piel del sol y para la disfunción eréctil; el desarrollo se abandonó por sus efectos adversos.",
    evidencia: {
      nivel: "C",
      resumen:
        "Los estudios en humanos son pequeños y antiguos. Lo que sí está documentado son los daños: cambios en lunares y casos de melanoma, erecciones prolongadas, náusea intensa y daño renal y muscular con productos de venta ilegal.",
      fuentes: ["Dorr et al., Arch Dermatol 2004", "Habbema et al., Melanoma Res 2017 (melanoma tras Melanotan)"],
    },
    regulacion: {
      fda: "No aprobado. La FDA y las agencias europeas han emitido alertas por su venta ilegal",
      mexico: "Sin registro sanitario; COFEPRIS no lo autoriza",
    },
    contraindicaciones: ["Lunares atípicos o antecedente de melanoma o de cáncer de piel", "Cáncer actual o reciente", "Embarazo y lactancia", "Enfermedad del corazón o presión alta"],
    efectosAdversos: ["Aparición o cambio de lunares y riesgo de melanoma", "Náusea, vómito y pérdida de apetito", "Erecciones prolongadas y dolorosas", "Daño renal y muscular (rabdomiólisis) reportados"],
    evaluar: (c) =>
      evaluarNoAprobado(c, () => ({
        veredicto: "no_recomendado",
        motivo:
          "No lo recomendamos para nadie: se vende de forma ilegal, no tiene control de calidad y hay casos documentados de melanoma y de daño renal. Para la piel, el bloqueador solar y el GHK-Cu en crema son las opciones seguras.",
        datos: [],
      })),
    filtros: [F_CANCER, F_EMBARAZO, F_CORAZON, F_PRESION],
    valoresClave: [],
    ...SIN_PROTOCOLO,
  },
  {
    id: "semax",
    nombre: "Semax",
    tipo: "En investigación (no aprobado)",
    clase: "Heptapéptido derivado de un fragmento de la ACTH (4-10), sin efecto hormonal",
    familia: "neuro",
    metas: ["estres", "energia"],
    queEs: "Un péptido en gotas nasales desarrollado en Rusia, donde se usa para el infarto cerebral y para \"mejorar la memoria\". Se le atribuyen efectos sobre factores de crecimiento del cerebro (BDNF).",
    paraQueSeEstudia: "Memoria, concentración, estrés y recuperación tras un infarto cerebral.",
    evidencia: {
      nivel: "C",
      resumen:
        "Casi toda la evidencia viene de Rusia, con estudios pequeños y sin réplica independiente. Fuera de ahí no hay ensayos clínicos que demuestren beneficio ni seguridad; los productos que se venden en línea no tienen control de calidad.",
      fuentes: ["Gusev et al., Zh Nevrol Psikhiatr 2018 (Rusia)", "Levitskaya et al., Neurochem J 2008 (animales)"],
    },
    regulacion: { fda: "No aprobado", mexico: "Sin registro sanitario" },
    contraindicaciones: ["Embarazo y lactancia", "Trastornos de ansiedad o psicosis no controlados (por precaución)", "Cáncer actual o reciente"],
    efectosAdversos: ["Irritación nasal", "Desconocidos a largo plazo por falta de estudios"],
    evaluar: (c) => evaluarNoAprobado(c),
    filtros: FILTROS_NO_APROBADO,
    valoresClave: [],
    ...SIN_PROTOCOLO,
  },
  {
    id: "wolverine",
    nombre: "Mezcla Wolverine (BPC-157 + TB-500)",
    tipo: "En investigación (no aprobado)",
    clase: "Mezcla: BPC-157 + TB-500 en un mismo frasco",
    familia: "mezcla",
    metas: ["musculo"],
    queEs: "Un frasco que combina BPC-157 y TB-500 y se vende inyectable para \"recuperación\" de lesiones.",
    paraQueSeEstudia: "Se promueve para lesiones de tendones, músculos y articulaciones. La mezcla como tal nunca se ha estudiado.",
    evidencia: {
      nivel: "C",
      resumen:
        "Ninguno de los dos componentes tiene ensayos clínicos robustos en humanos, y nadie ha estudiado si juntos interactúan, se potencian o se estorban. Un frasco combinado añade una incógnita, no una respuesta.",
      fuentes: ["Seiwerth et al., revisión, Curr Pharm Des 2018 (BPC-157)", "Goldstein et al., Ann N Y Acad Sci 2012 (timosina beta-4)"],
    },
    regulacion: {
      fda: "No aprobada. BPC-157 y TB-500 están entre las sustancias que la FDA señaló con posibles riesgos de seguridad",
      mexico: "Sin registro sanitario",
      deporte: "Prohibida por la Agencia Mundial Antidopaje (WADA)",
    },
    contraindicaciones: ["Cáncer actual o reciente", "Embarazo y lactancia"],
    efectosAdversos: ["Desconocidos en humanos por falta de estudios", "Riesgo de contaminación o dosis incorrecta en productos no regulados"],
    evaluar: (c) =>
      evaluarNoAprobado(c, () => ({
        veredicto: "no_recomendado",
        motivo: "Mezcla dos sustancias sin estudios en personas, y nadie ha estudiado la combinación. Para una lesión, la fisioterapia y la carga progresiva sí tienen evidencia.",
        datos: [],
      })),
    filtros: FILTROS_NO_APROBADO,
    valoresClave: [],
    ...SIN_PROTOCOLO,
  },
  {
    id: "nad",
    nombre: "NAD+",
    tipo: "En investigación (no aprobado)",
    clase: "Coenzima (nicotinamida adenina dinucleótido): no es un péptido",
    familia: "no_peptido",
    alias: ["NAD", "NAD+ inyectable"],
    noEsPeptido: true,
    metas: ["longevidad", "energia"],
    queEs: "Una coenzima que todas las células usan para producir energía. Sus niveles bajan con la edad, y de ahí la idea de reponerlo con inyecciones o sueros.",
    paraQueSeEstudia: "Energía, envejecimiento y función de las mitocondrias.",
    evidencia: {
      nivel: "C",
      resumen:
        "Los ensayos en personas son con sus precursores por vía oral (nicotinamida ribósido y NMN): elevan el NAD+ en sangre, pero no han demostrado beneficios clínicos claros. Del NAD+ inyectado o en suero hay muy pocos estudios.",
      fuentes: ["Martens et al., Nat Commun 2018 (nicotinamida ribósido)", "Yoshino et al., Science 2021 (NMN)"],
    },
    regulacion: { fda: "No aprobado como medicamento para ninguna condición", mexico: "Sin registro sanitario como medicamento" },
    contraindicaciones: ["Cáncer actual o reciente (por precaución)", "Embarazo y lactancia"],
    efectosAdversos: ["En suero: náusea, bochorno, opresión en el pecho o cólicos si se pasa rápido", "Molestia en el sitio de aplicación"],
    evaluar: (c) =>
      evaluarNoAprobado(c, () => ({
        veredicto: "precaucion",
        motivo:
          "No es un péptido y la evidencia de inyectarlo es débil: los estudios en personas son con sus precursores por vía oral, que tampoco han demostrado beneficios claros. Si lo consideras, platícalo con tu médico.",
        datos: [],
      })),
    filtros: FILTROS_NO_APROBADO,
    valoresClave: [],
    ...SIN_PROTOCOLO,
  },
];
