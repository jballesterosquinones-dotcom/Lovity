// Módulo de marketing para EleviaMD Beta: integrante con rol Marketing y campañas ficticias (se puede volver a correr).
// Las claves coinciden con los utm de las visitas simuladas, así que las campañas ya muestran visitantes y cuentas.
// Uso: set -a; eval "$(cat .env.beta.local)"; set +a; node scripts/beta/sembrar-marketing.mjs
import pg from "pg";

const URL_BETA = process.env.BETA_SUPABASE_URL;
const SERVICIO = process.env.BETA_SERVICE_KEY;
if (!URL_BETA?.includes("moxbizadarwwoovzytze")) throw new Error("Solo corre contra la base beta");
const db = new pg.Client({ connectionString: `postgresql://postgres.moxbizadarwwoovzytze:${process.env.BETA_DB_PASSWORD}@aws-0-us-east-1.pooler.supabase.com:5432/postgres`, ssl: { rejectUnauthorized: false } });
await db.connect();
const q = (s, p) => db.query(s, p);

const CORREO = "marketing@beta.eleviamd.test";
const NOMBRE = "Camila Reyes Montaño";

async function usuario() {
  const { rows } = await q("select id from auth.users where email = $1", [CORREO]);
  if (rows[0]) return rows[0].id;
  const r = await fetch(`${URL_BETA}/auth/v1/admin/users`, {
    method: "POST",
    headers: { apikey: SERVICIO, Authorization: `Bearer ${SERVICIO}`, "Content-Type": "application/json" },
    body: JSON.stringify({ email: CORREO, password: "Beta-Marketing-2026", email_confirm: true, user_metadata: { full_name: NOMBRE } }),
  });
  if (!r.ok) throw new Error(`${CORREO}: ${await r.text()}`);
  return (await r.json()).id;
}

const uid = await usuario();
await q("insert into equipo (user_id, nombre, rol, activo) values ($1,$2,'marketing',true) on conflict (user_id) do update set rol = 'marketing', activo = true", [uid, NOMBRE]);
const { rows: dir } = await q("select e.user_id from equipo e join auth.users u on u.id = e.user_id where u.email = 'direccion@beta.eleviamd.test'");

const DIA = 86_400_000;
const f = (d) => new Date(Date.now() + d * DIA - 6 * 3600_000).toISOString().slice(0, 10);
const CAMPANAS = [
  { nombre: "Control de peso", clave: "control-peso", objetivo: "prospectos", linea: "peso", redes: ["meta"], segmento: "Mujeres y hombres de 35 a 55 años, nivel socioeconómico alto, interesados en salud y bienestar", geografia: ["Guadalajara", "Zapopan", "Ciudad de México"], presupuesto_diario: 1800, inicio: f(-75), fin: null, estado: "activa", brief: "Evaluación médica gratuita para iniciar un programa de control de peso guiado por médicos, con seguimiento desde la app. Tono cálido y aspiracional; sin fotos de antes y después ni promesas de kilos." },
  { nombre: "Péptidos", clave: "peptidos", objetivo: "suscripciones", linea: "bienestar", redes: ["google"], segmento: "Búsquedas de péptidos, longevidad y medicina preventiva", geografia: ["Todo México"], presupuesto_diario: 1200, inicio: f(-80), fin: null, estado: "activa", brief: "Búsqueda: personas que ya buscan péptidos. Mensaje: protocolos indicados por médicos certificados, con seguimiento. Nunca mencionar péptidos sin aprobación como producto de venta libre." },
  { nombre: "Lanzamiento", clave: "lanzamiento", objetivo: "reconocimiento", linea: "marca", redes: ["meta", "tiktok"], segmento: "Adultos de 28 a 50 años en ciudades principales, intereses en lujo, viajes y bienestar", geografia: ["Ciudad de México", "Monterrey", "San Pedro Garza García", "Guadalajara"], presupuesto_diario: 900, inicio: f(-110), fin: f(-50), estado: "terminada", brief: "Presentar EleviaMD como clínica digital de lujo. Video corto de marca y carrusel con los tres pilares: telemedicina, monitoreo y péptidos." },
  { nombre: "Diabetes Monterrey diciembre", clave: "diabetes-monterrey-diciembre", objetivo: "prospectos", linea: "diabetes", redes: ["meta", "google"], segmento: "Adultos de 40 a 65 años; familiares que cuidan a alguien con diabetes", geografia: ["Monterrey", "San Pedro Garza García"], presupuesto_diario: 1500, inicio: f(10), fin: f(45), estado: "revision", brief: "Programa de control de diabetes con médicos especializados y monitoreo de glucosa desde la app. Evitar preguntas directas sobre la condición del usuario (política de Meta)." },
  { nombre: "Bienestar y belleza Querétaro", clave: "bienestar-belleza-queretaro", objetivo: "suscripciones", linea: "bienestar", redes: ["tiktok", "meta"], segmento: "Mujeres de 28 a 45 años interesadas en cuidado de la piel y energía", geografia: ["Querétaro", "León"], presupuesto_diario: 600, inicio: null, fin: null, estado: "borrador", brief: "Plan Bienestar y belleza de $590 al mes. Contenido con creadoras locales (Spark Ads)." },
];
await q("delete from marketing_campanas where clave = any($1)", [CAMPANAS.map((c) => c.clave)]);
for (const c of CAMPANAS) {
  const { rows } = await q(
    "insert into marketing_campanas (nombre, clave, objetivo, linea, redes, segmento, geografia, presupuesto_diario, inicio, fin, estado, brief, autor, creado) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13, now() - interval '1 day' * $14) returning id",
    [c.nombre, c.clave, c.objetivo, c.linea, c.redes, c.segmento, c.geografia, c.presupuesto_diario, c.inicio, c.fin, c.estado, c.brief, uid, c.inicio ? 5 : 1],
  );
  // El activador de aprobación usa la sesión; aquí se registra a Dirección como quien aprobó.
  if (["activa", "terminada"].includes(c.estado) && dir[0]) await q("update marketing_campanas set aprobada_por = $1, aprobada_en = ($2::date - 3)::timestamptz where id = $3", [dir[0].user_id, c.inicio, rows[0].id]);
}
console.log(`marketing listo: ${CORREO} y ${CAMPANAS.length} campañas`);

