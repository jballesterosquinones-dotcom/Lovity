import type { Sexo } from "@/lib/tipos";

/**
 * What to do when a biomarker is out of range, and how urgently to see a doctor.
 * Complements the recommendation engine: the engine covers lifestyle actions tied to rules; this covers
 * every biomarker so no out-of-range value is left without guidance.
 * Pending review by a health professional.
 */
export type Urgencia = "rutina" | "pronto" | "urgente";

export type Guia = {
  urgencia: Urgencia;
  /** Why it matters at this value, in plain language. */
  texto: string;
  acciones?: string[];
};

type Direccion = "alto" | "bajo";
type ReglaGuia = (valor: number, sexo: Sexo) => Guia;

export const URGENCIAS: Record<Urgencia, { titulo: string; detalle: string }> = {
  rutina: { titulo: "Coméntalo en tu próxima consulta", detalle: "No es urgente, pero vale la pena que tu médico lo sepa." },
  pronto: { titulo: "Consulta a tu médico en las próximas semanas", detalle: "Conviene revisarlo sin dejarlo pasar mucho tiempo." },
  urgente: { titulo: "Busca atención médica en los próximos días", detalle: "Este valor necesita valoración pronta. Si además tienes síntomas, acude a urgencias." },
};

export const GUIAS: Record<string, Partial<Record<Direccion, ReglaGuia>>> = {
  glucosa: {
    alto: (v) =>
      v >= 250
        ? { urgencia: "urgente", texto: "Un azúcar así de alto requiere valoración pronta, sobre todo si tienes sed excesiva, orinas mucho o bajas de peso sin querer." }
        : v >= 126
          ? { urgencia: "pronto", texto: "Un valor de 126 o más en ayunas puede indicar diabetes. Se confirma repitiendo el estudio o con HbA1c." }
          : { urgencia: "rutina", texto: "Estás en rango de prediabetes: es reversible con cambios de hábitos." },
    bajo: () => ({ urgencia: "pronto", texto: "Una glucosa baja en ayunas no es común; coméntalo, sobre todo si tienes mareos, sudoración o temblor." }),
  },
  hba1c: {
    alto: (v) =>
      v >= 6.5
        ? { urgencia: "pronto", texto: "Una HbA1c de 6.5% o más indica diabetes si se confirma. Tu médico definirá el tratamiento." }
        : { urgencia: "rutina", texto: "Rango de prediabetes: con cambios de alimentación, ejercicio y peso se puede revertir." },
  },
  insulina: {
    alto: () => ({ urgencia: "rutina", texto: "Puede indicar resistencia a la insulina; tu médico puede calcular el índice HOMA con tu glucosa." }),
  },
  colesterol_total: { alto: () => ({ urgencia: "rutina", texto: "Se interpreta junto con el LDL, HDL y ApoB para calcular tu riesgo cardiovascular." }) },
  ldl: {
    alto: (v) =>
      v >= 190
        ? { urgencia: "pronto", texto: "Un LDL de 190 o más puede ser de origen genético (hipercolesterolemia familiar) y casi siempre requiere medicamento." }
        : { urgencia: "rutina", texto: "Tu médico puede calcular tu riesgo cardiovascular a 10 años para decidir si, además de hábitos, necesitas medicamento." },
  },
  apob: { alto: () => ({ urgencia: "rutina", texto: "Tu médico lo usará para estimar tu riesgo cardiovascular junto con tu LDL." }) },
  trigliceridos: {
    alto: (v) =>
      v >= 1000
        ? { urgencia: "urgente", texto: "Triglicéridos de 1000 o más aumentan mucho el riesgo de pancreatitis; requieren valoración pronta." }
        : v >= 500
          ? { urgencia: "pronto", texto: "Por arriba de 500 aumenta el riesgo de pancreatitis; suele requerir medicamento además de cambios de alimentación." }
          : { urgencia: "rutina", texto: "Bajan rápido al reducir azúcares, harinas refinadas y alcohol." },
  },
  hdl: {
    bajo: () => ({
      urgencia: "rutina",
      texto: "Un HDL bajo se asocia con más riesgo cardiovascular y suele mejorar con cambios de hábitos.",
      acciones: [
        "Haz ejercicio aeróbico regular: puede subir el HDL varios puntos.",
        "Si fumas, dejarlo es de lo que más lo sube.",
        "Cambia harinas refinadas y azúcares por grasas saludables (aceite de oliva, aguacate, nueces).",
        "Si tienes sobrepeso, bajar de peso también lo mejora.",
      ],
    }),
  },
  pcr: {
    alto: (v) =>
      v > 10
        ? {
            urgencia: "pronto",
            texto: "Un valor mayor a 10 casi siempre se debe a una infección, lesión o inflamación reciente, no al riesgo cardiovascular.",
            acciones: ["Repite el estudio en 2 a 3 semanas, cuando estés sin gripe, infección ni lesiones.", "Si sigue alto, tu médico buscará la causa."],
          }
        : {
            urgencia: "rutina",
            texto: "Indica inflamación crónica de bajo grado, que se asocia con riesgo cardiovascular. Se puede bajar con hábitos.",
            acciones: [
              "Actividad física regular.",
              "Bajar de peso si tienes sobrepeso: la grasa abdominal produce inflamación.",
              "Alimentación tipo mediterránea: verduras, leguminosas, pescado, aceite de oliva.",
              "Dormir 7 a 8 horas y no fumar.",
              "Repite el estudio en 2 semanas si estabas enfermo cuando te lo tomaron.",
            ],
          },
  },
  alt: {
    alto: (v, s) => {
      const lim = s === "F" ? 25 : 33;
      return {
        urgencia: v > lim * 3 ? "pronto" : "rutina",
        texto: "La causa más común es el hígado graso, que se revierte con cambios de hábitos. También puede deberse a alcohol, medicamentos o suplementos.",
        acciones: [
          "Si tienes sobrepeso, bajar entre 7 y 10% de tu peso mejora mucho el hígado graso.",
          "Reduce el alcohol y las bebidas azucaradas.",
          "Revisa con tu médico medicamentos y suplementos que tomas (incluidos productos herbales).",
          "Repite el estudio en 1 a 3 meses.",
        ],
      };
    },
  },
  ast: {
    alto: (v) => ({
      urgencia: v > 120 ? "pronto" : "rutina",
      texto: "Puede subir por el hígado o por los músculos: el ejercicio intenso en los días previos al estudio la eleva.",
      acciones: ["Evita ejercicio intenso 48 horas antes de tu próximo estudio.", "Se interpreta junto con la ALT; aplica lo mismo que para el hígado graso."],
    }),
  },
  ggt: {
    alto: () => ({
      urgencia: "rutina",
      texto: "Es muy sensible al alcohol y al hígado graso.",
      acciones: ["Reduce el alcohol: es lo que más la eleva.", "Si tienes sobrepeso, bajar de peso la mejora.", "Repite el estudio en 2 a 3 meses."],
    }),
  },
  fosfatasa_alcalina: {
    alto: (v) => ({
      urgencia: v > 260 ? "pronto" : "rutina",
      texto: "Puede venir del hígado y las vías biliares o de los huesos (por ejemplo, falta de vitamina D). Tu médico puede distinguir el origen.",
    }),
    bajo: () => ({ urgencia: "rutina", texto: "Es poco común; puede relacionarse con falta de zinc o magnesio. Coméntalo en tu próxima consulta." }),
  },
  albumina: {
    bajo: (v) => ({
      urgencia: v < 3 ? "pronto" : "rutina",
      texto: "Puede reflejar poca proteína en tu alimentación, inflamación o un problema de hígado o riñón.",
      acciones: ["Incluye proteína en cada comida (huevo, pollo, pescado, lácteos, leguminosas)."],
    }),
    alto: () => ({
      urgencia: "rutina",
      texto: "Casi siempre se debe a deshidratación al momento del estudio.",
      acciones: ["Toma suficiente agua el día anterior a tu próximo estudio."],
    }),
  },
  bilirrubina_total: {
    alto: (v) =>
      v >= 3
        ? { urgencia: "pronto", texto: "Una bilirrubina así de alta necesita valoración, sobre todo si notas la piel u ojos amarillos u orina oscura." }
        : {
            urgencia: "rutina",
            texto: "Un aumento leve y aislado suele ser el síndrome de Gilbert, que es benigno. Si el resto de tus pruebas de hígado están bien, normalmente no requiere tratamiento.",
          },
  },
  creatinina: {
    alto: (v) => ({
      urgencia: v >= 2 ? "pronto" : "rutina",
      texto: "Se interpreta con tu filtración glomerular (TFGe). Puede subir por deshidratación, mucha proteína, suplementos de creatina o si los riñones filtran menos.",
      acciones: ["Toma suficiente agua.", "Evita antiinflamatorios como ibuprofeno o naproxeno sin indicación.", "Si tomas creatina, avísale a tu médico: la eleva sin dañar el riñón."],
    }),
    bajo: () => ({
      urgencia: "rutina",
      texto: "Suele reflejar poca masa muscular.",
      acciones: ["Haz ejercicio de fuerza 2 días por semana.", "Come proteína suficiente en cada comida."],
    }),
  },
  tfge: {
    bajo: (v) =>
      v < 30
        ? { urgencia: "urgente", texto: "Una filtración menor a 30 indica que los riñones trabajan muy por debajo de lo normal; necesita valoración pronta." }
        : v < 60
          ? { urgencia: "pronto", texto: "Si se confirma en otro estudio en 3 meses, indica enfermedad renal crónica. Tu médico puede pedir un examen de orina (albúmina)." }
          : { urgencia: "rutina", texto: "Una baja ligera es común con la edad; si no hay otros hallazgos, basta con vigilarla." },
  },
  bun: {
    alto: () => ({ urgencia: "rutina", texto: "Suele subir por deshidratación o mucha proteína; se interpreta junto con la creatinina.", acciones: ["Toma suficiente agua."] }),
    bajo: () => ({ urgencia: "rutina", texto: "Puede reflejar poca proteína en la alimentación. Normalmente no es preocupante." }),
  },
  acido_urico: {
    alto: (v) => ({ urgencia: v > 9 ? "pronto" : "rutina", texto: "Si además tienes dolor o hinchazón en una articulación, puede ser gota." }),
  },
  hierro: {
    alto: () => ({ urgencia: "rutina", texto: "Se interpreta con la ferritina y la saturación de transferrina." }),
    bajo: () => ({ urgencia: "rutina", texto: "Se interpreta con la ferritina; un valor aislado bajo puede deberse a la hora del estudio." }),
  },
  ferritina: {
    alto: (v) =>
      v > 1000
        ? { urgencia: "pronto", texto: "Una ferritina mayor a 1000 requiere buscar la causa: sobrecarga de hierro, inflamación o problema de hígado." }
        : { urgencia: "rutina", texto: "Puede subir por inflamación, hígado graso o exceso de hierro." },
    bajo: (v) => ({
      urgencia: v < 15 ? "pronto" : "rutina",
      texto: "Tus reservas de hierro están bajas. Tu médico debe buscar la causa, sobre todo si hay sangrados.",
    }),
  },
  saturacion_transferrina: {
    alto: () => ({ urgencia: "pronto", texto: "Más de 45% es el umbral para descartar hemocromatosis (acumulación de hierro de origen genético)." }),
    bajo: () => ({ urgencia: "rutina", texto: "Sugiere falta de hierro; se confirma con la ferritina." }),
  },
  vitamina_d: {
    bajo: (v) => ({ urgencia: v < 12 ? "pronto" : "rutina", texto: "Tu médico te indicará la dosis de suplemento y cuándo volver a medirla (usualmente en 3 meses)." }),
    alto: () => ({ urgencia: "rutina", texto: "Suele deberse a dosis altas de suplemento; suspende o ajusta con tu médico." }),
  },
  vitamina_b12: {
    bajo: (v) => ({ urgencia: v < 200 ? "pronto" : "rutina", texto: "Si tienes hormigueo, entumecimiento o cansancio, coméntalo pronto." }),
  },
  magnesio: {
    bajo: (v) => ({ urgencia: v < 1.2 ? "urgente" : "rutina", texto: "Un magnesio muy bajo puede causar arritmias; valores leves se corrigen con alimentación o suplemento." }),
    alto: () => ({ urgencia: "pronto", texto: "Suele deberse a suplementos o laxantes con magnesio, o a riñones que filtran menos." }),
  },
  calcio: {
    alto: (v) =>
      v >= 12
        ? { urgencia: "urgente", texto: "Un calcio de 12 o más necesita valoración pronta." }
        : {
            urgencia: "pronto",
            texto: "Un calcio alto suele deberse a la glándula paratiroides o a exceso de vitamina D o calcio en suplementos.",
            acciones: ["No tomes suplementos de calcio ni vitamina D hasta consultarlo."],
          },
    bajo: () => ({ urgencia: "pronto", texto: "Se interpreta junto con la albúmina y la vitamina D; tu médico puede pedir calcio iónico o paratohormona." }),
  },
  hemoglobina: {
    bajo: (v) =>
      v < 8
        ? { urgencia: "urgente", texto: "Una anemia así requiere valoración pronta, sobre todo si tienes falta de aire, mareo o palpitaciones." }
        : { urgencia: "pronto", texto: "Hay anemia. Tu médico buscará la causa: falta de hierro, B12, sangrados u otras." },
    alto: () => ({
      urgencia: "rutina",
      texto: "Puede deberse a deshidratación, tabaco, apnea del sueño, altitud o testosterona.",
      acciones: ["Toma suficiente agua antes del estudio.", "Si roncas fuerte o te despiertas cansado, coméntalo: puede ser apnea del sueño."],
    }),
  },
  leucocitos: {
    alto: (v) => ({
      urgencia: v > 15 ? "pronto" : "rutina",
      texto: "Suelen subir con infecciones, tabaco, estrés o algunos medicamentos.",
      acciones: ["Si estabas enfermo cuando te tomaron la muestra, repite el estudio en unas semanas."],
    }),
    bajo: (v) => ({ urgencia: v < 3 ? "pronto" : "rutina", texto: "Puede ser normal en algunas personas o deberse a una infección viral reciente; tu médico decidirá si repetirlo." }),
  },
  linfocitos_pct: {
    bajo: () => ({ urgencia: "rutina", texto: "El porcentaje cambia con infecciones o estrés recientes; se interpreta junto con el conteo total." }),
    alto: () => ({ urgencia: "rutina", texto: "Suele subir con infecciones virales recientes; se interpreta junto con el conteo total." }),
  },
  vcm: {
    bajo: () => ({ urgencia: "rutina", texto: "Glóbulos rojos pequeños sugieren falta de hierro; revisa tu ferritina." }),
    alto: () => ({
      urgencia: "rutina",
      texto: "Glóbulos rojos grandes pueden deberse a falta de B12 o folato, al alcohol o a tiroides lenta.",
      acciones: ["Revisa tu vitamina B12.", "Reduce el alcohol."],
    }),
  },
  rdw: {
    alto: () => ({ urgencia: "rutina", texto: "Suele indicar deficiencias de hierro, B12 o folato; revisa esos valores." }),
    bajo: () => ({ urgencia: "rutina", texto: "Un RDW bajo no suele tener importancia." }),
  },
  plaquetas: {
    bajo: (v) =>
      v < 50
        ? { urgencia: "urgente", texto: "Plaquetas muy bajas aumentan el riesgo de sangrado; necesita valoración pronta." }
        : { urgencia: "pronto", texto: "Tu médico decidirá si repetir el estudio o buscar la causa." },
    alto: () => ({ urgencia: "rutina", texto: "Suelen subir con inflamación o falta de hierro; revisa tu ferritina." }),
  },
  tsh: {
    alto: (v) =>
      v >= 10
        ? { urgencia: "pronto", texto: "Con una TSH de 10 o más suele recomendarse tratamiento para la tiroides." }
        : {
            urgencia: "rutina",
            texto: "Puede indicar una tiroides un poco lenta. Se repite en 6 a 8 semanas junto con la T4 libre antes de decidir.",
          },
    bajo: (v) => ({
      urgencia: v < 0.1 ? "pronto" : "rutina",
      texto: "Puede indicar una tiroides acelerada, o dosis alta si tomas levotiroxina. Se confirma con T4 libre.",
    }),
  },
  testosterona: {
    bajo: (_v, s) =>
      s === "F"
        ? { urgencia: "rutina", texto: "En mujeres su interpretación depende de la edad y la etapa hormonal." }
        : {
            urgencia: "rutina",
            texto: "Se confirma con un segundo estudio en ayunas por la mañana (entre 8 y 10 am), porque varía durante el día.",
            acciones: ["Duerme 7 a 8 horas.", "Haz ejercicio de fuerza.", "Si tienes sobrepeso, bajar de peso la eleva.", "Reduce el alcohol."],
          },
    alto: (_v, s) =>
      s === "F"
        ? { urgencia: "pronto", texto: "En mujeres, una testosterona alta puede indicar síndrome de ovario poliquístico u otra causa hormonal." }
        : { urgencia: "rutina", texto: "Si usas testosterona o esteroides, coméntalo con tu médico." },
  },
};
