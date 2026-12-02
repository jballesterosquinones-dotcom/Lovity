// Contenido editable de la landing. Antes de publicar, reemplaza los datos
// marcados con TODO por información real (equipo, testimonios, contacto, legales).

const img = (id: string, w = 1600) =>
  `https://images.unsplash.com/photo-${id}?w=${w}&q=80&auto=format&fit=crop`;

export const images = {
  hero: img("1544005313-94ddf0286df2", 2400),
  weight: img("1571019613454-1cb2f99b2d8b"),
  food: img("1490645935967-10de6ba17061"),
  longevity: img("1519699047748-de8e457a634e"),
  vitality: img("1508214751196-bcfd4ca60f91"),
  method: img("1544367567-0f2fcb009e0b", 2400),
  consult: img("1524504388940-b1c1722653e1"),
  care: img("1576091160550-2173dba999ef"),
  ritual: img("1515377905703-c4788e51af15", 2400),
};

export const nav = [
  { label: "Nutrición", href: "#nutricion" },
  { label: "Longevidad", href: "#longevidad" },
  { label: "Programas", href: "#programas" },
  { label: "Cómo funciona", href: "#como-funciona" },
  { label: "Planes", href: "#planes" },
  { label: "Para médicos", href: "#medicos" },
];

export const trustBadges = [
  "Nutrición personalizada",
  "Medicina de longevidad",
  "Médicos y nutriólogos certificados",
  "Tus estudios, explicados en simple",
  "Telemedicina en todo México",
  "Seguimiento continuo",
];

/**
 * Programas. El `slug` se guarda en la tabla leads y solo admite peso, diabetes, longevidad o prevencion
 * (ver supabase/migrations/20261024000000_create_leads.sql y ETIQUETA_TRATAMIENTO en lib/admin.ts).
 */
export const treatments = [
  {
    slug: "prevencion",
    name: "Nutrición y prevención",
    tagline: "Come según tu cuerpo y tus estudios",
    description:
      "Menús semanales a tu medida, análisis de comida por foto y un nutriólogo que ajusta tu plan según tus resultados de laboratorio.",
    image: images.food,
  },
  {
    slug: "longevidad",
    name: "Longevidad",
    tagline: "Más años, y con buena salud",
    description:
      "Tus análisis de sangre explicados, tu composición corporal y tu esperanza de vida, con un plan de acciones ordenado por impacto.",
    image: images.longevity,
  },
  {
    slug: "peso",
    name: "Control de peso",
    tagline: "Sin dietas imposibles",
    description:
      "Nutrición, movimiento y descanso con seguimiento mes a mes. Si tu médico lo indica, se suma tratamiento médico.",
    image: images.weight,
  },
  {
    slug: "diabetes",
    name: "Diabetes y prediabetes",
    tagline: "Recupera el control de tu glucosa",
    description:
      "Nutrición clínica, monitoreo de glucosa y ajustes de tratamiento con tu especialista, sin traslados.",
    image: images.vitality,
  },
];

/** Herramientas de nutrición que ya existen en la app. */
export const nutritionFeatures = [
  { title: "Analiza tu comida con una foto", text: "Calorías, proteína, carbohidratos, grasa y fibra al instante, con consejos según tus metas." },
  { title: "Menú semanal a tu medida", text: "Recetas que respetan tus gustos, tu presupuesto y lo que dicen tus estudios." },
  { title: "Tu nutriólogo, de cabecera", text: "Revisa tu avance, resuelve dudas y ajusta tu plan sin que tengas que empezar de cero." },
  { title: "Movimiento incluido", text: "Un plan de ejercicio que acompaña tu alimentación, para cuidar músculo y energía." },
];

/** Herramientas de longevidad que ya existen en la app. */
export const longevityFeatures = [
  { title: "Tus análisis, en simple", text: "Cada valor de tus estudios explicado: qué es, por qué importa y qué hacer." },
  { title: "Tu esperanza de vida", text: "Cuántos años podrías vivir y cuántos con buena salud, según tus datos." },
  { title: "Composición corporal", text: "Grasa, músculo y métricas metabólicas: lo que la báscula no te dice." },
  { title: "Un plan ordenado por impacto", text: "Acciones concretas, empezando por las que más años saludables te suman." },
];

export const biomarkers = ["Genética", "Glucosa", "HbA1c", "Colesterol LDL", "Triglicéridos", "Vitamina D", "Masa muscular", "Presión arterial", "Sueño"];

/** Análisis genético (incluido en el plan Salud integral). */
export const geneticReveals = [
  { title: "Tu metabolismo", text: "Cómo procesas los carbohidratos y las grasas, y qué tipo de alimentación te funciona mejor." },
  { title: "Tus nutrientes", text: "Si tu cuerpo tiende a necesitar más vitamina D, B12, folato u omega-3." },
  { title: "Tus sensibilidades", text: "Cómo toleras la cafeína, la lactosa, la sal o el alcohol." },
  { title: "Tus riesgos a prevenir", text: "Predisposición a diabetes tipo 2, colesterol alto o enfermedad del corazón, para vigilarlos antes de que aparezcan." },
  { title: "Tu respuesta al ejercicio", text: "Si respondes mejor a la fuerza o a la resistencia, y cómo cuidar tu recuperación." },
  { title: "Tu descanso", text: "Tendencias de tu reloj biológico que influyen en tu sueño y tu energía." },
];

