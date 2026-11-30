// Contenido editable de la landing. Antes de publicar, reemplaza los datos
// marcados con TODO por información real (equipo, testimonios, contacto, legales).

const img = (id: string, w = 1600) =>
  `https://images.unsplash.com/photo-${id}?w=${w}&q=80&auto=format&fit=crop`;

export const images = {
  hero: img("1544005313-94ddf0286df2", 2400),
  weight: img("1571019613454-1cb2f99b2d8b"),
  diabetes: img("1490645935967-10de6ba17061"),
  longevity: img("1519699047748-de8e457a634e"),
  vitality: img("1508214751196-bcfd4ca60f91"),
  method: img("1544367567-0f2fcb009e0b", 2400),
  consult: img("1524504388940-b1c1722653e1"),
  care: img("1576091160550-2173dba999ef"),
  ritual: img("1515377905703-c4788e51af15", 2400),
};

export const nav = [
  { label: "Tratamientos", href: "#tratamientos" },
  { label: "Péptidos", href: "#peptidos" },
  { label: "Cómo funciona", href: "#como-funciona" },
  { label: "Planes", href: "#planes" },
  { label: "Para médicos", href: "#medicos" },
];

export const trustBadges = [
  "Especialistas en péptidos",
  "Médicos certificados",
  "Telemedicina en todo México",
  "Monitoreo continuo de tu tratamiento",
  "Farmacia con licencia sanitaria",
  "Soporte médico 24/7",
];

export const treatments = [
  {
    slug: "peso",
    name: "Control de peso",
    tagline: "Péptidos GLP-1 bajo supervisión médica",
    description:
      "Semaglutida, tirzepatida o semaglutida oral con un protocolo diseñado para tu cuerpo, tu metabolismo y tu ritmo de vida.",
    image: images.weight,
  },
  {
    slug: "diabetes",
    name: "Diabetes tipo 2",
    tagline: "Control glucémico sin traslados",
    description:
      "Seguimiento continuo de glucosa, ajuste de medicamento y nutrición clínica para recuperar el control de tu salud.",
    image: images.diabetes,
  },
  {
    slug: "longevidad",
    name: "Longevidad celular",
    tagline: "Energía y reparación desde la célula",
    description:
      "Protocolos con NAD+ y glutatión para apoyar tu energía, tu claridad mental y la defensa antioxidante de tu cuerpo.",
    image: images.longevity,
  },
  {
    slug: "prevencion",
    name: "Prevención y vitalidad",
    tagline: "Cuidar hoy la salud de mañana",
    description:
      "Medicina preventiva con péptidos, laboratorios periódicos y métricas de salud para envejecer con plenitud.",
    image: images.vitality,
  },
];

// TODO: confirmar el catálogo final de péptidos y su estatus regulatorio (COFEPRIS).
export const peptides = [
  { name: "Semaglutida", form: "Inyectable semanal", note: "Control de peso", text: "Regula el apetito y la glucosa con un protocolo ajustado mes a mes." },
  { name: "Tirzepatida", form: "Inyectable semanal", note: "Control de peso", text: "Doble acción GLP-1 / GIP para un control metabólico más profundo." },
  { name: "Semaglutida oral", form: "Tableta diaria", note: "Nuevo", text: "La eficacia de un GLP-1, sin inyecciones, en una toma diaria." },
  { name: "NAD+", form: "Protocolo de longevidad", note: "Longevidad", text: "Apoya la energía celular, la claridad mental y la reparación." },
  { name: "Glutatión", form: "Protocolo antioxidante", note: "Prevención", text: "El antioxidante maestro para la piel, la recuperación y el detox." },
  { name: "Sermorelina", form: "Protocolo de vitalidad", note: "Vitalidad", text: "Favorece el descanso profundo, la recuperación y la composición corporal." },
];

// TODO: confirmar con la farmacia aliada qué certificados de análisis entrega por lote.
export const qualityTests = ["Potencia", "Esterilidad", "Pureza", "Endotoxinas"];

export const assurances = [
  "Revisión médica en cada protocolo",
  "Farmacia con licencia sanitaria",
  "Telemedicina en todo México",
  "Entrega discreta a domicilio",
];

export const peptideScience = [
  {
    title: "Mensajeros naturales",
    text: "Los péptidos son cadenas cortas de aminoácidos que tu cuerpo ya usa para comunicar a sus células qué hacer: regular el apetito, la glucosa, la energía o la reparación.",
  },
  {
    title: "Una tendencia global con respaldo clínico",
    text: "De los GLP-1 para el control metabólico a los protocolos de longevidad, los péptidos están transformando la medicina en todo el mundo.",
  },
  {
    title: "Siempre bajo supervisión médica",
    text: "Cada protocolo se prescribe tras una evaluación, se dosifica de forma personalizada y se monitorea de cerca desde nuestra plataforma.",
  },
];

