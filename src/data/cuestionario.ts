/** Lifestyle questionnaire. Each option scores 1 (worst) to 5 (best); a section's score is the average. */
export type Opcion = { id: string; texto: string; puntos: number };
export type Pregunta = { id: string; texto: string; ayuda?: string; opciones: Opcion[]; /** Preference only; not scored. */ informativa?: boolean };
export type Seccion = { id: string; nombre: string; descripcion: string; preguntas: Pregunta[] };

export const SECCIONES: Seccion[] = [
  {
    id: "alimentacion",
    nombre: "Alimentación",
    descripcion: "Lo que comes en un día normal, no en tu mejor día.",
    preguntas: [
      {
        id: "frutas_verduras",
        texto: "¿Cuántas porciones de frutas y verduras comes al día?",
        ayuda: "Una porción es como un puño: una manzana, una taza de ensalada, media taza de verdura cocida.",
        opciones: [
          { id: "0-1", texto: "0 a 1", puntos: 1 },
          { id: "2-3", texto: "2 a 3", puntos: 3 },
          { id: "4", texto: "4", puntos: 4 },
          { id: "5+", texto: "5 o más", puntos: 5 },
        ],
      },
      {
        id: "ultraprocesados",
        texto: "¿Qué tan seguido comes ultraprocesados, pan dulce, frituras o comida rápida?",
        opciones: [
          { id: "diario", texto: "Todos los días", puntos: 1 },
          { id: "varias", texto: "Varias veces por semana", puntos: 2 },
          { id: "1-2", texto: "1 o 2 veces por semana", puntos: 4 },
          { id: "casi_nunca", texto: "Casi nunca", puntos: 5 },
        ],
      },
      {
        id: "bebidas_azucaradas",
        texto: "¿Cuántos refrescos, jugos o bebidas azucaradas tomas al día?",
        opciones: [
          { id: "2+", texto: "2 o más", puntos: 1 },
          { id: "1", texto: "1", puntos: 2 },
          { id: "ocasional", texto: "Solo de vez en cuando", puntos: 4 },
          { id: "0", texto: "Ninguna", puntos: 5 },
        ],
      },
      {
        id: "pescado",
        texto: "¿Cuántas veces por semana comes pescado?",
        opciones: [
          { id: "0", texto: "Nunca o casi nunca", puntos: 2 },
          { id: "1", texto: "1 vez", puntos: 3 },
          { id: "2+", texto: "2 o más veces", puntos: 5 },
        ],
      },
      {
        id: "agua",
        texto: "¿Cuánta agua simple tomas al día?",
        opciones: [
          { id: "<1", texto: "Menos de 1 litro", puntos: 2 },
          { id: "1-2", texto: "1 a 2 litros", puntos: 4 },
          { id: "2+", texto: "Más de 2 litros", puntos: 5 },
        ],
      },
    ],
  },
  {
    id: "actividad",
    nombre: "Actividad física",
    descripcion: "Todo cuenta: caminar rápido, bici, deporte, gimnasio.",
    preguntas: [
      {
        id: "minutos_semana",
        texto: "¿Cuántos minutos a la semana haces actividad que te acelere la respiración?",
        ayuda: "Por ejemplo, caminar rápido, trotar, nadar, bici o deporte.",
        opciones: [
          { id: "0", texto: "Casi nada", puntos: 1 },
          { id: "<75", texto: "Menos de 75 min", puntos: 2 },
          { id: "75-149", texto: "75 a 149 min", puntos: 3 },
          { id: "150-299", texto: "150 a 299 min", puntos: 4 },
          { id: "300+", texto: "300 min o más", puntos: 5 },
        ],
      },
      {
        id: "fuerza_dias",
        texto: "¿Cuántos días a la semana haces ejercicios de fuerza?",
        ayuda: "Pesas, ligas, ejercicios con tu propio peso (sentadillas, lagartijas).",
        opciones: [
          { id: "0", texto: "Ninguno", puntos: 1 },
          { id: "1", texto: "1 día", puntos: 3 },
          { id: "2+", texto: "2 o más días", puntos: 5 },
        ],
      },
      {
        id: "horas_sentado",
        texto: "¿Cuántas horas pasas sentado al día (trabajo, auto, pantallas)?",
        opciones: [
          { id: "10+", texto: "10 o más", puntos: 1 },
          { id: "8-10", texto: "8 a 10", puntos: 2 },
          { id: "5-7", texto: "5 a 7", puntos: 4 },
          { id: "<5", texto: "Menos de 5", puntos: 5 },
        ],
      },
      {
        id: "equipo",
        texto: "¿Con qué equipo cuentas para hacer ejercicio?",
        informativa: true,
        opciones: [
          { id: "ninguno", texto: "Ninguno (solo mi cuerpo)", puntos: 3 },
          { id: "casa", texto: "Básico en casa (mancuernas, ligas)", puntos: 3 },
          { id: "gimnasio", texto: "Gimnasio", puntos: 3 },
        ],
      },
    ],
  },
  {
    id: "sueno",
    nombre: "Sueño y estrés",
    descripcion: "Cómo descansas y cómo te sientes en general.",
    preguntas: [
      {
        id: "horas_sueno",
        texto: "¿Cuántas horas duermes normalmente?",
        opciones: [
          { id: "<5", texto: "Menos de 5", puntos: 1 },
          { id: "5-6", texto: "5 a 6", puntos: 2 },
          { id: "7-8", texto: "7 a 8", puntos: 5 },
          { id: "9+", texto: "9 o más", puntos: 3 },
        ],
      },
      {
        id: "calidad_sueno",
        texto: "¿Cómo calificas la calidad de tu sueño?",
        opciones: [
          { id: "mala", texto: "Mala: me despierto cansado", puntos: 1 },
          { id: "regular", texto: "Regular", puntos: 3 },
          { id: "buena", texto: "Buena: despierto descansado", puntos: 5 },
        ],
      },
      {
        id: "estres",
        texto: "En el último mes, ¿qué tan estresado te has sentido?",
        opciones: [
          { id: "mucho", texto: "Mucho, casi todo el tiempo", puntos: 1 },
          { id: "bastante", texto: "Bastante", puntos: 2 },
          { id: "algo", texto: "Algo, lo normal", puntos: 4 },
          { id: "poco", texto: "Poco", puntos: 5 },
        ],
      },
      {
        id: "animo",
        texto: "¿Cómo ha estado tu estado de ánimo en las últimas 2 semanas?",
        opciones: [
          { id: "bajo", texto: "Triste o sin ganas la mayor parte del tiempo", puntos: 1 },
          { id: "variable", texto: "Con altibajos", puntos: 3 },
          { id: "bien", texto: "Bien en general", puntos: 5 },
        ],
      },
    ],
  },
  {
    id: "tabaco_alcohol",
    nombre: "Tabaco y alcohol",
    descripcion: "Sin juicios: solo lo usamos para darte recomendaciones que sí te sirvan.",
    preguntas: [
      {
        id: "tabaco",
        texto: "¿Fumas o vapeas?",
        opciones: [
          { id: "diario", texto: "Sí, diario", puntos: 1 },
          { id: "ocasional", texto: "De vez en cuando", puntos: 2 },
          { id: "ex", texto: "Lo dejé", puntos: 4 },
          { id: "nunca", texto: "Nunca", puntos: 5 },
        ],
      },
      {
        id: "alcohol",
        texto: "¿Cuántas bebidas con alcohol tomas a la semana?",
        ayuda: "Una bebida = una cerveza, una copa de vino o un caballito/trago de destilado.",
        opciones: [
          { id: "15+", texto: "15 o más", puntos: 1 },
          { id: "8-14", texto: "8 a 14", puntos: 2 },
          { id: "1-7", texto: "1 a 7", puntos: 4 },
          { id: "0", texto: "Ninguna", puntos: 5 },
        ],
      },
    ],
  },
];