export const geneticSteps = [
  { title: "Muestra de saliva", text: "Sin agujas ni dolor: solo una muestra de saliva. Tu especialista te indica cómo tomarla." },
  { title: "Análisis en laboratorio", text: "Un laboratorio especializado lee las variantes de tus genes relacionadas con tu salud." },
  { title: "Tu plan, a la medida de tu ADN", text: "Tu especialista te explica los resultados y ajusta tu nutrición, tu ejercicio y tus estudios preventivos." },
];

export const doctorBenefits = [
  {
    title: "Metodología Lovity",
    text: "Protocolos de nutrición clínica, medicina preventiva y longevidad, con guías y formación continua para tu práctica.",
  },
  {
    title: "Sistema de gestión clínica",
    text: "Expediente, estudios, nutrición y seguimiento de cada paciente en una sola plataforma.",
  },
  {
    title: "Pacientes y marca",
    text: "Forma parte de una marca aspiracional y recibe pacientes que buscan un acompañamiento serio y constante.",
  },
  {
    title: "Suministro y logística",
    text: "Cuando un tratamiento lo requiere, acceso a farmacia aliada con licencia y entrega a domicilio.",
  },
];

export const pillars = [
  {
    title: "Nutrición a tu medida",
    text: "Come rico y sin dietas restrictivas: planes que se adaptan a tus gustos, tu agenda y tus estudios.",
  },
  {
    title: "Longevidad medible",
    text: "Laboratorios, composición corporal y métricas que muestran si de verdad estás ganando salud.",
  },
  {
    title: "Movimiento y descanso",
    text: "Ejercicio y sueño como parte del plan, no como un extra: cuidan tu músculo, tu energía y tu ánimo.",
  },
  {
    title: "Especialistas de cabecera",
    text: "Nutriólogos, endocrinólogos e internistas que conocen tu historia y acompañan cada etapa.",
  },
  {
    title: "Tratamiento médico, si hace falta",
    text: "Cuando tu especialista lo indica, medicamentos o péptidos con receta, farmacia con licencia y seguimiento.",
  },
];

export const appFeatures = [
  { title: "Análisis de comida por foto", text: "Sabe qué estás comiendo y cómo encaja en tu plan." },
  { title: "Menú y ejercicio de la semana", text: "Tu plan del día, siempre a la mano." },
  { title: "Tus estudios y tu progreso", text: "Laboratorios, peso, composición corporal y glucosa mes a mes." },
  { title: "Tu equipo, en un mensaje", text: "Médico y nutriólogo por telemedicina, sin salir de casa." },
];

export const steps = [
  { title: "Evaluación en línea", text: "Responde un cuestionario de salud y hábitos en menos de 5 minutos." },
  { title: "Laboratorios", text: "Realiza tus estudios con nuestros laboratorios aliados cerca de ti." },
  { title: "Consulta con tu especialista", text: "Revisa tus resultados contigo y diseña tu plan de nutrición y longevidad." },
  { title: "Empieza tu plan", text: "Menú, ejercicio y acceso a la app. Tratamiento médico solo si lo necesitas." },
  { title: "Seguimiento continuo", text: "Medimos tu avance y ajustamos el plan contigo cada mes." },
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
    description: "Prueba Lovity por tu cuenta durante un mes, sin costo.",
    precioMensual: 0,
    features: ["Sistema de planes de nutrición", "Sistema de planes deportivos", "Seguimiento y autogestión"],
    cta: "Probar un mes gratis",
    href: "/entrar",
    featured: false,
  },
  {
    id: "control",
    name: "Control de peso y diabetes",
    description: "Tu tratamiento médico completo para bajar de peso o controlar tu glucosa.",
    precioMensual: 3900,
    features: ["Análisis médico", "1 consulta al mes con tu nutrióloga, presencial o por telemedicina", "Análisis de comida por foto", "Control de diabetes y prediabetes con monitoreo de glucosa", "Telemedicina", "Protocolos de péptidos", "Péptidos incluidos", "Descuentos en el Marketplace"],
    cta: "Contratar plan",
    href: "#evaluacion",
    featured: false,
  },
  {
    id: "integral",
    name: "Salud integral",
    description: "Medicina de precisión: genética, especialistas y entrenamiento a tu medida.",
    precioMensual: 5900,
    features: ["Análisis médico", "Análisis genético", "1 consulta al mes con tu nutrióloga, presencial o por telemedicina", "Análisis de comida por foto", "Entrenador deportivo", "Telemedicina especializada", "Control de diabetes y prediabetes con monitoreo de glucosa", "Protocolos de péptidos", "Péptidos incluidos", "Descuentos en el Marketplace"],
    cta: "Contratar plan",
    href: "#evaluacion",
    featured: true,
  },
];