export const doctorBenefits = [
  {
    title: "Metodología EleviaMD",
    text: "Protocolos clínicos con péptidos, guías de dosificación y formación continua para tu práctica.",
  },
  {
    title: "Sistema de gestión clínica",
    text: "Expediente, monitoreo de salud y seguimiento de la aplicación de péptidos de cada paciente en una sola plataforma.",
  },
  {
    title: "Pacientes y marca",
    text: "Forma parte de una marca aspiracional y recibe pacientes que buscan un tratamiento acompañado.",
  },
  {
    title: "Suministro y logística",
    text: "Acceso a farmacia aliada con licencia y entrega a domicilio para tus pacientes.",
  },
];

export const pillars = [
  {
    title: "Come rico, sin dietas restrictivas",
    text: "Planes nutricionales personalizados que se adaptan a tus gustos, tu agenda y tus restaurantes favoritos.",
  },
  {
    title: "Especialistas de cabecera",
    text: "Endocrinólogos e internistas que conocen tu historia y acompañan cada etapa de tu tratamiento.",
  },
  {
    title: "Entiende cómo cambia tu cuerpo",
    text: "Análisis de composición corporal que va más allá de la báscula: grasa, músculo y métricas metabólicas.",
  },
  {
    title: "Un protocolo solo para ti",
    text: "Péptidos GLP-1 y de longevidad prescritos, dosificados y ajustados bajo supervisión especializada.",
  },
  {
    title: "Evalúa tus comidas al instante",
    text: "Escanea tu platillo y conoce su valor nutricional en segundos desde la app.",
  },
];

export const appFeatures = [
  { title: "Monitoreo de tu protocolo", text: "Registro de cada aplicación de péptidos, dosis y recordatorios." },
  { title: "Evolución corporal", text: "Peso, composición corporal y glucosa mes a mes." },
  { title: "Plan de alimentación", text: "Diseñado por nutriólogos, ajustado a tus metas." },
  { title: "Tu médico, en un mensaje", text: "Telemedicina y ajustes de tratamiento sin salir de casa." },
];

export const steps = [
  { title: "Evaluación en línea", text: "Responde un cuestionario médico en menos de 5 minutos." },
  { title: "Laboratorios", text: "Realiza tus estudios con nuestros laboratorios aliados cerca de ti." },
  { title: "Consulta médica", text: "Tu especialista revisa resultados y diseña tu protocolo a la medida." },
  { title: "Inicia tu tratamiento", text: "Recibe tu medicamento en casa, tu plan alimenticio y acceso a la app." },
  { title: "Acompañamiento 24/7", text: "Resolvemos dudas y ajustamos dosis en todo momento." },
];

/**
 * Membresías. El precio base es mensual en el plan de 3 meses; a 6 meses baja 15% y a 12 meses baja 25%
 * (los precios de cada duración se calculan en components/planes.tsx).
 */
export const DURACIONES = [
  { meses: 3, descuento: 0 },
  { meses: 6, descuento: 0.15 },
  { meses: 12, descuento: 0.25 },
] as const;

export const plans = [
  {
    id: "freemium",
    name: "Freemium",
    description: "Empieza a cuidar tu salud por tu cuenta, sin costo.",
    precioMensual: 0,
    features: ["Sistema de planes de nutrición", "Sistema de planes deportivos", "Seguimiento y autogestión"],
    cta: "Crear cuenta gratis",
    href: "/entrar",
    featured: false,
  },
  {
    id: "bienestar",
    name: "Bienestar y belleza",
    description: "Acompañamiento médico y de estilo de vida para verte y sentirte mejor.",
    precioMensual: 590,
    features: ["Análisis médico", "Telemedicina", "Protocolos de péptidos", "Nutriólogo", "Análisis de comida por foto", "Entrenador deportivo", "Descuento especial en péptidos", "Descuentos en el Marketplace"],
    cta: "Elegir plan",
    href: "#evaluacion",
    featured: false,
  },
  {
    id: "control",
    name: "Control de peso y diabetes",
    description: "Tu tratamiento médico completo para bajar de peso o controlar tu glucosa.",
    precioMensual: 3000,
    features: ["Análisis médico", "Telemedicina", "Control de diabetes y prediabetes con monitoreo de glucosa", "Protocolos de péptidos", "Nutriólogo", "Análisis de comida por foto", "Péptidos incluidos", "Descuentos en el Marketplace"],
    cta: "Elegir plan",
    href: "#evaluacion",
    featured: false,
  },
  {
    id: "integral",
    name: "Salud integral",
    description: "Medicina de precisión: genética, especialistas y entrenamiento a tu medida.",
    precioMensual: 4500,
    features: ["Análisis médico", "Análisis genético", "Telemedicina especializada", "Control de diabetes y prediabetes con monitoreo de glucosa", "Protocolos de péptidos", "Nutriólogo", "Análisis de comida por foto", "Péptidos incluidos", "Entrenador deportivo", "Descuentos en el Marketplace"],
    cta: "Elegir plan",
    href: "#evaluacion",
    featured: true,
  },
];