/** Personal goals (up to 3). Matching recommendations get higher priority. */
export const METAS = [
  { id: "peso", texto: "Bajar de peso" },
  { id: "energia", texto: "Tener más energía" },
  { id: "sueno", texto: "Dormir mejor" },
  { id: "corazon", texto: "Cuidar mi corazón y colesterol" },
  { id: "azucar", texto: "Controlar mi azúcar" },
  { id: "musculo", texto: "Ganar músculo y fuerza" },
  { id: "estres", texto: "Manejar el estrés y el ánimo" },
  { id: "piel", texto: "Piel y articulaciones" },
  { id: "longevidad", texto: "Envejecer mejor" },
] as const;

export const MAX_METAS = 3;

/** Medical history options. Several drive contraindications in supplements and peptides. */
export const CONDICIONES = [
  { id: "diabetes", texto: "Diabetes" },
  { id: "prediabetes", texto: "Prediabetes o resistencia a la insulina" },
  { id: "hipertension", texto: "Presión alta" },
  { id: "colesterol", texto: "Colesterol o triglicéridos altos" },
  { id: "cardiovascular", texto: "Enfermedad del corazón, infarto o derrame cerebral" },
  { id: "renal", texto: "Enfermedad de los riñones" },
  { id: "hepatica", texto: "Enfermedad del hígado" },
  { id: "tiroides", texto: "Problemas de tiroides" },
  { id: "cancer", texto: "Cáncer (actual o en los últimos 5 años)" },
  { id: "pancreatitis", texto: "Pancreatitis (alguna vez)" },
  { id: "tiroides_medular", texto: "Cáncer medular de tiroides o MEN2 (tú o tu familia)" },
  { id: "embarazo", texto: "Embarazo, lactancia o buscando embarazo" },
  { id: "trastorno_alimentario", texto: "Trastorno de la conducta alimentaria" },
] as const;

export const MEDICAMENTOS = [
  { id: "anticoagulantes", texto: "Anticoagulantes o antiagregantes (warfarina, rivaroxabán, clopidogrel, aspirina diaria)" },
  { id: "estatinas", texto: "Estatinas u otros para el colesterol" },
  { id: "antidiabeticos", texto: "Metformina, insulina u otros para el azúcar" },
  { id: "antihipertensivos", texto: "Medicamentos para la presión" },
  { id: "tiroideos", texto: "Levotiroxina u otros para la tiroides" },
  { id: "antidepresivos", texto: "Antidepresivos o ansiolíticos" },
  { id: "hormonas", texto: "Anticonceptivos, terapia hormonal o testosterona" },
] as const;