// TODO: reemplazar por el equipo médico real (nombre, especialidad, cédula).
export const team = [
  { initials: "NC", name: "Especialista en Nutrición Clínica", role: "Nutrición clínica", license: "Cédula prof. 0000000" },
  { initials: "ML", name: "Especialista en Medicina Preventiva", role: "Prevención y longevidad", license: "Cédula prof. 0000000" },
  { initials: "EN", name: "Especialista en Endocrinología", role: "Endocrinología", license: "Cédula prof. 0000000" },
  { initials: "MI", name: "Especialista en Medicina Interna", role: "Medicina interna", license: "Cédula prof. 0000000" },
];

// TODO: reemplazar por testimonios reales y verificables antes de publicar.
export const testimonials = [
  {
    initials: "G.M.",
    quote:
      "Aprendí a comer sin culpa. Mi nutrióloga ajustó mi plan cada mes y mis estudios mejoraron.",
    detail: "Nutrición y prevención",
  },
  {
    initials: "C.R.",
    quote:
      "Por fin entendí mis análisis de sangre y qué hacer con ellos. Siento que estoy invirtiendo en mis próximos años.",
    detail: "Programa de longevidad",
  },
  {
    initials: "M.T.",
    quote:
      "Por primera vez sentí que alguien realmente daba seguimiento a mi proceso. La atención es rápida y muy humana.",
    detail: "Control de peso",
  },
];

export const benefits = [
  { value: "100%", label: "En línea, desde casa" },
  { value: "1:1", label: "Nutriólogo y médico asignados" },
  { value: "24/7", label: "Tu plan en la app" },
  { value: "0", label: "Listas de espera" },
];

export const faqs = [
  {
    q: "¿Qué es la medicina de longevidad?",
    a: "Es cuidar hoy los factores que más influyen en cuántos años vives y en cómo los vives: alimentación, músculo, sueño, glucosa, presión y colesterol. Medimos esos valores con tus estudios y te damos un plan para mejorarlos.",
  },
  {
    q: "¿Qué es un análisis genético y para qué sirve?",
    a: "Es un estudio de laboratorio que lee partes de tu ADN relacionadas con tu metabolismo, tus nutrientes, tu respuesta al ejercicio y tu predisposición a algunas enfermedades. Se hace con una muestra de saliva, sin agujas. No es un diagnóstico: muestra tendencias. Sirve para prevenir a tiempo y elegir los hábitos que mejor le funcionan a tu cuerpo. Se hace una sola vez en la vida y está incluido en el plan Salud integral.",
  },
  {
    q: "¿Cómo funciona el plan de nutrición?",
    a: "Tu nutriólogo arma un menú semanal según tus gustos, tu presupuesto y tus resultados. Desde la app puedes analizar tus comidas con una foto y ver cómo encajan en tu plan. Cada mes revisamos tu avance y lo ajustamos.",
  },
  {
    q: "¿Cómo sé si soy candidato?",
    a: "Completa la evaluación en línea. Un especialista revisará tu historial y tus laboratorios para recomendarte el programa más adecuado para ti.",
  },
  {
    q: "¿Necesito ir a una clínica?",
    a: "No. Todo el proceso es digital: consultas por videollamada, laboratorios cerca de ti y seguimiento desde la app.",
  },
  {
    q: "¿Usan medicamentos o péptidos?",
    a: "Solo cuando tu especialista lo considera necesario, después de una evaluación médica. Por ejemplo, los GLP-1 pueden apoyar el control de peso o de glucosa. Siempre se prescriben con receta, de farmacia con licencia y con seguimiento.",
  },
  {
    q: "¿Cuánto tiempo dura el programa?",
    a: "Depende de tus objetivos. La mayoría de los planes se diseñan a 6 meses, con ajustes mensuales; los hábitos que construyes son para toda la vida.",
  },
  {
    q: "¿Puedo cancelar en cualquier momento?",
    a: "Sí. No hay plazos forzosos; puedes pausar o cancelar tu plan desde tu cuenta.",
  },
  {
    q: "Soy médico o nutriólogo, ¿cómo me uno a la red Lovity?",
    a: "Déjanos tus datos en la sección Para médicos. Te presentaremos la metodología, el sistema de gestión para el seguimiento de tus pacientes y el proceso de certificación.",
  },
];

const DOMICILIO = "Callejón de las Magnolias 2673, Ciudad Bugambilias, Zapopan, Jalisco";

export const contact = {
  whatsapp: "https://wa.me/523345773846",
  phone: "33 4577 3846",
  phoneHref: "tel:+523345773846",
  email: "primercontacto@lovity.com",
  address: DOMICILIO,
  addressLines: ["Callejón de las Magnolias 2673", "Ciudad Bugambilias", "Zapopan, Jalisco"],
  mapEmbed: `https://www.google.com/maps?q=${encodeURIComponent(DOMICILIO)}&output=embed`,
  mapLink: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(DOMICILIO)}`,
  hours: "Lunes a viernes 8:00–19:00 · Sábado 9:00–15:00",
  cities: ["Guadalajara", "Ciudad de México", "Monterrey"],
};
