/**
 * Fichas de aplicación de los péptidos (reconstitución, dosis en jeringa, frecuencia, ciclo, conservación y
 * semáforo de efectos), tomadas de las fichas del proveedor. Son un protocolo de referencia: la dosis, la
 * frecuencia y la duración las define el médico. "UI" son las unidades de una jeringa de insulina de 1 ml (100 UI).
 */
export type FichaAplicacion = {
  /** Categoría de la ficha ("Pérdida de grasa"). */
  categoria: string;
  /** Para qué se usa, en una línea. */
  resumen: string;
  reconstitucion: string;
  /** Escalamiento por niveles, cuando lo hay. */
  tabla?: { dosis: string; jeringa: string; duracion: string }[];
  /** Dosis en la jeringa: texto y unidades cargadas que se dibujan (0 a 100). */
  jeringa: { texto: string; ui: number; etiqueta: string };
  frecuencia: string;
  concentracion: string;
  ciclo: string;
  conservacion: string;
  verde: string[];
  amarillo: string[];
  rojo: string[];
  notas?: string[];
};

const CONSERVACION_6_SEMANAS = "Reconstituido: estable unas 6 semanas en refrigerador, protegido de la luz.";
const AGUA_POR_10_MG =
  "Para frascos de 10, 20 o 30 mg, agrega 1 ml de agua bacteriostática por cada 10 mg. Para frascos de más de 30 mg, consulta otras concentraciones con el proveedor.";

