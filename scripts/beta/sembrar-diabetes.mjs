// Carga datos ficticios del programa de diabetes en EleviaMD Beta (se puede volver a correr: borra y vuelve a crear).
// Uso: set -a; eval "$(cat .env.beta.local)"; set +a; node scripts/beta/sembrar-diabetes.mjs
import pg from "pg";

if (!process.env.BETA_SUPABASE_URL?.includes("moxbizadarwwoovzytze")) throw new Error("Solo corre contra la base beta");
const db = new pg.Client({ connectionString: `postgresql://postgres.moxbizadarwwoovzytze:${process.env.BETA_DB_PASSWORD}@aws-0-us-east-1.pooler.supabase.com:5432/postgres`, ssl: { rejectUnauthorized: false } });
await db.connect();
const q = (s, p) => db.query(s, p);

let semilla = 7719;
const azar = () => {
  semilla = (semilla + 0x6d2b79f5) | 0;
  let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const entre = (a, b) => a + azar() * (b - a);
const ent = (a, b) => Math.floor(entre(a, b + 1));
const si = (p) => azar() < p;
const gauss = () => Math.sqrt(-2 * Math.log(azar() || 1e-9)) * Math.cos(2 * Math.PI * azar());
const DIA = 86_400_000;
const AHORA = Date.now();
const HOY = new Date(AHORA - 6 * 3600_000).toISOString().slice(0, 10);
const sumarDias = (f, n) => new Date(Date.parse(`${f}T12:00:00Z`) + n * DIA).toISOString().slice(0, 10);
const local = (fecha, hora) => Date.parse(`${fecha}T00:00:00-06:00`) + hora * 3600_000;

async function insertar(tabla, filas) {
  for (let i = 0; i < filas.length; i += 800) {
    const lote = filas.slice(i, i + 800);
    const cols = Object.keys(lote[0]);
    const vals = [];
    const marcas = lote.map((f, j) => `(${cols.map((c, k) => (vals.push(f[c]), `$${j * cols.length + k + 1}`)).join(",")})`);
    await q(`insert into ${tabla} (${cols.join(",")}) values ${marcas.join(",")} on conflict do nothing`, vals);
  }
}

const { rows: candidatos } = await q(`
  select u.id, u.email, s.plan, e.perfil, a.medico_id,
    (select (m->>'valor')::numeric from jsonb_array_elements(e.mediciones) m where m->>'clave' = 'hba1c' order by m->>'fecha' desc limit 1) hba1c
  from suscripciones s join auth.users u on u.id = s.paciente_id join expedientes e on e.user_id = s.paciente_id
  left join asignaciones a on a.paciente_id = s.paciente_id and a.estado = 'activa'
  where s.estado = 'activa' and s.plan in ('control', 'integral') and e.perfil is not null`);

await q("delete from diabetes_registros; delete from diabetes_chequeos; delete from diabetes_perfil;");

const TIPO1 = ["oscar.rodriguez@correo.test", "lorena.lopez@correo.test"];
const SENSOR = { "paciente.control@beta.eleviamd.test": "libre", "oscar.rodriguez@correo.test": "dexcom", "lorena.lopez@correo.test": "dexcom", "ximena.rodriguez@correo.test": "libre", "laura.perez@correo.test": "libre" };

let perfiles = 0;
let lecturas = 0;
for (const c of candidatos) {
  const cond = c.perfil.condiciones ?? [];
  let tipo = TIPO1.includes(c.email) ? "tipo1" : cond.includes("diabetes") ? "tipo2" : cond.includes("prediabetes") ? "prediabetes" : null;
  if (c.email === "paciente.integral@beta.eleviamd.test") tipo = "prediabetes";
  if (!tipo) continue;
  const edad = new Date().getFullYear() - Number(c.perfil.fechaNacimiento.slice(0, 4));
  const dispositivo = SENSOR[c.email] ?? (tipo === "prediabetes" ? (si(0.6) ? "glucometro" : "ninguno") : "glucometro");
  const tratamientos =
    tipo === "tipo1" ? ["insulina_basal", "insulina_rapida"] : tipo === "tipo2" ? ["estilo_vida", "metformina", ...(si(0.7) ? ["glp1"] : []), ...(si(0.25) ? ["insulina_basal"] : []), ...(si(0.2) ? ["isglt2"] : [])] : ["estilo_vida", ...(si(0.3) ? ["metformina"] : [])];
  // Metas: estándar ADA; el médico las flexibiliza en mayores de 60 o con hipoglucemias.
  const pre = tipo === "prediabetes";
  const flexible = !pre && edad >= 60;
  const metas = pre ? { meta_min: 70, meta_max: 140, meta_ayuno_max: 100, meta_post_max: 140, meta_hba1c: 5.7 } : { meta_min: 70, meta_max: 180, meta_ayuno_max: flexible ? 150 : 130, meta_post_max: 180, meta_hba1c: flexible ? 7.5 : 7 };
  const porMedico = flexible || tipo === "tipo1" || si(0.3);
  await q(
    `insert into diabetes_perfil (user_id, tipo, diagnostico, tratamientos, dispositivo, meta_min, meta_max, meta_ayuno_max, meta_post_max, meta_hba1c, metas_por, metas_nota, actualizado)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12, now() - interval '20 days')`,
    [c.id, tipo, tipo === "tipo1" ? ent(1998, 2015) : tipo === "tipo2" ? ent(2012, 2025) : 2026, tratamientos, dispositivo, metas.meta_min, metas.meta_max, metas.meta_ayuno_max, metas.meta_post_max, metas.meta_hba1c, porMedico ? c.medico_id : null, flexible ? "Meta más flexible por edad para evitar hipoglucemias." : tipo === "tipo1" ? "Prioridad: reducir las bajas nocturnas." : ""],
  );
  perfiles++;
  if (dispositivo === "ninguno") continue;

  // Nivel de glucosa: promedio coherente con su HbA1c y mejora gradual en el último mes (tratamiento funcionando).
  const a1c = Number(c.hba1c ?? (pre ? 5.9 : 7.4));
  const promedioBase = (a1c - 3.31) / 0.02392;
  const filas = [];
  if (SENSOR[c.email]) {
    // Sensor: una lectura cada 15 min durante 30 días.
    let deriva = 0;
    for (let d = 30; d >= 0; d--) {
      const fecha = sumarDias(HOY, -d);
      const mejora = (d / 30) * (tipo === "tipo1" ? 8 : 18);
      const comidas = [entre(7.5, 9), entre(13.5, 15.5), entre(19.5, 21.5)];
      const tamaño = comidas.map(() => (tipo === "tipo1" ? entre(60, 150) : entre(45, 110)));
      const hipoNocturna = tipo === "tipo1" && si(0.3) ? entre(2, 4.5) : null;
      const hipoTarde = tipo === "tipo1" && si(0.15) ? entre(16, 18) : null;
      const hipoEjercicio = tipo !== "tipo1" && c.email.startsWith("paciente.control") && (d === 3 || d === 9) ? 18.5 : null;
      for (let m = 0; m < 96; m++) {
        const h = m / 4;
        const t = local(fecha, h);
        if (t > AHORA) break;
        deriva = deriva * 0.95 + gauss() * (tipo === "tipo1" ? 9 : 5);
        let v = promedioBase - (tipo === "tipo1" ? 38 : 30) + mejora + deriva;
        if (h >= 4 && h <= 8) v += 18 * Math.sin(((h - 4) / 4) * Math.PI); // fenómeno del alba
        comidas.forEach((ini, k) => {
          const dt = h - ini;
          if (dt > 0 && dt < 4) v += tamaño[k] * Math.exp(-((dt - 0.9) ** 2) / 0.6);
        });
        if (hipoNocturna && Math.abs(h - hipoNocturna) < 0.9) v = Math.min(v, 58 + Math.abs(h - hipoNocturna) * 14);
        if (hipoTarde && Math.abs(h - hipoTarde) < 0.7) v = Math.min(v, 55 + Math.abs(h - hipoTarde) * 20);
        if (hipoEjercicio && Math.abs(h - hipoEjercicio) < 0.5) v = Math.min(v, 64 + Math.abs(h - hipoEjercicio) * 12);
        filas.push({ user_id: c.id, fecha: new Date(t).toISOString(), tipo: "glucosa", valor: Math.round(Math.max(40, Math.min(400, v))), detalle: "sensor", fuente: SENSOR[c.email], nota: "" });
      }
      // Tipo 1: insulina basal diaria, rápida y carbohidratos en cada comida; alguna corrección y cetonas ocasionales.
      if (tipo === "tipo1") {
        const basalT = local(fecha, 22);
        if (basalT < AHORA) filas.push({ user_id: c.id, fecha: new Date(basalT).toISOString(), tipo: "insulina", valor: ent(18, 22), detalle: "basal", fuente: "manual", nota: "" });
        comidas.forEach((ini, k) => {
          const tc = local(fecha, ini - 0.2);
          if (tc > AHORA) return;
          const carbs = Math.round(tamaño[k] * 0.9);
          filas.push({ user_id: c.id, fecha: new Date(tc).toISOString(), tipo: "carbohidratos", valor: carbs, detalle: ["Desayuno", "Comida", "Cena"][k], fuente: "manual", nota: "" });
          filas.push({ user_id: c.id, fecha: new Date(tc + 60_000).toISOString(), tipo: "insulina", valor: Math.round(carbs / 10), detalle: "rapida", fuente: "manual", nota: "" });
        });
        if (hipoNocturna) filas.push({ user_id: c.id, fecha: new Date(local(fecha, hipoNocturna)).toISOString(), tipo: "hipoglucemia", valor: 58, detalle: "Me desperté sudando; tomé jugo", fuente: "manual", nota: "" });
        if (si(0.06)) filas.push({ user_id: c.id, fecha: new Date(local(fecha, 17)).toISOString(), tipo: "cetonas", valor: Math.round(entre(0.2, 0.9) * 10) / 10, detalle: "", fuente: "manual", nota: "" });
      }
    }
  } else {
    // Glucómetro: 1 a 3 mediciones al día durante 45 días (ayuno casi siempre).
    const constancia = entre(0.45, 0.9);
    for (let d = 45; d >= 0; d--) {
      if (!si(constancia)) continue;
      const fecha = sumarDias(HOY, -d);
      const mejora = (d / 45) * (pre ? 6 : 20);
      const ayuno = (pre ? entre(98, 118) : promedioBase - 15) + mejora + gauss() * (pre ? 6 : 14);
      const toma = (hora, detalle, valor) => {
        const t = local(fecha, hora);
        if (t < AHORA) filas.push({ user_id: c.id, fecha: new Date(t).toISOString(), tipo: "glucosa", valor: Math.round(Math.max(55, valor)), detalle, fuente: "manual", nota: "" });
      };
      toma(entre(6.5, 8), "ayuno", ayuno);
      if (si(pre ? 0.25 : 0.55)) toma(entre(15.5, 16.5), "despues_comida", ayuno + entre(25, 70) + gauss() * 12);
      if (!pre && si(0.3)) toma(entre(22, 23), "antes_dormir", ayuno + entre(5, 35));
      if (tratamientos.includes("insulina_basal")) {
        const tb = local(fecha, 22.5);
        if (tb < AHORA) filas.push({ user_id: c.id, fecha: new Date(tb).toISOString(), tipo: "insulina", valor: ent(12, 20), detalle: "basal", fuente: "manual", nota: "" });
      }
    }
  }
  await insertar("diabetes_registros", filas);
  lecturas += filas.length;

  // Chequeos del plan de cuidado: algunos al día, otros vencidos (para que el seguimiento tenga qué mostrar).
  const chequeos = [];
  const reg = (clave, diasAtras, resultado) => chequeos.push({ user_id: c.id, clave, fecha: sumarDias(HOY, -diasAtras), resultado, autor: c.medico_id });
  reg("hba1c", ent(10, 70), `${Math.round(a1c * 10) / 10}%`);
  if (si(0.5)) reg("hba1c", ent(100, 170), `${Math.round((a1c + entre(0.3, 0.9)) * 10) / 10}%`);
  reg("presion", ent(5, 60), `${ent(118, 138)}/${ent(74, 88)}`);
  reg("lipidos", ent(40, si(0.25) ? 420 : 300), `LDL ${ent(85, 150)} mg/dL`);
  reg("nutricion", ent(10, si(0.3) ? 220 : 150), "");
  if (!pre) {
    if (si(0.75)) reg("rinon", ent(30, si(0.3) ? 430 : 330), `UACR ${ent(8, 45)} mg/g · TFGe ${ent(68, 105)}`);
    if (si(0.6)) reg("ojos", ent(60, si(0.4) ? 450 : 340), si(0.85) ? "Sin retinopatía" : "Retinopatía no proliferativa leve");
    if (si(0.7)) reg("pies", ent(20, 300), si(0.9) ? "Sensibilidad normal" : "Disminución de sensibilidad en pie izquierdo");
    if (si(0.5)) reg("dental", ent(60, 400), "");
    if (si(0.6)) reg("influenza", ent(300, 360), "");
    if (si(0.4)) reg("neumococo", ent(200, 900), "");
    if (si(0.5)) reg("educacion", ent(30, 200), "Hipoglucemia y días de enfermedad");
  }
  await insertar("diabetes_chequeos", chequeos);
}

// El paciente demo de Salud integral queda con prediabetes en su perfil.
await q(`update expedientes set perfil = jsonb_set(perfil, '{condiciones}', '["prediabetes"]') where user_id = (select id from auth.users where email = 'paciente.integral@beta.eleviamd.test')`);
const { rows } = await q("select tipo, dispositivo, count(*)::int n from diabetes_perfil group by 1,2 order by 1,2");
console.table(rows);
console.log({ perfiles, registros: lecturas });
await db.end();
