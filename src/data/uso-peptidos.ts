/**
 * Cómo se usa cada péptido según lo que se conoce: esquema de dosis de la etiqueta oficial (medicamentos aprobados)
 * o el rango usado en los estudios (suplementos). En los no aprobados no se publica ninguna dosis: no existe una
 * establecida en humanos. Es información para platicar con el médico, que es quien define la dosis.
 * Pendiente de revisión por un profesional de la salud.
 */
/** Esquema de la etiqueta en forma de datos, para calcular en qué etapa va la persona y cuándo le toca la siguiente. */
export type EsquemaEtiqueta = {
  /** Cada cuántos días se aplica. */
  cadaDias: number;
  /** Etapas: desde qué semana de tratamiento aplica cada dosis (la última es la de mantenimiento). */
  etapas: { desdeSemana: number; cantidad: string }[];
  /** Qué hacer con una dosis olvidada, según la etiqueta. */
  olvido?: { dias: number; texto: string };
};

export type ComoSeUsa = {
  /** Etapas del esquema de dosis; vacío si no hay dosis establecida. */
  dosis: { etapa: string; detalle: string }[];
  esquema?: EsquemaEtiqueta;
  nota?: string;
  aplicacion: string[];
  /** Hábitos que ayudan a tolerarlo mejor. */
  llevarloMejor?: string[];
  advertencia?: string;
  fuente: string;
};

const GLP1_LLEVARLO_MEJOR = [
  "Come porciones pequeñas y deja de comer en cuanto te sientas lleno",
  "Evita comidas muy grasosas, fritas o muy condimentadas: son las que más náusea provocan",
  "Evita refrescos y azúcar refinada",
  "Toma agua durante todo el día, sobre todo si tienes vómito o diarrea: la deshidratación puede dañar los riñones",
  "Si la náusea, el vómito o la diarrea no te dejan comer ni tomar líquidos, avisa a tu médico en lugar de automedicarte",
];

const GLP1_ADVERTENCIA =
  "Usa la presentación oficial de farmacia. Los frascos de farmacias magistrales o de vendedores en línea no tienen el mismo control de calidad, y la FDA ha reportado sobredosis por confundir miligramos con unidades de la jeringa.";

const ZONAS = "Zonas: abdomen, muslo o parte de atrás del brazo. Cambia de sitio en cada aplicación";

const SIN_DOSIS =
  "No hay una dosis establecida en humanos. Las dosis que circulan en internet o con vendedores vienen de estudios en animales o de experiencias personales, no de ensayos clínicos.";