// TODO: reemplazar por el equipo médico real (nombre, especialidad, cédula).
export const team = [
  { initials: "EN", name: "Especialista en Endocrinología", role: "Endocrinología", license: "Cédula prof. 0000000" },
  { initials: "EN", name: "Especialista en Endocrinología", role: "Endocrinología", license: "Cédula prof. 0000000" },
  { initials: "MI", name: "Especialista en Medicina Interna", role: "Medicina interna", license: "Cédula prof. 0000000" },
  { initials: "NC", name: "Especialista en Nutrición Clínica", role: "Nutrición clínica", license: "Cédula prof. 0000000" },
];

// TODO: reemplazar por testimonios reales y verificables antes de publicar.
export const testimonials = [
  {
    initials: "M.T.",
    quote:
      "Por primera vez sentí que alguien realmente daba seguimiento a mi proceso. La atención es rápida y muy humana.",
    detail: "Programa de pérdida de peso",
  },
  {
    initials: "G.M.",
    quote:
      "Aprendí a comer sin culpa. Mi médico ajustó mi tratamiento cada mes y los resultados se notan.",
    detail: "Control de diabetes",
  },
  {
    initials: "C.R.",
    quote:
      "La app es preciosa y facilísima. Tener a mi nutrióloga a un mensaje cambió todo.",
    detail: "Protocolo de longevidad",
  },
];

export const benefits = [
  { value: "100%", label: "En línea, desde casa" },
  { value: "24/7", label: "Soporte médico" },
  { value: "1:1", label: "Médico asignado" },
  { value: "0", label: "Listas de espera" },
];

export const faqs = [
  {
    q: "¿Qué son los péptidos?",
    a: "Son cadenas cortas de aminoácidos que actúan como mensajeros en el cuerpo. Algunos, como los GLP-1, regulan el apetito y la glucosa; otros apoyan la energía celular y la prevención. En EleviaMD solo se prescriben tras una evaluación médica.",
  },
  {
    q: "¿Qué son los medicamentos GLP-1?",
    a: "Son péptidos que imitan una hormona natural que regula el apetito y la glucosa. Se prescriben únicamente después de una evaluación médica y bajo supervisión continua.",
  },
  {
    q: "¿Cómo sé si soy candidato?",
    a: "Completa la evaluación en línea. Un especialista revisará tu historial y tus laboratorios para determinar el protocolo más seguro y adecuado para ti.",
  },
  {
    q: "¿Necesito ir a una clínica?",
    a: "No. Todo el proceso es digital: consultas por videollamada, laboratorios cerca de ti y medicamento entregado en tu domicilio.",
  },
  {
    q: "¿Cuánto tiempo dura el tratamiento?",
    a: "Depende de tus objetivos y de tu respuesta. La mayoría de los protocolos se planean a 6 meses, con ajustes mensuales.",
  },
  {
    q: "¿Puedo cancelar en cualquier momento?",
    a: "Sí. No hay plazos forzosos; puedes pausar o cancelar tu plan desde tu cuenta.",
  },
  {
    q: "Soy médico, ¿cómo me uno a la red EleviaMD?",
    a: "Déjanos tus datos en la sección Para médicos. Te presentaremos la metodología, el sistema de gestión para el monitoreo de tus pacientes y el proceso de certificación.",
  },
];

// TODO: datos de contacto y legales reales.
export const contact = {
  whatsapp: "https://wa.me/520000000000",
  phone: "33 0000 0000",
  email: "hola@eleviamd.com",
  hours: "Lunes a viernes 8:00–19:00 · Sábado 9:00–15:00",
  cities: ["Guadalajara", "Ciudad de México", "Monterrey"],
};
