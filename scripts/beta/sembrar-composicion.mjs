// Historial ficticio de composición corporal en EleviaMD Beta (báscula de bioimpedancia y cinta; sin fotos).
// Uso: set -a; eval "$(cat .env.beta.local)"; set +a; node scripts/beta/sembrar-composicion.mjs
import pg from "pg";

if (!process.env.BETA_SUPABASE_URL?.includes("moxbizadarwwoovzytze")) throw new Error("Solo corre contra la base beta");
const db = new pg.Client({ connectionString: `postgresql://postgres.moxbizadarwwoovzytze:${process.env.BETA_DB_PASSWORD}@aws-0-us-east-1.pooler.supabase.com:5432/postgres`, ssl: { rejectUnauthorized: false } });
await db.connect();
const q = (s, p) => db.query(s, p);
let semilla = 991;
const azar = () => {
  semilla = (semilla + 0x6d2b79f5) | 0;
  let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const entre = (a, b) => a + azar() * (b - a);
const r1 = (n) => Math.round(n * 10) / 10;

// Mismas fórmulas que la app (RFM + Navy).
function composicion(m, talla, peso, sexo, edad) {
  const rfm = 64 - 20 * (talla / m.cintura) + (sexo === "F" ? 12 : 0);
  const pul = (x) => x / 2.54;
  const navy = sexo === "M" ? 86.01 * Math.log10(pul(m.cintura - m.cuello)) - 70.041 * Math.log10(pul(talla)) + 36.76 : 163.205 * Math.log10(pul(m.cintura + m.cadera - m.cuello)) - 97.684 * Math.log10(pul(talla)) - 78.387;
  const grasa = Math.min(60, Math.max(4, (rfm + navy) / 2));
  const mg = (peso * grasa) / 100;
  const magra = peso - mg;
  return { grasa_pct: r1(grasa), grasa_rfm: r1(rfm), grasa_navy: r1(navy), masa_grasa: r1(mg), masa_magra: r1(magra), musculo: r1(magra * (sexo === "M" ? 0.56 : 0.52) * (edad > 60 ? 0.95 : 1)), agua: r1(magra * 0.73), tmb: Math.round(370 + 21.6 * magra), imc: r1(peso / (talla / 100) ** 2), cintura_talla: Math.round((m.cintura / talla) * 100) / 100, cintura_cadera: Math.round((m.cintura / m.cadera) * 100) / 100 };
}

// Se borran solo los registros sin fotos (las pruebas con foto se quitan aparte).
await q("delete from escaneos_corporales where fotos is null");
const { rows } = await q(`select u.id, u.email, e.perfil, s.plan, a.medico_id from expedientes e join auth.users u on u.id = e.user_id
  left join suscripciones s on s.paciente_id = u.id and s.estado = 'activa' left join asignaciones a on a.paciente_id = u.id and a.estado = 'activa'
  where e.perfil is not null and (u.email like 'paciente.%' or (s.plan is not null and a.medico_id is not null))`);
let total = 0;
for (const p of rows) {
  if (!p.email.startsWith("paciente.") && azar() > 0.45) continue;
  const { sexo, estaturaCm: talla, pesoKg } = p.perfil;
  const edad = new Date().getFullYear() - Number(p.perfil.fechaNacimiento.slice(0, 4));
  const glp = p.plan === "control";
  const tomas = 4;
  for (let k = 0; k < tomas; k++) {
    const dias = 84 - k * 26 - Math.round(entre(0, 4));
    const avance = k / (tomas - 1);
    const peso = r1(pesoKg + (glp ? 6.5 : 2.5) * (1 - avance) + entre(-0.4, 0.4));
    const cinturaBase = talla * (sexo === "M" ? 0.56 : 0.52) * (pesoKg / (22 * (talla / 100) ** 2)) ** 0.55;
    const m = {
      cintura: r1(cinturaBase + (glp ? 7 : 3) * (1 - avance) + entre(-0.8, 0.8)),
      cadera: r1(talla * (sexo === "M" ? 0.57 : 0.62) * (pesoKg / (22 * (talla / 100) ** 2)) ** 0.35 + (glp ? 4 : 1.5) * (1 - avance)),
      cuello: r1(sexo === "M" ? entre(38, 42) : entre(32, 35)),
      pecho: r1(talla * (sexo === "M" ? 0.58 : 0.55) + (glp ? 4 : 1) * (1 - avance)),
      muslo: r1(entre(54, 62) + (glp ? 2 : 0.5) * (1 - avance)),
      brazo: r1(entre(28, 33)),
    };
    const fuente = k === 0 || k === tomas - 1 ? "bioimpedancia" : "manual";
    const c = composicion(m, talla, peso, sexo, edad);
    if (fuente === "bioimpedancia") c.grasa_visceral = Math.round(Math.max(3, (c.grasa_pct - (sexo === "F" ? 20 : 10)) * 0.8));
    await q(`insert into escaneos_corporales (paciente_id, autor, fuente, fecha, talla_cm, peso_kg, medidas, composicion, nota) values ($1,$2,$3, now() - make_interval(days => $4), $5,$6,$7,$8,$9)`, [
      p.id,
      fuente === "bioimpedancia" ? p.medico_id ?? p.id : p.id,
      fuente,
      dias,
      talla,
      peso,
      fuente === "bioimpedancia" ? { cintura: m.cintura, cadera: m.cadera } : m,
      c,
      fuente === "bioimpedancia" ? "InBody 270 en consultorio" : "",
    ]);
    total++;
  }
}
console.log({ registros: total });
await db.end();