export const USO_PEPTIDOS: Record<string, ComoSeUsa> = {
  semaglutida: {
    dosis: [
      { etapa: "Semanas 1 a 4", detalle: "0.25 mg por semana" },
      { etapa: "Semanas 5 a 8", detalle: "0.5 mg por semana" },
      { etapa: "Semanas 9 a 12", detalle: "1 mg por semana" },
      { etapa: "Semanas 13 a 16", detalle: "1.7 mg por semana" },
      { etapa: "Mantenimiento", detalle: "2.4 mg por semana" },
    ],
    esquema: {
      cadaDias: 7,
      etapas: [
        { desdeSemana: 1, cantidad: "0.25 mg" },
        { desdeSemana: 5, cantidad: "0.5 mg" },
        { desdeSemana: 9, cantidad: "1 mg" },
        { desdeSemana: 13, cantidad: "1.7 mg" },
        { desdeSemana: 17, cantidad: "2.4 mg" },
      ],
      olvido: { dias: 5, texto: "Si pasaron 5 días o menos, aplícala en cuanto puedas; si pasaron más, sáltala y sigue en tu día normal." },
    },
    nota: "Esquema para obesidad (Wegovy). Para diabetes (Ozempic) se sube de 0.25 a 0.5 mg y, si hace falta, hasta 1 o 2 mg. Las dosis bajas del inicio no son para bajar de peso: sirven para que el estómago se acostumbre.",
    aplicacion: [
      "Una inyección bajo la piel, el mismo día cada semana, con o sin comida",
      ZONAS,
      "Si olvidas una dosis: aplícala dentro de los 5 días siguientes; si ya pasaron más, sáltala y sigue en tu día normal",
      "Antes de empezar a usarla se guarda en refrigerador (2 a 8 °C), sin congelar",
    ],
    llevarloMejor: GLP1_LLEVARLO_MEJOR,
    advertencia: GLP1_ADVERTENCIA,
    fuente: "Etiquetas oficiales de la FDA (Wegovy y Ozempic)",
  },
  tirzepatida: {
    dosis: [
      { etapa: "Semanas 1 a 4", detalle: "2.5 mg por semana" },
      { etapa: "Semanas 5 a 8", detalle: "5 mg por semana" },
      { etapa: "Cada 4 semanas o más", detalle: "Se sube de 2.5 en 2.5 mg si hace falta" },
      { etapa: "Mantenimiento", detalle: "5, 10 o 15 mg por semana (máximo 15 mg)" },
    ],
    esquema: {
      cadaDias: 7,
      etapas: [
        { desdeSemana: 1, cantidad: "2.5 mg" },
        { desdeSemana: 5, cantidad: "5 mg" },
        { desdeSemana: 9, cantidad: "7.5 mg (si hace falta)" },
        { desdeSemana: 13, cantidad: "10 mg (si hace falta)" },
        { desdeSemana: 17, cantidad: "12.5 mg (si hace falta)" },
        { desdeSemana: 21, cantidad: "15 mg (máximo)" },
      ],
      olvido: { dias: 4, texto: "Si pasaron 4 días o menos, aplícala en cuanto puedas; si pasaron más, sáltala y sigue en tu día normal." },
    },
    nota: "Los 2.5 mg del primer mes son para que el cuerpo se acostumbre; no son dosis de tratamiento. A partir de los 5 mg, subir es opcional y lo decide tu médico según cómo vas.",
    aplicacion: [
      "Una inyección bajo la piel, el mismo día cada semana, con o sin comida",
      ZONAS,
      "Si olvidas una dosis: aplícala dentro de los 4 días siguientes; si ya pasaron más, sáltala y sigue en tu día normal",
      "Se guarda en refrigerador (2 a 8 °C), sin congelar. Puede estar fuera hasta 21 días sin pasar de 30 °C",
    ],
    llevarloMejor: GLP1_LLEVARLO_MEJOR,
    advertencia: GLP1_ADVERTENCIA,
    fuente: "Etiquetas oficiales de la FDA (Mounjaro y Zepbound)",
  },
  liraglutida: {
    dosis: [
      { etapa: "Semana 1", detalle: "0.6 mg al día" },
      { etapa: "Semana 2", detalle: "1.2 mg al día" },
      { etapa: "Semana 3", detalle: "1.8 mg al día" },
      { etapa: "Semana 4", detalle: "2.4 mg al día" },
      { etapa: "Mantenimiento", detalle: "3 mg al día" },
    ],
    esquema: {
      cadaDias: 1,
      etapas: [
        { desdeSemana: 1, cantidad: "0.6 mg" },
        { desdeSemana: 2, cantidad: "1.2 mg" },
        { desdeSemana: 3, cantidad: "1.8 mg" },
        { desdeSemana: 4, cantidad: "2.4 mg" },
        { desdeSemana: 5, cantidad: "3 mg" },
      ],
      olvido: { dias: 3, texto: "Si olvidaste más de 3 días seguidos, no la retomes por tu cuenta: la etiqueta indica reiniciar desde 0.6 mg. Pregúntale a tu médico." },
    },
    nota: "Esquema para obesidad (Saxenda). Para diabetes (Victoza) se llega a 1.2 o 1.8 mg al día. Si a las 16 semanas no bajaste al menos 4% de tu peso, se suele suspender.",
    aplicacion: [
      "Una inyección bajo la piel cada día, de preferencia a la misma hora, con o sin comida",
      ZONAS,
      "Si olvidas más de 3 días seguidos, se reinicia desde 0.6 mg: pregúntale a tu médico",
      "Antes de empezar a usarla se guarda en refrigerador (2 a 8 °C), sin congelar",
    ],
    llevarloMejor: GLP1_LLEVARLO_MEJOR,
    advertencia: GLP1_ADVERTENCIA,
    fuente: "Etiquetas oficiales de la FDA (Saxenda y Victoza)",
  },
  tesamorelina: {
    dosis: [{ etapa: "Todos los días", detalle: "2 mg bajo la piel del abdomen" }],
    esquema: { cadaDias: 1, etapas: [{ desdeSemana: 1, cantidad: "2 mg" }] },
    nota: "Es la dosis aprobada para lipodistrofia en personas con VIH. No hay dosis estudiada para antienvejecimiento ni para bajar de peso.",
    aplicacion: ["Una inyección al día en el abdomen, cambiando de sitio cada vez"],
    fuente: "Etiqueta oficial de la FDA (Egrifta)",
  },
  bremelanotida: {
    dosis: [
      { etapa: "Cada uso", detalle: "1.75 mg bajo la piel, al menos 45 minutos antes" },
      { etapa: "Máximo", detalle: "1 dosis en 24 horas y 8 al mes" },
    ],
    nota: "Si después de 8 semanas no hay mejoría, se suspende.",
    aplicacion: ["Se aplica en abdomen o muslo", "No es diaria: solo antes de la actividad sexual"],
    fuente: "Etiqueta oficial de la FDA (Vyleesi)",
  },
  colageno: {
    dosis: [
      { etapa: "En los estudios", detalle: "2.5 a 10 g al día" },
      { etapa: "Para notar efecto", detalle: "8 a 12 semanas" },
    ],
    aplicacion: ["En polvo, disuelto en agua, café o licuado, a cualquier hora del día"],
    fuente: "Rango usado en los ensayos citados en la evidencia",
  },
  "ghk-cu": {
    dosis: [],
    nota: "Solo se ha estudiado en cremas y sueros para la piel. No hay dosis establecida para inyectarlo.",
    aplicacion: ["En crema o suero sobre la piel limpia, según las indicaciones del producto"],
    fuente: "Pickart et al., revisión, Int J Mol Sci 2018",
  },
  "bpc-157": { dosis: [], nota: SIN_DOSIS, aplicacion: [], fuente: "Sin ensayos clínicos en humanos" },
  "tb-500": { dosis: [], nota: SIN_DOSIS, aplicacion: [], fuente: "Sin ensayos clínicos en humanos" },
  "cjc-ipamorelina": {
    dosis: [],
    nota: "No hay una dosis establecida para uso de salud. Los estudios en personas solo midieron cuánto sube la hormona de crecimiento con dosis únicas, no qué dosis es segura o útil a largo plazo.",
    aplicacion: [],
    fuente: "Teichman et al., J Clin Endocrinol Metab 2006",
  },
  "aod-9604": {
    dosis: [],
    nota: "Se probó por boca en ensayos para obesidad y no funcionó mejor que el placebo; no hay una dosis útil establecida.",
    aplicacion: [],
    fuente: "Stier et al., J Endocrinol Metab 2013",
  },
  epitalon: { dosis: [], nota: SIN_DOSIS, aplicacion: [], fuente: "Sin ensayos clínicos controlados en humanos" },
  "mots-c": { dosis: [], nota: SIN_DOSIS, aplicacion: [], fuente: "Sin ensayos clínicos en humanos" },
  cagrilintida: {
    dosis: [],
    nota: "No hay dosis aprobada: sigue en ensayos de fase 3. Lo que se vende en línea no es el medicamento de los estudios y no tiene control de calidad.",
    aplicacion: [],
    fuente: "Ensayos REDEFINE en curso (2026)",
  },
  sermorelina: {
    dosis: [],
    nota: "El producto aprobado se retiró en 2008 y solo existía para diagnóstico. No hay una dosis establecida para antienvejecimiento; las que circulan vienen de farmacias magistrales, no de ensayos clínicos.",
    aplicacion: [],
    fuente: "Sin ensayos clínicos que respalden un esquema en adultos sanos",
  },
  "melanotan-2": {
    dosis: [],
    nota: SIN_DOSIS,
    aplicacion: [],
    advertencia: "Se vende de forma ilegal y hay casos documentados de melanoma y de daño renal. No existe una forma segura de usarlo.",
    fuente: "Alertas sanitarias de la FDA y agencias europeas",
  },
  semax: { dosis: [], nota: SIN_DOSIS, aplicacion: [], fuente: "Sin ensayos clínicos independientes fuera de Rusia" },
  nad: {
    dosis: [],
    nota: "No hay una dosis aprobada de NAD+ inyectado o en suero. Los estudios en personas usan sus precursores por vía oral, no NAD+.",
    aplicacion: [],
    advertencia: "Los sueros de NAD+ que se aplican rápido suelen causar náusea, bochorno y opresión en el pecho; si te lo aplican, que sea con supervisión médica.",
    fuente: "Sin ensayos clínicos del NAD+ inyectado",
  },
  wolverine: {
    dosis: [],
    nota: "No hay dosis establecida para ninguno de los dos componentes ni para la mezcla.",
    aplicacion: [],
    advertencia: "La proporción del frasco la declara el vendedor, sin verificación independiente.",
    fuente: "Sin ensayos clínicos en humanos",
  },
  retatrutida: {
    dosis: [],
    nota: "Aún no tiene dosis aprobada. En el ensayo de fase 2 se probaron dosis semanales de 1 a 12 mg, subiendo poco a poco para que el estómago se acostumbre; la dosis definitiva se conocerá cuando termine la fase 3.",
    aplicacion: [],
    llevarloMejor: GLP1_LLEVARLO_MEJOR,
    advertencia:
      "Los frascos de \"retatrutide\" que se venden en línea no son el medicamento de los estudios: no hay forma de saber qué contienen ni en qué cantidad. Los miligramos que anuncian son el contenido del frasco, no una dosis.",
    fuente: "Jastreboff et al., NEJM 2023 (fase 2)",
  },
  glow: {
    dosis: [],
    nota: "No hay una dosis establecida: la mezcla nunca se ha estudiado. Los miligramos que anuncian (por ejemplo, 70 mg) son la suma del contenido del frasco, no una dosis.",
    aplicacion: [],
    fuente: "Sin estudios de la mezcla",
  },
};