// ---------------------------------------------------------------- Fase 1: gasto, origen de solicitudes y suscriptores de pauta
let semilla = 2610;
const azar = () => {
  semilla = (semilla + 0x6d2b79f5) | 0;
  let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const entre = (a, b) => a + azar() * (b - a);
const uno = (a) => a[Math.floor(azar() * a.length)];
const r2 = (n) => Math.round(n * 100) / 100;

// Gasto diario de las campañas que ya corrieron, repartido entre sus redes (CPM ~ $60–90 MXN, CTR 1–2.2 %).
const { rows: corridas } = await q("select id, clave, redes, presupuesto_diario, inicio, coalesce(fin, $1::date) as fin from marketing_campanas where estado in ('activa', 'pausada', 'terminada') and inicio is not null", [f(0)]);
await q("delete from marketing_gasto where campana_id = any($1)", [corridas.map((c) => c.id)]);
let filasGasto = 0;
for (const c of corridas) {
  for (let d = new Date(c.inicio); d <= new Date(c.fin); d.setUTCDate(d.getUTCDate() + 1)) {
    for (const red of c.redes) {
      const gasto = r2((Number(c.presupuesto_diario) / c.redes.length) * entre(0.78, 1.04));
      const impresiones = Math.round((gasto / entre(60, 90)) * 1000);
      await q("insert into marketing_gasto (fecha, campana_id, red, gasto, impresiones, clics, fuente, autor) values ($1,$2,$3,$4,$5,$6,'api',$7)", [d.toISOString().slice(0, 10), c.id, red, gasto, impresiones, Math.round(impresiones * entre(0.01, 0.022)), uid]);
      filasGasto++;
    }
  }
}

// Solicitudes de la landing: "¿cómo nos conociste?" y, para parte de ellas, el enlace de la campaña de esa red que corría ese día.
const ventana = Object.fromEntries(corridas.map((c) => [c.clave, [Date.parse(c.inicio), Date.parse(c.fin) + DIA]]));
const enVentana = (clave, t) => ventana[clave] && t >= ventana[clave][0] && t <= ventana[clave][1];
const CAMPANAS_DE = { meta: ["control-peso", "lanzamiento"], google: ["peptidos"], tiktok: ["lanzamiento"] };
const { rows: leads } = await q("select id, created_at from leads where profile = 'paciente'");
for (const l of leads) {
  const resp = uno(["meta", "meta", "meta", "google", "google", "tiktok", "recomendacion", "recomendacion", "medico", "whatsapp", "otro", null]);
  const clave = (CAMPANAS_DE[resp] ?? []).find((k) => enVentana(k, Date.parse(l.created_at)));
  const origen = {};
  if (clave && azar() < 0.8) {
    const toque = { utm_source: resp, utm_medium: "pauta", utm_campaign: clave, fecha: new Date(l.created_at).toISOString() };
    Object.assign(origen, { visitante: `beta-${l.id.slice(0, 8)}`, primero: toque, ultimo: toque });
  }
  await q("update leads set como_nos_conociste = $2, origen = $3, acepta_publicidad = $4 where id = $1", [l.id, resp, origen, azar() < 0.55]);
}

// Suscriptores que llegaron por pauta: una visita con campaña poco antes de su primer pago (marcada para poder rehacerla).
await q("delete from eventos_uso where referente = 'semilla-marketing'");
const { rows: primeros } = await q(`
  select distinct on (s.paciente_id) s.paciente_id, s.plan, s.pagado_en,
    (select e.visitante from eventos_uso e where e.usuario = s.paciente_id limit 1) as visitante
  from suscripciones s where s.pagado_en is not null order by s.paciente_id, s.pagado_en`);
let atribuidos = 0;
for (const p of primeros) {
  if (!p.visitante || azar() > 0.5) continue;
  const cuando = Date.parse(p.pagado_en) - entre(1, 12) * DIA;
  const opciones = (p.plan === "control" ? ["control-peso", "lanzamiento"] : p.plan === "bienestar" ? ["peptidos", "lanzamiento"] : ["lanzamiento", "peptidos"]).filter((k) => enVentana(k, cuando));
  if (!opciones.length) continue;
  const clave = opciones[0];
  const fuente = clave === "control-peso" ? "meta" : clave === "peptidos" ? "google" : uno(["meta", "tiktok"]);
  await q("insert into eventos_uso (creado, visitante, sesion, tipo, area, ruta, referente, utm, dispositivo) values ($1,$2,$3,'vista','landing','/','semilla-marketing',$4,$5)", [new Date(cuando).toISOString(), p.visitante, `mkt-${p.visitante.slice(0, 20)}`, `${fuente} / pauta / ${clave}`, uno(["movil", "movil", "escritorio"])]);
  atribuidos++;
}

await q(
  `update marketing_legal set razon_social = 'EleviaMD Salud Digital, S.A. de C.V. (ficticio)', medico_responsable = 'Dra. Mariana Ríos Delgado', cedula = '10482735',
   institucion = 'Universidad de Guadalajara', permiso_publicidad = 'BETA-2633-0001 (ficticio)', aviso_publicidad = '' where id`,
);
// ---------------------------------------------------------------- Público de cada campaña (cuestionario)
const PUBLICOS = {
  "control-peso": { edad: [32, 55], genero: "todos", nse: ["A/B (alto)", "C+ (medio alto)"], estilo: ["Ejecutivos y profesionistas", "Emprendedores y dueños de negocio"], intereses: ["Bienestar y spa", "Nutrición y cocina saludable", "Tecnología y relojes inteligentes"], motivacion: ["Controlar su peso", "Energía y rendimiento"], etapa: "Ya intentó dietas o programas sin éxito", barreras: ["Falta de tiempo", "Malas experiencias previas"], zonas: "Providencia, Puerta de Hierro, Valle Real, Andares", tono: "Elegante y sereno", formatos: ["imagen", "carrusel"], notas: "Destacar consultas por video sin salir de la oficina." },
  peptidos: { edad: [38, 65], genero: "todos", nse: ["A/B (alto)"], estilo: ["Ejecutivos y profesionistas", "Viajeros frecuentes"], intereses: ["Longevidad y medicina preventiva", "Golf, pádel y tenis", "Viajes de lujo"], motivacion: ["Longevidad", "Prevención y chequeos", "Energía y rendimiento"], etapa: "Está sano y quiere mantenerse así", barreras: ["Desconfianza en la telemedicina"], zonas: "Polanco, Lomas, Santa Fe, Interlomas", tono: "Científico y experto", formatos: ["imagen"], notas: "" },
  lanzamiento: { edad: [28, 60], genero: "todos", nse: ["A/B (alto)", "C+ (medio alto)"], estilo: ["Ejecutivos y profesionistas", "Mamás y papás con hijos"], intereses: ["Bienestar y spa", "Longevidad y medicina preventiva"], motivacion: ["Prevención y chequeos", "Controlar su peso"], etapa: "", barreras: ["Desconfianza en la telemedicina", "Precio"], zonas: "", tono: "Elegante y sereno", formatos: ["imagen", "video"], notas: "Presentar la marca EleviaMD." },
  "diabetes-monterrey-diciembre": { edad: [40, 68], genero: "todos", nse: ["A/B (alto)", "C+ (medio alto)"], estilo: ["Emprendedores y dueños de negocio", "Adultos mayores activos"], intereses: ["Nutrición y cocina saludable", "Golf, pádel y tenis"], motivacion: ["Vivir con diabetes o prediabetes"], etapa: "Tiene diagnóstico y busca acompañamiento", barreras: ["Falta de tiempo", "Miedo a los medicamentos"], zonas: "San Pedro Garza García, Cumbres, Carretera Nacional", tono: "Cercano y cálido", formatos: ["imagen", "carrusel"], notas: "Temporada de fiestas de diciembre." },
  "bienestar-belleza-queretaro": { edad: [28, 45], genero: "mujeres", nse: ["A/B (alto)", "C+ (medio alto)"], estilo: ["Ejecutivos y profesionistas", "Deportistas y vida activa"], intereses: ["Moda y belleza", "Fitness y gimnasio", "Bienestar y spa"], motivacion: ["Piel, cabello y belleza", "Sueño y estrés"], etapa: "Aún no ha buscado ayuda", barreras: ["Precio", "Falta de tiempo"], zonas: "Juriquilla, El Campanario, Centro Sur", tono: "Energético y motivador", formatos: ["video", "imagen"], notas: "" },
};
for (const [clave, a] of Object.entries(PUBLICOS)) await q("update marketing_campanas set audiencia = $2 where clave = $1", [clave, JSON.stringify(a)]);

// ---------------------------------------------------------------- Fase 2: piezas de ejemplo del estudio creativo (sin imagen)
const idDe = Object.fromEntries((await q("select id, clave from marketing_campanas")).rows.map((r) => [r.clave, r.id]));
await q("delete from marketing_piezas where campana_id = any($1)", [Object.values(idDe)]);
const PIEZAS = [
  ["control-peso", "meta", "4:5", "Autoridad médica", "Tu programa, guiado por especialistas", "Control de peso con médicos certificados, consultas en línea y seguimiento desde la app. Evaluación médica inicial gratuita.", "Agenda tu evaluación", "Consultorio elegante con luz natural, mármol marfil, lino y una orquídea; acentos burdeos y dorado.", "aprobada", []],
  ["control-peso", "meta", "9:16", "Comodidad", "Tu médico, donde estés", "Consultas por videollamada y un plan que se ajusta contigo, sin salas de espera.", "Conoce el programa", "Escritorio de lujo junto a una ventana, taza de té, cuaderno de piel burdeos y luz de mañana.", "borrador", []],
  ["control-peso", "meta", "1:1", "Urgencia", "¿Tienes diabetes? Bájala ya", "Baja 10 kilos en 30 días con nuestro tratamiento garantizado.", "Empieza hoy", "Báscula dorada sobre mármol.", "borrador", [
    { nivel: "bloquea", regla: "Le habla a la persona de su condición de salud (política de Meta)", fragmento: "tienes diabetes" },
    { nivel: "bloquea", regla: "Promesa de curación o resultado garantizado", fragmento: "garantizado" },
    { nivel: "bloquea", regla: "Promesa de kilos o tiempos", fragmento: "baja 10 kilos" },
  ]],
  ["peptidos", "google", "16:9", "Prevención", "Medicina preventiva de autor", "Chequeo integral y un plan personalizado con médicos especialistas. Desde $4,500 al mes.", "Agenda tu valoración", "Sala de consulta minimalista con paneles de madera clara, plantas y luz cálida.", "aprobada", []],
  ["diabetes-monterrey-diciembre", "meta", "4:5", "Acompañamiento", "Acompañamiento para vivir mejor con diabetes tipo 2", "Programa supervisado por endocrinólogos, con monitoreo desde la app y consultas en línea en Monterrey.", "Solicita información", "Mesa de mármol con jarra de agua, limones y una libreta; luz de tarde en tonos dorados.", "borrador", []],
];
for (const [clave, red, formato, angulo, titular, texto, llamado, escena, estado, verificacion] of PIEZAS) {
  if (!idDe[clave]) continue;
  await q(
    "insert into marketing_piezas (campana_id, red, formato, angulo, titular, texto, llamado, escena, estado, verificacion, modelo, autor, aprobada_por, aprobada_en) values ($1,$2,$3,$4,$5,$6,$7,$8,'borrador',$9,'gemini-3.1-flash-lite',$10,null,null) returning id",
    [idDe[clave], red, formato, angulo, titular, texto, llamado, escena, JSON.stringify(verificacion), uid],
  ).then(({ rows }) => estado === "aprobada" && q("update marketing_piezas set estado = 'aprobada', aprobada_por = $2, aprobada_en = now() where id = $1", [rows[0].id, uid]));
}

// Un carrusel y un guion de reel de ejemplo.
const EXTRA = [
  ["control-peso", "meta", "4:5", "carrusel", "aprobada", "Cómo funciona tu programa", "Cuatro pasos, guiados por médicos especialistas y sin salir de la oficina. Evaluación médica inicial gratuita.", "Agenda tu evaluación",
    { diapositivas: [{ titular: "Tu programa empieza con una consulta", texto: "Evaluación médica inicial gratuita, por videollamada." }, { titular: "Un plan hecho para ti", texto: "Especialistas diseñan tu plan de alimentación y actividad." }, { titular: "Seguimiento desde la app", texto: "Tu médico ve tu avance y ajusta el plan contigo." }, { titular: "Siempre acompañado", texto: "Consultas en línea cuando las necesites." }] }],
  ["bienestar-belleza-queretaro", "tiktok", "9:16", "video", "borrador", "Tu rutina de bienestar, guiada por médicos", "Bienestar y belleza con especialistas, desde tu celular. $590 al mes.", "Conoce el plan",
    { guion: [{ segundos: "0–2 s", escena: "Mano que abre una agenda de piel burdeos sobre una mesa de mármol con luz de mañana.", en_pantalla: "Tu bienestar, con médicos", voz: "¿Y si tu rutina de bienestar la guiara un especialista?" }, { segundos: "2–8 s", escena: "Celular con la app de EleviaMD mostrando una videollamada con una médica con bata.", en_pantalla: "Consulta desde tu celular", voz: "En EleviaMD consultas por video, sin salas de espera." }, { segundos: "8–15 s", escena: "Bodegón: té, toalla de lino, planta y luz dorada.", en_pantalla: "Un plan para tu piel, tu sueño y tu energía", voz: "Tu médico arma un plan para tu piel, tu descanso y tu energía." }, { segundos: "15–20 s", escena: "Logotipo de EleviaMD sobre fondo burdeos.", en_pantalla: "Desde $590 al mes", voz: "Bienestar y belleza, desde 590 pesos al mes." }] }],
];
for (const [clave, red, formato, tipo, estado, titular, texto, llamado, contenido] of EXTRA) {
  if (!idDe[clave]) continue;
  const verificacion = tipo === "video" ? [{ nivel: "advierte", regla: "Al grabar o editar el video, revisa que las tomas y el audio sigan el guion aprobado", fragmento: "" }] : [];
  const { rows } = await q(
    "insert into marketing_piezas (campana_id, red, formato, tipo, angulo, titular, texto, llamado, escena, contenido, verificacion, modelo, autor) values ($1,$2,$3,$4,'Acompañamiento',$5,$6,$7,'Mesa de mármol marfil con luz natural, lino y una orquídea; acentos burdeos y dorado.',$8,$9,'gemini-3.6-flash',$10) returning id",
    [idDe[clave], red, formato, tipo, titular, texto, llamado, JSON.stringify(contenido), JSON.stringify(verificacion), uid],
  );
  if (estado === "aprobada") await q("update marketing_piezas set estado = 'aprobada', aprobada_por = $2, aprobada_en = now() where id = $1", [rows[0].id, uid]);
}

console.log(`gasto: ${filasGasto} registros · solicitudes con origen: ${leads.length} · suscriptores atribuidos: ${atribuidos}`);

await db.end();