export const FICHAS: Record<string, FichaAplicacion> = {
  tirzepatida: {
    categoria: "Pérdida de grasa",
    resumen: "Pérdida de grasa y control de la glucosa",
    reconstitucion: `Reconstituye según el frasco para llegar a la concentración indicada. ${AGUA_POR_10_MG}`,
    tabla: [
      { dosis: "2.5 mg", jeringa: "25 UI", duracion: "4 semanas (adaptación)" },
      { dosis: "5 mg", jeringa: "50 UI", duracion: "4 semanas" },
      { dosis: "7.5 mg", jeringa: "75 UI", duracion: "4 semanas" },
      { dosis: "10 mg", jeringa: "100 UI", duracion: "4 semanas" },
      { dosis: "12.5 mg", jeringa: "—", duracion: "4 semanas" },
      { dosis: "15 mg", jeringa: "—", duracion: "Dosis de mantenimiento" },
    ],
    jeringa: { texto: "Nivel inicial: aumento gradual semanal de la dosis", ui: 25, etiqueta: "25 UI cargadas" },
    frecuencia: "Una vez por semana, bajo la piel (subcutánea)",
    concentracion: "Depende del frasco; las UI cambian con la concentración",
    ciclo: "Se sube cada 4 semanas. Si la náusea es difícil de tolerar, no subas: mantén el nivel 1 a 2 semanas más.",
    conservacion: CONSERVACION_6_SEMANAS,
    verde: ["Náusea leve al inicio", "Cambios en el apetito", "Molestias digestivas leves"],
    amarillo: ["Náusea persistente → no subir la dosis", "Estreñimiento o reflujo marcados"],
    rojo: ["Dolor abdominal intenso (vesícula biliar)", "Signos de reacción de la tiroides", "Vómito que impide hidratarte"],
    notas: [
      "Con 10 mg por ml, 12.5 y 15 mg pasan de 100 UI y no caben en una jeringa de insulina: se necesita otra concentración. Pídela a tu médico; no cargues la jeringa dos veces por tu cuenta.",
    ],
  },
  tesamorelina: {
    categoria: "Hormona de crecimiento",
    resumen: "Reduce la grasa visceral",
    reconstitucion: "Frasco de 10 mg: agrega 2 ml de agua bacteriostática (2 ml = 200 UI), para 5 mg por ml.",
    jeringa: { texto: "1 a 2 mg = 0.2 a 0.4 ml = 20 a 40 UI", ui: 30, etiqueta: "30 UI cargadas" },
    frecuencia: "Una vez cada mañana, de lunes a viernes, bajo la piel (subcutánea)",
    concentracion: "5 mg por ml",
    ciclo: "Ciclos con descanso; vigila tu glucosa.",
    conservacion: "Reconstituido: estable unas 6 semanas en refrigerador. En polvo: hasta 3 años congelado.",
    verde: ["Reacción leve donde se inyecta", "Enrojecimiento leve de la cara"],
    amarillo: ["Dolor en las articulaciones", "Cambios en la glucosa"],
    rojo: ["Glucosa muy elevada"],
  },
  retatrutida: {
    categoria: "Pérdida de grasa",
    resumen: "Pérdida de peso intensa y metabolismo",
    reconstitucion: AGUA_POR_10_MG,
    tabla: [
      { dosis: "2 mg", jeringa: "20 UI (0.2 ml)", duracion: "4 semanas" },
      { dosis: "4 mg", jeringa: "40 UI", duracion: "4 semanas" },
      { dosis: "6 mg", jeringa: "60 UI", duracion: "4 semanas" },
      { dosis: "9 mg", jeringa: "90 UI", duracion: "4 semanas" },
      { dosis: "12 mg", jeringa: "120 UI", duracion: "4 semanas" },
    ],
    jeringa: { texto: "Nivel inicial: aumento gradual semanal de la dosis", ui: 20, etiqueta: "20 UI cargadas" },
    frecuencia: "Una vez por semana, bajo la piel (subcutánea)",
    concentracion: "0.2 ml = 20 UI por cada 2 mg (10 mg por ml)",
    ciclo: "4 semanas por nivel. No es necesario llegar a la dosis más alta: se ajusta a cómo lo toleras.",
    conservacion: CONSERVACION_6_SEMANAS,
    verde: ["Náusea leve", "Cambios en el apetito"],
    amarillo: ["Molestias digestivas persistentes", "Náusea que no se quita"],
    rojo: ["Complicaciones de la vesícula biliar", "Dolor abdominal intenso"],
    notas: [
      "La tabla sigue el esquema de los estudios de fase 3. No hay una dosis de mantenimiento establecida ni indicaciones para dosis olvidadas.",
      "12 mg son 120 UI y no caben en una jeringa de insulina de 100 UI: tu médico te indica cómo aplicarlos.",
    ],
  },
  bremelanotida: {
    categoria: "Libido y hormonal",
    resumen: "Deseo sexual",
    reconstitucion: "Agrega 1 ml de agua bacteriostática al frasco (1 ml = 100 UI).",
    jeringa: { texto: "0.3 a 0.5 mg = 0.03 a 0.05 ml = 3 a 5 UI", ui: 4, etiqueta: "4 UI cargadas" },
    frecuencia: "Uso ocasional, unos 45 minutos antes de la actividad. Bajo la piel. No es diario.",
    concentracion: "Depende del frasco (1 ml = 100 UI)",
    ciclo: "Uso ocasional, espaciando las dosis. Empieza con dosis bajas por la náusea.",
    conservacion: CONSERVACION_6_SEMANAS,
    verde: ["Náusea", "Enrojecimiento de la cara", "Dolor de cabeza leve"],
    amarillo: ["Náusea intensa → bajar la dosis", "Aumento leve de la presión arterial"],
    rojo: ["Oscurecimiento de lunares o pecas (vigílalos)", "Presión arterial alta que no baja"],
    notas: [
      "No más de 8 veces al mes ni más de 1 vez cada 24 horas. No pasar de 2 mg en una sola dosis.",
      "La primera dosis debe ser de 0.5 mg o menos para ver cómo la toleras. En un frasco de 10 mg con 1 ml de agua, 0.5 mg son 5 UI.",
      "La dosis de la etiqueta oficial es de 1.75 mg, pero se recomienda empezar con dosis bajas.",
    ],
  },
  nad: {
    categoria: "Longevidad",
    resumen: "Energía celular",
    reconstitucion:
      "Frasco de 500 mg: agrega 2.5 ml de agua bacteriostática. Frasco de 1000 mg: agrega 5 ml. En ambos, 100 mg = 50 UI.",
    jeringa: { texto: "Según el protocolo; empieza con dosis bajas para ver cómo lo toleras", ui: 25, etiqueta: "25 UI cargadas = 50 mg" },
    frecuencia: "Bajo la piel, despacio; empieza con dosis bajas",
    concentracion: "200 mg por ml (100 mg = 50 UI)",
    ciclo: "Sube la dosis poco a poco: aplicarlo rápido empeora la náusea y el enrojecimiento.",
    conservacion: CONSERVACION_6_SEMANAS,
    verde: ["Náusea", "Dolor de cabeza", "Sensación de calor o enrojecimiento"],
    amarillo: ["Náusea intensa al inyectar rápido → inyectar más despacio"],
    rojo: ["Mareo intenso o malestar que no se quita"],
    notas: [
      "Los protocolos habituales usan 50 a 150 mg, 2 a 3 días por semana. Algunos recomiendan ciclos de 4 a 8 semanas, o 3 semanas de uso y 1 de descanso.",
      "Si arde o se irrita donde inyectas, diluye más: usa el doble de agua bacteriostática (las UI por dosis también se duplican).",
    ],
  },
  "mots-c": {
    categoria: "Pérdida de grasa",
    resumen: "Metabolismo y rendimiento físico",
    reconstitucion: AGUA_POR_10_MG,
    jeringa: { texto: "Según el protocolo del objetivo metabólico", ui: 10, etiqueta: "10 UI cargadas = 1 mg" },
    frecuencia: "Bajo la piel; la frecuencia depende del objetivo",
    concentracion: "10 mg por ml (0.1 ml = 10 UI = 1 mg)",
    ciclo: "Ciclos con descanso para conservar la respuesta del metabolismo.",
    conservacion: CONSERVACION_6_SEMANAS,
    verde: ["Irritación leve donde se inyecta"],
    amarillo: ["Molestias digestivas leves"],
    rojo: ["Reacción alérgica"],
    notas: ["Los protocolos habituales usan 5 a 15 mg por semana, muchas veces repartidos en varias inyecciones."],
  },
  "cjc-ipamorelina": {
    categoria: "Hormona de crecimiento",
    resumen: "Combinación para la liberación de hormona de crecimiento",
    reconstitucion: "Reconstituye el frasco combinado según sus instrucciones (por ejemplo, 2 ml = 200 UI). Verifica las UI con la calculadora.",
    jeringa: { texto: "0.12 a 0.2 ml = 12 a 20 UI de la mezcla", ui: 16, etiqueta: "12 a 20 UI cargadas" },
    frecuencia: "Una vez por noche antes de dormir, en ayunas, bajo la piel",
    concentracion: "Mezcla según el frasco (por ejemplo, 2.5 / 2.5 mg por ml)",
    ciclo: "8 a 10 semanas de uso con una pausa de 4 a 6 semanas.",
    conservacion: CONSERVACION_6_SEMANAS,
    verde: ["Enrojecimiento leve", "Somnolencia al aplicarlo de noche"],
    amarillo: ["Retención de líquidos", "Dolor de cabeza persistente"],
    rojo: ["Entumecimiento u hormigueo intenso"],
  },
  glow: {
    categoria: "Recuperación",
    resumen: "Reparación y salud de la piel (GHK-Cu + BPC-157 + TB-500)",
    reconstitucion: "Mezcla de 50 / 10 / 10 mg: agrega 3 ml de agua bacteriostática (1 ml = 100 UI).",
    jeringa: { texto: "Fase aguda: 2.33 mg de la mezcla = 10 UI", ui: 10, etiqueta: "10 UI cargadas" },
    frecuencia: "Fase aguda: diario, bajo la piel o en el músculo",
    concentracion: "Mezcla de 50 / 10 / 10 mg en 3 ml",
    ciclo: "4 semanas de uso y 2 a 4 semanas de descanso.",
    conservacion: "Reconstituido: estable unas 6 semanas en refrigerador. En polvo: años congelado.",
    verde: ["Náusea leve", "Reacción leve donde se inyecta"],
    amarillo: ["Irritación persistente donde se inyecta"],
    rojo: ["Precaución con enfermedades autoinmunes o intolerancia a la histamina: consúltalo antes"],
  },
  wolverine: {
    categoria: "Recuperación",
    resumen: "Reparación de lesiones (BPC-157 + TB-500)",
    reconstitucion: "Mezcla de 5 / 5 mg: agrega 1 ml de agua bacteriostática (1 ml = 100 UI). Mezcla de 10 / 10 mg: agrega 2 ml (2 ml = 200 UI).",
    jeringa: { texto: "Fase aguda: ~1 mg de la mezcla = 10 UI", ui: 10, etiqueta: "10 UI cargadas" },
    frecuencia: "Fase aguda: diario, cerca de la lesión. Mantenimiento: 2 a 3 veces por semana. Bajo la piel o en el músculo.",
    concentracion: "Mezcla de 5 / 5 mg o de 10 / 10 mg (10 mg por ml en ambas)",
    ciclo: "Fase de carga y después mantenimiento hasta completar la recuperación.",
    conservacion: "Reconstituido: estable unas 6 semanas en refrigerador. En polvo: años congelado.",
    verde: ["Náusea leve", "Reacción leve donde se inyecta"],
    amarillo: ["Irritación persistente donde se inyecta"],
    rojo: ["Precaución con enfermedades autoinmunes o intolerancia a la histamina: consúltalo antes"],
  },
  "ghk-cu": {
    categoria: "Piel",
    resumen: "Colágeno y regeneración de la piel",
    reconstitucion: "Frasco de 50 mg: agrega 1.5 ml de agua bacteriostática (1.5 ml = 150 UI). Frasco de 100 mg: agrega 3 ml (3 ml = 300 UI).",
    jeringa: { texto: "1 a 2 mg = 0.03 a 0.06 ml = 3 a 6 UI", ui: 6, etiqueta: "6 UI cargadas" },
    frecuencia: "Una vez al día, bajo la piel",
    concentracion: "Frasco de 50 mg o de 100 mg (unos 33 mg por ml)",
    ciclo: "Puede combinarse en la misma jeringa con BPC-157 para que arda menos al inyectar.",
    conservacion: CONSERVACION_6_SEMANAS,
    verde: ["Ardor leve al inyectar (disminuye con BPC-157)", "Irritación leve de la piel"],
    amarillo: ["Enrojecimiento persistente donde se inyecta"],
    rojo: ["Reacción alérgica"],
  },
  epitalon: {
    categoria: "Longevidad",
    resumen: "Telómeros, sueño y longevidad",
    reconstitucion: "Frasco de 50 mg: agrega 2.5 ml de agua bacteriostática (2.5 ml = 250 UI), para 20 mg por ml.",
    jeringa: { texto: "10 mg = 0.5 ml = 50 UI", ui: 50, etiqueta: "50 UI cargadas" },
    frecuencia: "Una vez al día, bajo la piel",
    concentracion: "20 mg por ml",
    ciclo: "Ciclos cortos periódicos: varios días seguidos, repetidos por temporadas.",
    conservacion: CONSERVACION_6_SEMANAS,
    verde: ["Náusea leve", "Irritación donde se inyecta"],
    amarillo: ["Molestia persistente donde se inyecta"],
    rojo: ["Reacción alérgica"],
    notas: ["Los protocolos habituales usan 5 a 10 mg al día durante 10 a 20 días seguidos."],
  },
};

/** Frecuencia del tratamiento que sugiere la ficha (el especialista puede cambiarla). */
export function frecuenciaSugerida(f: FichaAplicacion): "diaria" | "semanal" | "personalizada" {
  const t = f.frecuencia.toLowerCase();
  if (/una vez (por|a la) semana|semanal/.test(t)) return "semanal";
  if (/diari|cada (mañana|noche|día)|al día|lunes a viernes/.test(t)) return "diaria";
  return "personalizada";
}

/** Dosis inicial que sugiere la ficha: primer nivel de la tabla o la dosis en jeringa. */
export const dosisSugerida = (f: FichaAplicacion) => (f.tabla?.[0] ? `${f.tabla[0].dosis} (${f.tabla[0].jeringa})` : f.jeringa.texto).slice(0, 80);
