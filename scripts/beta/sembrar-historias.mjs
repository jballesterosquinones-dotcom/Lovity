// Historias clínicas ficticias para EleviaMD Beta (se puede volver a correr: borra y vuelve a crear).
// Uso: set -a; eval "$(cat .env.beta.local)"; set +a; node scripts/beta/sembrar-historias.mjs
import pg from "pg";

if (!process.env.BETA_SUPABASE_URL?.includes("moxbizadarwwoovzytze")) throw new Error("Solo corre contra la base beta");
const db = new pg.Client({ connectionString: `postgresql://postgres.moxbizadarwwoovzytze:${process.env.BETA_DB_PASSWORD}@aws-0-us-east-1.pooler.supabase.com:5432/postgres`, ssl: { rejectUnauthorized: false } });
await db.connect();
const q = (s, p) => db.query(s, p);

let semilla = 4410;
const azar = () => {
  semilla = (semilla + 0x6d2b79f5) | 0;
  let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const uno = (a) => a[Math.floor(azar() * a.length)];
const si = (p) => azar() < p;
const ent = (a, b) => Math.floor(a + azar() * (b - a + 1));

const MAPA = { diabetes: "Diabetes tipo 2", prediabetes: "Prediabetes / resistencia a la insulina", hipertension: "Presión alta", colesterol: "Colesterol o triglicéridos altos", tiroides: "Hipotiroidismo o hipertiroidismo" };
const MOTIVO = { control: ["Bajar de peso", "Diabetes"], integral: ["Energía y longevidad", "Prevención y chequeo general"], bienestar: ["Piel y estética", "Energía y longevidad"] };

function interrogatorio(p, plan, completo) {
  const perfil = p.perfil;
  const mujer = perfil.sexo === "F";
  const cond = perfil.condiciones ?? [];
  const r = {
    ficha: { nombre: p.nombre, nacimiento: perfil.fechaNacimiento, sexo: mujer ? "Mujer" : "Hombre", estado_civil: uno(["Casado(a)", "Soltero(a)", "Unión libre", "Divorciado(a)"]), escolaridad: uno(["Licenciatura", "Posgrado", "Preparatoria"]), ocupacion: uno(["Contadora", "Ingeniero", "Empresario(a)", "Docente", "Abogada", "Gerente comercial", "Arquitecto"]), residencia: uno(["Guadalajara", "Zapopan", "Ciudad de México", "Monterrey"]), originario: uno(["Guadalajara", "Ciudad de México", "León", "Morelia"]), etnia: { respuesta: "no" }, sangre: uno(["O+", "A+", "B+", "O+", "No lo sé"]), seguro: [uno(["IMSS", "Seguro de gastos médicos privado", "ISSSTE"])], emergencia: [{ nombre: uno(["Luis", "Ana", "Carlos", "Mónica"]) + " " + p.nombre.split(" ")[1], parentesco: uno(["Esposo(a)", "Hermano(a)", "Madre"]), telefono: `33${ent(10000000, 99999999)}` }] },
    motivo: {
      motivos: [...(MOTIVO[plan] ?? ["Prevención y chequeo general"]), ...(cond.includes("hipertension") ? ["Presión alta"] : [])],
      descripcion: plan === "control" ? "Subí unos 15 kg en los últimos 5 años, sobre todo después de la pandemia. Me diagnosticaron azúcar alta en un chequeo de la empresa y quiero controlarla antes de que empeore." : plan === "integral" ? "Me siento cansado(a) por las tardes, duermo mal y quiero un programa preventivo para envejecer mejor." : "Quiero mejorar mi piel y mi energía; noto más cansancio y piel opaca.",
      tratamientos_previos: plan === "control" ? "Dieta keto por 3 meses (bajé 6 kg y los recuperé). Metformina desde hace un año." : "Suplementos por mi cuenta (colágeno, vitamina D).",
      objetivo: plan === "control" ? "Bajar 10 kg y tener la HbA1c en meta." : "Tener más energía y dormir mejor.",
      peso_max: Math.round(perfil.pesoKg + ent(2, 8)),
    },
    heredofamiliares: {
      familia: { Diabetes: cond.includes("diabetes") || cond.includes("prediabetes") ? ["Madre", "Abuelos"] : si(0.4) ? ["Abuelos"] : [], "Presión alta": si(0.6) ? ["Padre"] : [], "Infarto o enfermedad del corazón": si(0.3) ? ["Abuelos"] : [], Obesidad: si(0.5) ? ["Madre", "Hermanos"] : [], Cáncer: si(0.25) ? ["Abuelos"] : [] },
      muerte_temprana: { respuesta: si(0.15) ? "si" : "no", detalle: "Abuelo paterno, infarto a los 52" },
    },
    patologicos: {
      enfermedades: cond.map((c) => MAPA[c]).filter(Boolean).length ? cond.map((c) => MAPA[c]).filter(Boolean) : ["Ninguno"],
      enfermedades_detalle: cond.includes("diabetes") ? "Diabetes diagnosticada hace 3 años en chequeo laboral." : "",
      medicamentos: cond.includes("diabetes") ? [{ nombre: "Metformina", dosis: "850 mg", frecuencia: "cada 12 horas" }] : cond.includes("hipertension") ? [{ nombre: "Losartán", dosis: "50 mg", frecuencia: "cada 24 horas" }] : [],
      suplementos: uno(["Vitamina D", "Omega 3", "Ninguno", "Magnesio"]),
      alergia_medicamentos: si(0.15) ? { respuesta: "si", detalle: "Penicilina: ronchas" } : { respuesta: "no" },
      alergia_otras: { respuesta: "no" },
      cirugias: si(0.5) ? [{ cirugia: uno(["Apendicectomía", "Cesárea", "Colecistectomía", "Rinoplastia"]), anio: ent(2005, 2022) }] : [],
      hospitalizaciones: [],
      traumatismos: { respuesta: "no" },
      transfusiones: { respuesta: "no" },
      infecciosas: ["COVID-19"],
    },
    no_patologicos: {
      tabaco: uno(["Nunca", "Nunca", "Lo dejé"]),
      alcohol: uno(["Ocasional (menos de 1 vez por semana)", "1 a 3 veces por semana", "No tomo"]),
      sustancias: { respuesta: "no" },
      actividad: plan === "control" ? "Menos de 150 min a la semana" : uno(["150 min o más a la semana", "Entreno fuerza y cardio regularmente"]),
      alimentacion: "Como de todo",
      comidas: uno(["3", "4–5"]),
      bebidas: plan === "control" ? uno(["1 al día", "Ocasional"]) : "Nunca",
      sueno: uno(["5–6", "7–8"]),
      ronquido: { respuesta: plan === "control" && si(0.5) ? "si" : "no", detalle: "Mi pareja dice que ronco fuerte" },
      estres: uno(["Moderado", "Alto"]),
      vacunas: ["COVID-19", "Influenza (último año)"],
      vivienda: ["Agua potable", "Drenaje", "Electricidad"],
    },
    sistemas: {
      general: plan === "control" ? ["Cansancio", "Mucha hambre"] : ["Cansancio"],
      endocrino: cond.includes("diabetes") ? ["Mucha sed", "Orinar muy seguido"] : [],
      digestivo: si(0.4) ? ["Agruras o reflujo"] : [],
      neurologico: cond.includes("diabetes") && si(0.4) ? ["Hormigueo o ardor en pies o manos"] : [],
      musculo: si(0.3) ? ["Dolor de articulaciones"] : [],
      animo: si(0.4) ? ["Ansiedad o nervios"] : [],
    },
  };
  if (mujer) r.gineco = { menarca: ent(11, 14), ciclos: Number(perfil.fechaNacimiento.slice(0, 4)) < 1974 ? "Ya no menstrúo (menopausia)" : "Regulares", menopausia_edad: 50, embarazos: [{ gestas: ent(0, 3), partos: ent(0, 2), cesareas: ent(0, 1), abortos: 0 }], diabetes_gestacional: { respuesta: "no" }, embarazo_actual: "No", anticonceptivo: uno(["Ninguno", "DIU", "Salpingoclasia o vasectomía de la pareja"]), terapia_hormonal: { respuesta: "no" } };
  if (!completo) {
    delete r.sistemas;
    delete r.no_patologicos;
    delete r.gineco;
  }
  return r;
}

function medico(p, plan) {
  const perfil = p.perfil;
  const cond = perfil.condiciones ?? [];
  const cintura = Math.round(perfil.pesoKg * (perfil.sexo === "M" ? 1.02 : 0.95));
  const dx = [];
  if (cond.includes("diabetes")) dx.push({ diagnostico: "Diabetes mellitus tipo 2 sin complicaciones", cie10: "E11.9" });
  if (cond.includes("prediabetes")) dx.push({ diagnostico: "Prediabetes (glucosa alterada en ayuno)", cie10: "R73.0" });
  const imc = perfil.pesoKg / (perfil.estaturaCm / 100) ** 2;
  if (imc >= 30) dx.push({ diagnostico: "Obesidad", cie10: "E66.9" });
  else if (imc >= 25) dx.push({ diagnostico: "Sobrepeso", cie10: "E66.3" });
  if (cond.includes("hipertension")) dx.push({ diagnostico: "Hipertensión arterial esencial", cie10: "I10" });
  if (cond.includes("colesterol")) dx.push({ diagnostico: "Dislipidemia mixta", cie10: "E78.2" });
  if (!dx.length) dx.push({ diagnostico: "Persona sana en chequeo preventivo", cie10: "Z00.0" });
  return {
    exploracion: { ta_sis: ent(116, 138), ta_dia: ent(72, 88), fc: ent(64, 84), fr: ent(14, 18), temp: 36.4, sato2: ent(96, 99), glucosa_capilar: cond.includes("diabetes") ? ent(118, 160) : ent(88, 108), peso: perfil.pesoKg, talla: perfil.estaturaCm, cintura, cadera: cintura + ent(4, 12), habitus: "Edad aparente igual a la cronológica, consciente, orientado(a), cooperador(a), marcha normal.", cabeza: { estado: "Normal" }, torax: { estado: "Normal" }, abdomen: { estado: imc >= 30 ? "Anormal" : "Normal", detalle: "Abdomen globoso por panículo adiposo, sin dolor ni visceromegalias" }, extremidades: { estado: "Normal" }, piel_exp: { estado: cond.includes("diabetes") || cond.includes("prediabetes") ? "Anormal" : "Normal", detalle: "Acantosis nigricans en cuello y axilas" }, neuro: { estado: "Normal", detalle: "" }, genitales: { estado: "No explorado" } },
    estudios: { laboratorio: "Ver laboratorios capturados en la app (HbA1c, perfil de lípidos, función hepática y renal)." },
    diagnostico: { diagnosticos: dx },
    pronostico: { vida: "Bueno", funcion: "Bueno", comentario: "Favorable con apego al plan." },
    plan: { tratamiento: plan === "control" ? "Plan de alimentación hipocalórico alto en proteína, 150 min/sem de actividad, metformina 850 mg c/12 h, inicio de GLP-1 con escalamiento mensual (ver Indicaciones)." : "Plan preventivo: alimentación mediterránea, fuerza 3 días/sem, higiene de sueño, protocolo de péptidos (ver Indicaciones).", estudios_solicitados: "HbA1c, perfil de lípidos, ALT/AST, creatinina, microalbuminuria en 3 meses.", seguimiento: "1 mes" },
  };
}

await q("alter table historias_clinicas disable trigger historia_protegida");
await q("delete from historias_clinicas");
const { rows } = await q(`select u.id, u.email, e.perfil, s.plan, a.medico_id, m.nombre medico, m.cedula, m.especialidad, u.created_at
  from asignaciones a join auth.users u on u.id = a.paciente_id join expedientes e on e.user_id = u.id join medicos m on m.user_id = a.medico_id
  left join suscripciones s on s.paciente_id = u.id and s.estado = 'activa'
  where a.estado = 'activa' and e.perfil is not null`);
let n = { firmada: 0, enviada: 0, borrador: 0 };
for (const p of rows) {
  p.nombre = (await q("select nombre from crm_contactos where user_id = $1 limit 1", [p.id])).rows[0]?.nombre ?? p.perfil.nombre;
  const demo = p.email.endsWith("@beta.eleviamd.test") ? p.email.split("@")[0].replace("paciente.", "") : null;
  const estado = demo === "control" ? "firmada" : demo === "integral" ? "enviada" : demo === "bienestar" ? "borrador" : demo === "freemium" ? null : pesoEstado();
  if (!estado) continue;
  const alta = new Date(p.created_at).getTime();
  const enviada = new Date(alta + ent(1, 2) * 86_400_000).toISOString();
  const firmada = new Date(alta + ent(3, 5) * 86_400_000).toISOString();
  await q(
    `insert into historias_clinicas (paciente_id, interrogatorio, medico, estado, paciente_actualizado, enviada_en, medico_id, medico_actualizado, firmada_en, firma, creado) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
    [p.id, interrogatorio(p, p.plan, estado !== "borrador"), estado === "firmada" ? medico(p, p.plan) : {}, estado, enviada, estado === "borrador" ? null : enviada, estado === "firmada" ? p.medico_id : null, estado === "firmada" ? firmada : null, estado === "firmada" ? firmada : null, estado === "firmada" ? { nombre: p.medico, cedula: p.cedula, especialidad: p.especialidad } : null, new Date(alta).toISOString()],
  );
  n[estado]++;
}
function pesoEstado() {
  const x = azar();
  return x < 0.55 ? "firmada" : x < 0.75 ? "enviada" : x < 0.9 ? "borrador" : null;
}
await q("alter table historias_clinicas enable trigger historia_protegida");
console.log(n);
await db.end();
