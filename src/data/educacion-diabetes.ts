/**
 * Educación en diabetes (lo esencial que enseña un educador certificado). Basado en los Estándares de Atención de la
 * ADA, el Programa de Prevención de Diabetes (DPP) y guías de la Federación Internacional de Diabetes.
 * `para`: a quién aplica (todos, solo con diabetes, solo con insulina, solo prediabetes).
 */
export type Leccion = { id: string; titulo: string; resumen: string; puntos: string[]; para: "todos" | "diabetes" | "insulina" | "prediabetes" };

export const LECCIONES: Leccion[] = [
  {
    id: "hipoglucemia",
    titulo: "Glucosa baja: la regla 15-15",
    resumen: "Qué hacer si tu glucosa está debajo de 70 mg/dL.",
    para: "diabetes",
    puntos: [
      "Síntomas: sudor frío, temblor, hambre repentina, palpitaciones, mareo, confusión o irritabilidad.",
      "Toma 15 g de azúcar rápida: ½ vaso (120 ml) de jugo o refresco normal, 1 cucharada de miel o azúcar, o 3–4 tabletas de glucosa.",
      "Espera 15 minutos y vuelve a medir. Si sigue debajo de 70, repite.",
      "Cuando pase de 70, come algo con carbohidrato y proteína si falta más de una hora para tu siguiente comida.",
      "Debajo de 54 mg/dL es hipoglucemia importante: avisa a alguien y a tu médico. Si no puedes tragar o pierdes el conocimiento, deben llamar al 911 (y usar glucagón si lo tienes).",
      "Lleva siempre contigo azúcar rápida. Si manejas, mide antes de salir.",
    ],
  },
  {
    id: "hiperglucemia",
    titulo: "Glucosa alta y cetonas",
    resumen: "Cuándo preocuparte y qué hacer arriba de 250 mg/dL.",
    para: "diabetes",
    puntos: [
      "Causas comunes: comida con más carbohidratos de lo habitual, olvidar el medicamento, estrés, infección o menos actividad.",
      "Toma agua sin azúcar y vuelve a medir en 2 horas. Si te sientes bien, una caminata de 10–15 minutos ayuda.",
      "Con insulina: si estás arriba de 250 dos veces seguidas, mide cetonas (en sangre u orina).",
      "Cetonas de 0.6 a 1.4 mmol/L: toma agua, aplica la corrección que te indicó tu médico y vuelve a medir en 2 horas.",
      "Cetonas de 1.5 mmol/L o más, vómito, dolor abdominal o respiración rápida: urgencias. Es riesgo de cetoacidosis.",
    ],
  },
  {
    id: "enfermedad",
    titulo: "Días de enfermedad",
    resumen: "Cómo cuidarte cuando tienes gripa, infección o vómito.",
    para: "diabetes",
    puntos: [
      "Mide tu glucosa cada 3–4 horas (cada 2 si usas insulina) y anota los valores.",
      "No suspendas la insulina basal aunque no comas; tu médico puede ajustar la dosis.",
      "Algunos medicamentos (metformina, iSGLT2, diuréticos) se pausan si hay vómito o deshidratación: pregúntale a tu médico antes.",
      "Toma líquidos seguido: agua, caldos; si no puedes comer, bebidas con algo de azúcar en sorbos.",
      "Busca atención si vomitas más de una vez, no toleras líquidos o la glucosa sigue arriba de 300.",
    ],
  },
  {
    id: "plato",
    titulo: "El método del plato y los carbohidratos",
    resumen: "La forma más sencilla de armar comidas que no disparen la glucosa.",
    para: "todos",
    puntos: [
      "Mitad del plato: verduras sin almidón (nopales, calabacita, brócoli, ensalada, chayote, jitomate).",
      "Un cuarto: proteína (pollo, pescado, huevo, frijoles, queso fresco, carne magra).",
      "Un cuarto: carbohidratos de calidad (tortilla de maíz, arroz integral, avena, papa con cáscara, fruta).",
      "Una porción de carbohidrato ≈ 15 g: 1 tortilla de maíz, ⅓ taza de arroz, 1 pieza de fruta mediana, ½ taza de frijoles.",
      "Come primero verduras y proteína y al final el carbohidrato: baja el pico de glucosa después de comer.",
      "Bebidas: agua natural o de sabor sin azúcar. Un refresco de 600 ml tiene ~63 g de azúcar.",
      "Usa «Analizar comida» para conocer los carbohidratos de tu plato con una foto.",
    ],
  },
  {
    id: "ejercicio",
    titulo: "Ejercicio y glucosa",
    resumen: "150 minutos a la semana y fuerza 2 días cambian tu control.",
    para: "todos",
    puntos: [
      "Meta: 150 minutos a la semana de actividad moderada (caminar rápido), sin pasar más de 2 días sin moverte.",
      "Suma 2–3 sesiones de fuerza (ligas, pesas, sentadillas): el músculo usa la glucosa y mejora la sensibilidad a la insulina.",
      "Caminar 10–15 minutos después de comer reduce el pico de glucosa.",
      "Con insulina o sulfonilureas: mide antes de ejercitarte. Si estás debajo de 100, come 15–30 g de carbohidrato antes.",
      "Si estás arriba de 250 con cetonas, no hagas ejercicio intenso hasta corregir.",
    ],
  },
  {
    id: "pies",
    titulo: "Cuidado de los pies",
    resumen: "Cinco minutos al día previenen úlceras.",
    para: "diabetes",
    puntos: [
      "Revisa tus pies todos los días (usa un espejo): heridas, ampollas, cambios de color, uñas enterradas.",
      "Lávalos con agua tibia (no caliente) y sécalos bien entre los dedos; humecta talones, no entre dedos.",
      "No camines descalzo, ni en casa. Usa calcetines sin costuras y zapato cómodo y cerrado.",
      "Corta las uñas en línea recta; callos y uñas enterradas, con podólogo.",
      "Cualquier herida que no mejora en 2 días: avisa a tu médico.",
    ],
  },
  {
    id: "insulina",
    titulo: "Insulina: aplicación y conservación",
    resumen: "Técnica, rotación y cómo guardarla.",
    para: "insulina",
    puntos: [
      "Rota los sitios de aplicación (abdomen, muslos, brazos, glúteos) y deja 2–3 cm entre piquetes para evitar bolitas de grasa.",
      "La insulina en uso dura 28 días a temperatura ambiente (menos de 30 °C); las de repuesto, en refrigerador, nunca congeladas.",
      "Insulina rápida: 10–15 minutos antes de comer (o según te indique tu médico).",
      "Registra cada dosis en la app: tu médico ajusta tus unidades viendo dosis y glucosas juntas.",
      "Nunca dupliques una dosis olvidada sin consultar.",
    ],
  },
  {
    id: "sensor",
    titulo: "Cómo aprovechar tu sensor",
    resumen: "Tiempo en rango, flechas de tendencia y cómo compartir tus datos.",
    para: "diabetes",
    puntos: [
      "El tiempo en rango (70–180) es la métrica principal: la meta es más de 70% del día, y debajo de 70 menos de 4%.",
      "Las flechas indican hacia dónde va tu glucosa: con flecha hacia abajo y menos de 100, come algo antes de que baje.",
      "Primero se corrigen las bajas, después las altas.",
      "Importa tus datos de LibreView o Dexcom Clarity cada semana en esta sección para que tu médico vea tu perfil completo.",
      "14 días de datos con al menos 70% de uso del sensor son suficientes para tomar decisiones.",
    ],
  },
  {
    id: "prevencion",
    titulo: "Prediabetes: cómo revertirla",
    resumen: "El programa que reduce 58% el riesgo de desarrollar diabetes.",
    para: "prediabetes",
    puntos: [
      "La prediabetes se puede revertir. El Programa de Prevención de Diabetes (DPP) redujo 58% los casos de diabetes en 3 años.",
      "Meta 1: bajar entre 5% y 7% de tu peso (si pesas 90 kg, son 4.5 a 6.3 kg).",
      "Meta 2: 150 minutos a la semana de actividad, como caminar rápido 30 minutos 5 días.",
      "Reduce bebidas azucaradas y harinas refinadas; aumenta fibra (verduras, leguminosas, avena).",
      "Duerme 7–8 horas: dormir poco aumenta la resistencia a la insulina.",
      "Revisa tu HbA1c y glucosa en ayuno al menos cada año (prediabetes: HbA1c 5.7–6.4%, ayuno 100–125 mg/dL).",
    ],
  },
  {
    id: "glp1",
    titulo: "GLP-1 y péptidos en diabetes",
    resumen: "Cómo funcionan semaglutida y tirzepatida y qué vigilar.",
    para: "todos",
    puntos: [
      "Ayudan a que el páncreas libere insulina cuando comes, reducen el apetito y protegen el corazón y el riñón.",
      "Se inician con dosis baja y se suben cada 4 semanas para reducir náusea.",
      "Come porciones pequeñas, despacio y evita grasas en exceso los días después de la aplicación.",
      "Si además usas insulina o sulfonilureas, el riesgo de glucosa baja aumenta: mide más seguido al iniciar.",
      "Dolor abdominal intenso y persistente (con o sin vómito) es motivo de consulta inmediata.",
    ],
  },
];
