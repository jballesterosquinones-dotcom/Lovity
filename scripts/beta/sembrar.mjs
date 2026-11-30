// Carga la operación simulada de EleviaMD Beta. Todo es ficticio. Se ejecuta UNA vez sobre la base beta vacía.
// Uso (desde la raíz del repo, con las llaves de .env.beta.local):
//   set -a; eval "$(cat .env.beta.local)"; set +a; node scripts/beta/reiniciar.mjs && node scripts/beta/sembrar.mjs
import fs from "node:fs";
import pg from "pg";

const URL_BETA = process.env.BETA_SUPABASE_URL;
const SERVICIO = process.env.BETA_SERVICE_KEY;
if (!URL_BETA?.includes("moxbizadarwwoovzytze")) throw new Error("Solo corre contra la base beta");
const db = new pg.Client({ connectionString: `postgresql://postgres.moxbizadarwwoovzytze:${process.env.BETA_DB_PASSWORD}@aws-0-us-east-1.pooler.supabase.com:5432/postgres`, ssl: { rejectUnauthorized: false } });
await db.connect();
const q = (sql, params) => db.query(sql, params);

const { rows: ya } = await q("select count(*)::int n from expedientes");
if (ya[0].n > 0) throw new Error("La base beta ya tiene datos");

// ---------------------------------------------------------------- utilidades
let semilla = 20261025;
const azar = () => {
  semilla |= 0;
  semilla = (semilla + 0x6d2b79f5) | 0;
  let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const entre = (a, b) => a + azar() * (b - a);
const ent = (a, b) => Math.floor(entre(a, b + 1));
const uno = (arr) => arr[Math.floor(azar() * arr.length)];
const si = (p) => azar() < p;
const pesoAzar = (pares) => {
  const total = pares.reduce((s, [, w]) => s + w, 0);
  let r = azar() * total;
  for (const [v, w] of pares) if ((r -= w) <= 0) return v;
  return pares.at(-1)[0];
};
const r1 = (n) => Math.round(n * 10) / 10;
const r2 = (n) => Math.round(n * 100) / 100;
const DIA = 86_400_000;
const AHORA = Date.now();
const HOY = new Date(AHORA - 6 * 3600_000).toISOString().slice(0, 10); // fecha en el centro de México
const fechaDe = (ms) => new Date(ms - 6 * 3600_000).toISOString().slice(0, 10);
const diasAtras = (d, hora = ent(9, 20), min = ent(0, 59)) => {
  const f = fechaDe(AHORA - d * DIA);
  return Date.parse(`${f}T${String(hora).padStart(2, "0")}:${String(min).padStart(2, "0")}:00-06:00`);
};
const sumarDias = (f, n) => new Date(Date.parse(`${f}T12:00:00Z`) + n * DIA).toISOString().slice(0, 10);
const sumarMeses = (f, m) => {
  const d = new Date(`${f}T12:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + m);
  return d.toISOString().slice(0, 10);
};
const iso = (ms) => new Date(ms).toISOString();
const id8 = () => Math.floor(azar() * 0xffffffff).toString(16).padStart(8, "0");
const nuevoId = () => `${id8()}${id8()}`;
const sinAcentos = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

async function insertar(tabla, filas, columnas = Object.keys(filas[0] ?? {}), extra = "") {
  const salida = [];
  for (let i = 0; i < filas.length; i += 500) {
    const lote = filas.slice(i, i + 500);
    const valores = [];
    const marcas = lote.map((f, j) => `(${columnas.map((c, k) => {
      const v = f[c];
      valores.push(v !== null && typeof v === "object" && !(v instanceof Date) ? JSON.stringify(v) : v ?? null);
      return `$${j * columnas.length + k + 1}`;
    }).join(",")})`);
    const r = await q(`insert into ${tabla} (${columnas.join(",")}) values ${marcas.join(",")} ${extra}`, valores);
    salida.push(...r.rows);
  }
  return salida;
}

async function crearUsuario(correo, clave, nombre) {
  for (let intento = 0; intento < 4; intento++) {
    const r = await fetch(`${URL_BETA}/auth/v1/admin/users`, {
      method: "POST",
      headers: { apikey: SERVICIO, Authorization: `Bearer ${SERVICIO}`, "Content-Type": "application/json" },
      body: JSON.stringify({ email: correo, password: clave, email_confirm: true, user_metadata: { full_name: nombre } }),
    }).catch(() => null);
    if (r?.ok) return (await r.json()).id;
    if (r) {
      const t = await r.text();
      if (r.status < 500) throw new Error(`${correo}: ${t}`);
    }
    await new Promise((s) => setTimeout(s, 1500));
  }
  throw new Error(`No se pudo crear ${correo}`);
}

const DOMINIO = "beta.eleviamd.test";
export const CLAVES = { direccion: "Beta-Direccion-2026", ventas: "Beta-Ventas-2026", almacen: "Beta-Almacen-2026", contabilidad: "Beta-Contabilidad-2026", medico: "Beta-Medico-2026", paciente: "Beta-Paciente-2026" };

// ---------------------------------------------------------------- nombres
const NOMBRES_M = ["Alejandro", "Carlos", "Jorge", "Luis", "Miguel", "Fernando", "Ricardo", "Eduardo", "Roberto", "Daniel", "Javier", "Sergio", "Pablo", "Raúl", "Héctor", "Arturo", "Gustavo", "Rodrigo", "Mauricio", "Óscar", "Andrés", "Iván", "Gerardo", "Emilio", "Santiago"];
const NOMBRES_F = ["María", "Ana", "Laura", "Gabriela", "Patricia", "Fernanda", "Daniela", "Sofía", "Valeria", "Mariana", "Alejandra", "Claudia", "Mónica", "Verónica", "Lorena", "Adriana", "Paola", "Carolina", "Regina", "Ximena", "Andrea", "Natalia", "Renata", "Jimena", "Lucía"];
const APELLIDOS = ["García", "Hernández", "López", "Martínez", "González", "Rodríguez", "Pérez", "Sánchez", "Ramírez", "Torres", "Flores", "Rivera", "Gómez", "Díaz", "Cruz", "Morales", "Reyes", "Gutiérrez", "Ortiz", "Mendoza", "Castillo", "Jiménez", "Ruiz", "Aguilar", "Vargas", "Castro", "Romero", "Herrera", "Medina", "Guerrero", "Navarro", "Iñiguez", "Orozco", "Barba", "Arellano", "Villalobos", "Padilla", "Zúñiga", "Lozano", "Robles"];
const CIUDADES = [
  ["Guadalajara", "JA", "44600", ["Providencia", "Americana", "Chapalita", "Ladrón de Guevara", "Lafayette"]],
  ["Zapopan", "JA", "45110", ["Puerta de Hierro", "Valle Real", "Ciudad Granja", "Jardines Universidad", "Andares"]],
  ["Ciudad de México", "CX", "11560", ["Polanco", "Condesa", "Roma Norte", "Del Valle", "Coyoacán"]],
  ["San Pedro Garza García", "NL", "66260", ["Del Valle", "Valle Oriente", "Fuentes del Valle"]],
  ["Querétaro", "QT", "76090", ["Juriquilla", "Centro Sur", "El Refugio"]],
  ["León", "GT", "37150", ["Campestre", "Jardines del Moral"]],
  ["Puerto Vallarta", "JA", "48300", ["Marina Vallarta", "Versalles"]],
];
const CALLES = ["Av. Américas", "Av. Patria", "Calle Montevideo", "Av. Vallarta", "Calle Colomos", "Av. Acueducto", "Calle Lope de Vega", "Av. Juárez", "Calle Hidalgo", "Av. López Mateos", "Calle Prado", "Av. Universidad"];

// ---------------------------------------------------------------- 1. Productos y proveedores
const prod = JSON.parse(fs.readFileSync(new URL("./productos-prod.json", import.meta.url)));
const COSTO = { peptido: 0.42, proteina: 0.48, vitamina: 0.35, suplemento: 0.38, crema: 0.3 };
const productos = await insertar(
  "productos",
  prod.map((p) => ({ sku: p.sku, nombre: p.nombre, categoria: p.categoria, descripcion: p.descripcion, presentacion: p.presentacion, precio: p.precio, imagen_url: p.imagen_url, requiere_receta: p.requiere_receta, ref: p.ref, stock: 0, peso_kg: p.peso_kg, activo: true, costo: r2(p.precio * COSTO[p.categoria]), stock_minimo: p.categoria === "peptido" ? 8 : 12 })),
  undefined,
  "returning id, sku, nombre, categoria, precio, ref, costo, requiere_receta",
);
for (const p of productos) {
  p.precio = Number(p.precio);
  p.costo = Number(p.costo);
}
const P = Object.fromEntries(productos.map((p) => [p.sku, p]));
console.log("productos", productos.length);

const proveedores = await insertar(
  "proveedores",
  [
    { nombre: "Laboratorios Peptídicos del Bajío, S.A. de C.V.", rfc: "LPB190312KT4", contacto: "QFB Ernesto Cabrera", telefono: "4771234501", correo: "ventas@lpbajio.test", dias_credito: 30, notas: "Péptidos con certificado de análisis por lote. Cadena de frío.", activo: true },
    { nombre: "NutriSource México", rfc: "NSM170825AB1", contacto: "Karla Domínguez", telefono: "3312345602", correo: "pedidos@nutrisource.test", dias_credito: 15, notas: "Proteínas, colágeno y creatina.", activo: true },
    { nombre: "VitaPharma Distribuciones", rfc: "VPD200114QW8", contacto: "Lic. Tomás Ugalde", telefono: "5512345603", correo: "cuentas@vitapharma.test", dias_credito: 30, notas: "Vitaminas y minerales.", activo: true },
    { nombre: "Dermacos Lab", rfc: "DLA210630MN2", contacto: "Isabel Fonseca", telefono: "8112345604", correo: "hola@dermacos.test", dias_credito: 0, notas: "Pago contra entrega.", activo: true },
  ],
  undefined,
  "returning id, nombre, dias_credito",
);
const PROV = { peptido: proveedores[0], proteina: proveedores[1], suplemento: proveedores[2], vitamina: proveedores[2], crema: proveedores[3] };
const provDe = (p) => (p.sku === "ELV-CREATINA" ? proveedores[1] : PROV[p.categoria]);

// ---------------------------------------------------------------- 2. Equipo
const EQUIPO = [
  ["direccion", "Valeria Montes Arriaga"],
  ["ventas", "Diego Salazar Ochoa"],
  ["almacen", "Ricardo Peña Lomelí"],
  ["contabilidad", "Lucía Herrera Vidrio"],
];
const equipo = {};
for (const [rol, nombre] of EQUIPO) {
  const correo = `${rol}@${DOMINIO}`;
  const uid = await crearUsuario(correo, CLAVES[rol], nombre);
  await q("insert into equipo (user_id, nombre, rol, activo, creado) values ($1,$2,$3,true,$4)", [uid, nombre, rol, iso(diasAtras(118))]);
  if (rol === "direccion") await q("insert into administradores (user_id) values ($1) on conflict do nothing", [uid]);
  equipo[rol] = { uid, nombre, correo };
}
console.log("equipo listo");

// ---------------------------------------------------------------- 3. Solicitudes de la landing (antes de las cuentas, para que el CRM las ligue)
const MEDICOS = [
  { nombre: "Dra. Mariana Ríos Delgado", especialidad: "Endocrinología", cedula: "10482735", corto: "mariana.rios", foco: ["control"] },
  { nombre: "Dr. Andrés Villaseñor Ortiz", especialidad: "Medicina interna", cedula: "9736214", corto: "andres.villasenor", foco: ["control", "integral"] },
  { nombre: "Dra. Sofía Cárdenas Ibarra", especialidad: "Medicina estética y antienvejecimiento", cedula: "11290457", corto: "sofia.cardenas", foco: ["bienestar"] },
  { nombre: "Dr. Emilio Navarro Fuentes", especialidad: "Medicina del deporte", cedula: "8851306", corto: "emilio.navarro", foco: ["integral"] },
  { nombre: "Dra. Paulina Treviño Garza", especialidad: "Medicina familiar y nutrición clínica", cedula: "12017688", corto: "paulina.trevino", foco: ["bienestar", "control"] },
];
const leadsMedico = MEDICOS.map((m, i) => ({ created_at: iso(diasAtras(125 - i * 3)), profile: "medico", name: m.nombre.replace(/^Dra?\. /, ""), email: `${m.corto}@${DOMINIO}`, phone: `33${ent(10000000, 99999999)}`, specialty: m.especialidad, city: "Guadalajara", status: "nuevo" }));
const otrosMedicos = ["Dr. Julián Esparza", "Dra. Teresa Calderón", "Dr. Samuel Quintero", "Dra. Elena Bustamante", "Dr. Marco Antonio Lira", "Dra. Rocío Anaya", "Dr. Felipe Cornejo", "Dra. Itzel Murguía"].map((n, i) => ({
  created_at: iso(diasAtras(ent(2, 80))),
  profile: "medico",
  name: n.replace(/^Dra?\. /, ""),
  email: `${sinAcentos(n.replace(/^Dra?\. /, "")).replace(/ /g, ".")}@medicos.test`,
  phone: `33${ent(10000000, 99999999)}`,
  specialty: uno(["Endocrinología", "Medicina interna", "Nutriología", "Medicina del deporte", "Ginecología"]),
  city: uno(["Guadalajara", "Zapopan", "Monterrey", "Ciudad de México", "Querétaro"]),
  status: ["nuevo", "nuevo", "contactado", "contactado", "descartado", "nuevo", "contactado", "nuevo"][i],
}));

// ---------------------------------------------------------------- 4. Pacientes (perfiles)
const preguntas = JSON.parse(fs.readFileSync(new URL("./preguntas.json", import.meta.url)));
const PLANES = { bienestar: 590, control: 3000, integral: 4500 };
const DESC = { 3: 0, 6: 0.15, 12: 0.25 };
const DESCUENTO_PLAN = { bienestar: { tienda: 10, peptidos: 15 }, control: { tienda: 10, peptidos: 10 }, integral: { tienda: 15, peptidos: 15 } };
const DEMO = { 0: "freemium", 60: "bienestar", 82: "control", 104: "integral" };

const pacientes = [];
const usados = new Set();
for (let i = 0; i < 120; i++) {
  const plan = i < 60 ? null : i < 82 ? "bienestar" : i < 104 ? "control" : "integral";
  const sexo = plan === "bienestar" ? (si(0.75) ? "F" : "M") : si(0.55) ? "F" : "M";
  let nombre, correo;
  do {
    nombre = `${uno(sexo === "F" ? NOMBRES_F : NOMBRES_M)} ${uno(APELLIDOS)} ${uno(APELLIDOS)}`;
    correo = DEMO[i] ? `paciente.${DEMO[i]}@${DOMINIO}` : `${sinAcentos(nombre.split(" ").slice(0, 2).join("."))}@correo.test`;
  } while (usados.has(correo));
  usados.add(correo);
  // Alta: los de pago tienden a llevar más tiempo; los demo, ~80 días para tener historia completa.
  const alta = DEMO[i] ? 82 : plan ? ent(8, 115) : ent(1, 92);
  const edad = plan === "control" ? ent(38, 64) : plan === "integral" ? ent(35, 62) : ent(24, 55);
  const estatura = sexo === "F" ? ent(152, 172) : ent(165, 188);
  const imc = plan === "control" ? entre(30, 38) : plan === "integral" ? entre(25, 31) : plan === "bienestar" ? entre(21, 27) : entre(22, 34);
  const peso = r1((imc * estatura * estatura) / 10000);
  const condiciones = [];
  if (plan === "control") condiciones.push(si(0.55) ? "diabetes" : "prediabetes");
  else if (si(0.15)) condiciones.push("prediabetes");
  if (si(plan === "control" ? 0.45 : 0.15)) condiciones.push("hipertension");
  if (si(plan === "control" ? 0.5 : 0.2)) condiciones.push("colesterol");
  if (si(0.06)) condiciones.push("tiroides");
  const medicamentos = [];
  if (condiciones.includes("diabetes")) medicamentos.push("antidiabeticos");
  if (condiciones.includes("hipertension")) medicamentos.push("antihipertensivos");
  if (condiciones.includes("colesterol") && si(0.5)) medicamentos.push("estatinas");
  if (condiciones.includes("tiroides")) medicamentos.push("tiroideos");
  const metas = {
    control: ["peso", "azucar", uno(["energia", "corazon", "sueno"])],
    integral: ["longevidad", uno(["energia", "musculo"]), uno(["sueno", "estres", "corazon"])],
    bienestar: ["piel", uno(["energia", "sueno"]), uno(["estres", "longevidad"])],
  }[plan] ?? [uno(["peso", "energia", "sueno", "musculo"]), uno(["estres", "corazon", "longevidad"])];
  const [ciudad, estado, cp, colonias] = pesoAzar([[CIUDADES[0], 34], [CIUDADES[1], 26], [CIUDADES[2], 14], [CIUDADES[3], 8], [CIUDADES[4], 7], [CIUDADES[5], 6], [CIUDADES[6], 5]]);
  pacientes.push({
    i,
    plan,
    demo: DEMO[i] ?? null,
    nombre,
    correo,
    sexo,
    alta,
    nacimiento: `${new Date().getFullYear() - edad}-${String(ent(1, 12)).padStart(2, "0")}-${String(ent(1, 28)).padStart(2, "0")}`,
    estatura,
    peso,
    condiciones,
    medicamentos,
    metas: [...new Set(metas)],
    direccion: { nombre, telefono: `${estado === "CX" ? "55" : estado === "NL" ? "81" : "33"}${ent(10000000, 99999999)}`, calle: uno(CALLES), numero: String(ent(100, 3999)), colonia: uno(colonias), ciudad, estado, cp: String(Number(cp) + ent(0, 40)).padStart(5, "0"), referencias: si(0.4) ? uno(["Casa blanca con portón negro", "Torre B, departamento 802", "Frente al parque", "Caseta de vigilancia"]) : "" },
    origen: pesoAzar([["www.google.com", 30], ["l.instagram.com", 24], [null, 20], ["m.facebook.com", 12], ["www.tiktok.com", 6], ["utm", 8]]),
    activo: DEMO[i] ? 0.9 : plan ? entre(0.35, 0.85) : entre(0.05, 0.45),
  });
}

// 22 de los pacientes llegaron por el formulario de la landing antes de crear su cuenta.
const TRAT = { control: "peso", integral: "longevidad", bienestar: "prevencion" };
const leadsPaciente = pacientes
  .filter((p) => !p.demo && si(0.2))
  .map((p) => ({ created_at: iso(diasAtras(p.alta + ent(1, 6))), profile: "paciente", name: p.nombre, email: p.correo, phone: p.direccion.telefono, treatment: TRAT[p.plan] ?? uno(["peso", "diabetes", "prevencion", "longevidad"]), city: p.direccion.ciudad, status: "aprobado" }));
const prospectos = Array.from({ length: 26 }, () => {
  const sexo = si(0.6) ? "F" : "M";
  const n = `${uno(sexo === "F" ? NOMBRES_F : NOMBRES_M)} ${uno(APELLIDOS)} ${uno(APELLIDOS)}`;
  return { created_at: iso(diasAtras(ent(0, 85))), profile: "paciente", name: n, email: `${sinAcentos(n.split(" ").slice(0, 2).join("."))}${ent(1, 99)}@prospecto.test`, phone: `33${ent(10000000, 99999999)}`, treatment: uno(["peso", "peso", "diabetes", "prevencion", "longevidad"]), city: uno(["Guadalajara", "Zapopan", "Ciudad de México", "Monterrey", "Tlaquepaque"]), status: pesoAzar([["nuevo", 9], ["contactado", 10], ["descartado", 4], ["aprobado", 3]]) };
});
const todasSolicitudes = [...leadsMedico, ...otrosMedicos, ...leadsPaciente, ...prospectos];
const leads = await insertar("leads", todasSolicitudes.map((l) => ({ ...l, status: "nuevo" })), ["created_at", "profile", "name", "email", "phone", "treatment", "specialty", "city", "status"], "returning id, email");
for (const [k, l] of leads.entries()) {
  const final = todasSolicitudes[k].status;
  if (final !== "nuevo") await q("update leads set status = $1 where id = $2", [final, l.id]);
}
await q(`update crm_contactos c set creado = l.created_at, actualizado = l.created_at from leads l where c.lead_id = l.id`);
console.log("solicitudes", leads.length);

// ---------------------------------------------------------------- 5. Médicos
const medicos = [];
for (const [k, m] of MEDICOS.entries()) {
  const uid = await crearUsuario(`${m.corto}@${DOMINIO}`, CLAVES.medico, m.nombre);
  const creado = iso(diasAtras(118 - k * 3));
  await q("insert into medicos (user_id, nombre, especialidad, cedula, activo, creado) values ($1,$2,$3,$4,true,$5)", [uid, m.nombre, m.especialidad, m.cedula, creado]);
  await q("update auth.users set created_at = $2, last_sign_in_at = $3 where id = $1", [uid, creado, iso(diasAtras(ent(0, 2)))]);
  // Consultorio: lunes a viernes de 9 a 14 y de 16 a 19 (algunos sábados).
  const bloques = [1, 2, 3, 4, 5].flatMap((d) => [[d, "09:00", "14:00"], [d, "16:00", "19:00"]]);
  if (k % 2 === 0) bloques.push([6, "10:00", "13:00"]);
  await insertar("disponibilidad", bloques.map(([dia_semana, hora_inicio, hora_fin]) => ({ medico_id: uid, dia_semana, hora_inicio, hora_fin, duracion_min: 30 })));
  medicos.push({ ...m, uid, ocupado: new Set() });
}
await q("update crm_contactos set ultimo_contacto = actualizado where tipo = 'medico'");
console.log("médicos", medicos.length);

// ---------------------------------------------------------------- 6. Cuentas de pacientes
for (const p of pacientes) {
  p.uid = await crearUsuario(p.correo, CLAVES.paciente, p.nombre);
  p.altaMs = diasAtras(p.alta);
  p.altaFecha = fechaDe(p.altaMs);
  await q("update auth.users set created_at = $2, updated_at = $2, last_sign_in_at = $3 where id = $1", [p.uid, iso(p.altaMs), iso(diasAtras(Math.min(p.alta, si(p.activo) ? ent(0, 3) : ent(4, 30))))]);
}
await q(`update crm_contactos c set creado = least(c.creado, u.created_at), actualizado = u.created_at from auth.users u where c.user_id = u.id`);
console.log("pacientes", pacientes.length);

// ---------------------------------------------------------------- 7. Membresías
const suscripciones = [];
const precioMensual = (plan, meses) => Math.round(PLANES[plan] * (1 - DESC[meses]));
for (const p of pacientes) {
  if (p.plan) {
    let meses = p.demo ? 6 : pesoAzar([[3, 50], [6, 30], [12, 20]]);
    let inicio = sumarDias(p.altaFecha, p.demo ? 1 : ent(0, 6));
    // Algunos renovaron: primer periodo de 3 meses ya vencido y uno nuevo activo.
    if (p.alta > 98 && si(0.6)) {
      const fin1 = sumarMeses(inicio, 3);
      suscripciones.push({ p, plan: p.plan, meses: 3, inicio, fin: fin1, estado: "vencida" });
      inicio = fin1;
      meses = pesoAzar([[3, 40], [6, 40], [12, 20]]);
    } else if (meses === 3 && sumarMeses(inicio, 3) < HOY) meses = 6;
    suscripciones.push({ p, plan: p.plan, meses, inicio, fin: sumarMeses(inicio, meses), estado: "activa" });
    // Si su periodo termina hoy o mañana, ya renovó.
    const fin = sumarMeses(inicio, meses);
    if (fin <= sumarDias(HOY, 1)) {
      suscripciones.at(-1).estado = "vencida";
      suscripciones.push({ p, plan: p.plan, meses: 3, inicio: fin, fin: sumarMeses(fin, 3), estado: "activa" });
    }
  } else if (!p.demo && p.alta > 70 && si(0.12)) {
    // Ex socios: contrataron 3 meses y no renovaron.
    const inicio = sumarDias(p.altaFecha, ent(0, 5));
    const fin = sumarMeses(inicio, 3);
    if (fin < HOY) suscripciones.push({ p, plan: uno(["bienestar", "control"]), meses: 3, inicio, fin, estado: "vencida" });
  } else if (!p.demo && p.alta < 20 && si(0.08)) {
    suscripciones.push({ p, plan: uno(["bienestar", "control", "integral"]), meses: 3, inicio: null, fin: null, estado: "pendiente_pago" });
  }
}
await insertar(
  "suscripciones",
  suscripciones.map((s) => {
    const mensual = precioMensual(s.plan, s.meses);
    const pagado = s.inicio ? Date.parse(`${s.inicio}T${String(ent(9, 21)).padStart(2, "0")}:${String(ent(10, 59))}:00-06:00`) : null;
    return { paciente_id: s.p.uid, plan: s.plan, meses: s.meses, precio_mensual: mensual, total: mensual * s.meses, inicio: s.inicio, fin: s.fin, estado: s.estado, mp_preferencia: `beta-pref-${nuevoId()}`, mp_pago_id: pagado ? `BETA-${ent(10000000000, 99999999999)}` : null, pagado_en: pagado ? iso(pagado) : null, creado: iso(pagado ?? diasAtras(ent(0, 3))) };
  }),
);
const planEn = (p, fecha) => suscripciones.find((s) => s.p === p && s.estado !== "pendiente_pago" && s.inicio <= fecha && s.fin >= fecha)?.plan ?? null;
await q(`update crm_contactos c set etapa = 'ganado', interes = coalesce(nullif(c.interes, ''), s.plan), valor_estimado = s.total, responsable = $1
  from (select distinct on (paciente_id) paciente_id, plan, total from suscripciones where estado = 'activa' order by paciente_id, inicio desc) s where c.user_id = s.paciente_id`, [equipo.ventas.uid]);
console.log("membresías", suscripciones.length);

// ---------------------------------------------------------------- 8. Atención médica: asignaciones, indicaciones, consultas, notas, mensajes
const GLP = [
  { ref: "semaglutida", nombre: "Semaglutida", sku: "ELV-SEMA", escalas: ["0.25 mg", "0.5 mg", "1 mg"], frecuencia: "semanal" },
  { ref: "tirzepatida", nombre: "Tirzepatida", sku: "ELV-TIRZ", escalas: ["2.5 mg", "5 mg", "7.5 mg"], frecuencia: "semanal" },
  { ref: "semaglutida", nombre: "Semaglutida oral", sku: "ELV-SEMA-ORAL", escalas: ["3 mg", "7 mg", "14 mg"], frecuencia: "diaria" },
];
const OTROS_PEP = {
  nad: { ref: "nad", nombre: "NAD+", sku: "ELV-NAD", escalas: ["100 mg", "200 mg"], frecuencia: "semanal" },
  sermorelina: { ref: "sermorelina", nombre: "Sermorelina", sku: "ELV-SERMO", escalas: ["200 mcg", "300 mcg"], frecuencia: "diaria" },
  glutation: { ref: "", nombre: "Glutatión", sku: "ELV-GLUTA", escalas: ["200 mg", "400 mg"], frecuencia: "semanal" },
};
const SUPL = { "vitamina-d": ["Vitamina D3 + K2", "4,000 UI"], "omega-3": ["Omega 3 EPA + DHA", "2 g"], magnesio: ["Magnesio Glicinato", "300 mg"], creatina: ["Creatina Monohidratada", "5 g"], "vitamina-b12": ["Vitamina B12", "1,000 mcg"], proteina: ["Proteína Whey Isolate", "30 g"] };
const INSTRUCCIONES = {
  semanal: "Aplicación subcutánea el mismo día cada semana, rotando zona (abdomen, muslo, brazo). Refrigerar.",
  diaria: "Una vez al día; registra cada toma en tu app.",
};

const asignaciones = [];
const indicaciones = [];
for (const p of pacientes) {
  const conMedico = p.plan || (si(0.18) && p.alta > 10);
  if (!conMedico) continue;
  const candidatos = medicos.filter((m) => !p.plan || m.foco.includes(p.plan));
  p.medico = p.demo ? candidatos[0] : uno(candidatos);
  p.vinculo = sumarDias(p.altaFecha, p.demo ? 1 : ent(0, 4));
  asignaciones.push({ medico_id: p.medico.uid, paciente_id: p.uid, estado: "activa", creado: iso(Date.parse(`${p.vinculo}T11:00:00-06:00`)) });
  p.indicaciones = [];
  const inicioPep = sumarDias(p.vinculo, ent(2, 9));
  const agregar = (x, tipo, inicio, dosisIdx = 0) => {
    const ind = { id: crypto.randomUUID(), medico_id: p.medico.uid, paciente_id: p.uid, tipo, ref: x.ref, nombre: x.nombre, dosis: x.escalas?.[dosisIdx] ?? x.dosis, frecuencia: x.frecuencia, cada_dias: null, inicio, fin: null, instrucciones: x.instrucciones ?? INSTRUCCIONES[x.frecuencia] ?? "", estado: "activa", creado: iso(Date.parse(`${inicio}T10:30:00-06:00`) - DIA), actualizado: iso(Date.parse(`${inicio}T10:30:00-06:00`) - DIA), _x: x };
    if (inicio > HOY) return;
    p.indicaciones.push(ind);
    indicaciones.push(ind);
  };
  const suplemento = (ref) => ({ ref, nombre: SUPL[ref][0], dosis: SUPL[ref][1], frecuencia: "diaria", instrucciones: "Tomar con el desayuno." });
  if (p.plan === "control") {
    agregar(p.demo ? GLP[0] : pesoAzar([[GLP[0], 5], [GLP[1], 4], [GLP[2], 2]]), "peptido", inicioPep);
    agregar(suplemento("vitamina-d"), "suplemento", inicioPep);
    if (si(0.4)) agregar(suplemento("omega-3"), "suplemento", inicioPep);
  } else if (p.plan === "integral") {
    agregar(OTROS_PEP.nad, "peptido", inicioPep);
    if (p.demo || si(0.6)) agregar(OTROS_PEP.sermorelina, "peptido", sumarDias(inicioPep, 14));
    if (si(0.3)) agregar(GLP[1], "peptido", inicioPep);
    agregar(suplemento("omega-3"), "suplemento", inicioPep);
    agregar(suplemento(uno(["magnesio", "creatina"])), "suplemento", inicioPep);
  } else if (p.plan === "bienestar") {
    if (p.demo || si(0.6)) agregar(OTROS_PEP.glutation, "peptido", inicioPep);
    agregar(suplemento(uno(["vitamina-d", "omega-3", "vitamina-b12"])), "suplemento", inicioPep);
  } else {
    agregar(suplemento(uno(["vitamina-d", "magnesio", "omega-3"])), "suplemento", inicioPep);
  }
  // Escalamiento de dosis: cada 4 semanas para los semanales con escalas.
  for (const ind of p.indicaciones) {
    const semanas = Math.floor((Date.parse(HOY) - Date.parse(ind.inicio)) / (7 * DIA));
    const escalas = ind._x.escalas;
    ind.historial = [{ desde: ind.inicio, cantidad: ind.dosis }];
    if (escalas) {
      for (let k = 1; k < escalas.length && semanas >= k * 4; k++) {
        const desde = sumarDias(ind.inicio, k * 28);
        ind.historial.push({ desde, cantidad: escalas[k] });
        ind.dosis = escalas[k];
        ind.actualizado = iso(Date.parse(`${desde}T10:00:00-06:00`));
      }
    }
  }
}
await insertar("asignaciones", asignaciones);
// _x e historial solo sirven para armar los datos; no van a la tabla.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
await insertar("indicaciones", indicaciones.map(({ _x, historial, ...i }) => i));
await q("update crm_contactos c set etapa = 'calificado', responsable = $1 from asignaciones a where a.paciente_id = c.user_id and c.etapa = 'nuevo'", [equipo.ventas.uid]);
console.log("asignaciones", asignaciones.length, "indicaciones", indicaciones.length);

// Consultas: primera valoración al vincularse, seguimiento cada ~4 semanas y próximas citas en los siguientes 14 días.
const citas = [];
const notas = [];
const MOTIVOS_1 = ["Valoración inicial", "Primera consulta: revisión de estudios", "Valoración para protocolo de péptidos"];
const MOTIVOS_S = ["Seguimiento mensual", "Ajuste de dosis", "Revisión de resultados de laboratorio", "Seguimiento de peso y glucosa", "Revisión de efectos secundarios"];
function reservar(m, fecha, preferida) {
  const dow = new Date(`${fecha}T12:00:00Z`).getUTCDay();
  if (dow === 0 || dow === 6) fecha = sumarDias(fecha, dow === 0 ? 1 : 2);
  for (let intento = 0; intento < 40; intento++) {
    const h = preferida ?? uno([9, 9.5, 10, 10.5, 11, 11.5, 12, 12.5, 13, 13.5, 16, 16.5, 17, 17.5, 18, 18.5]);
    const clave = `${fecha} ${h}`;
    if (!m.ocupado.has(clave)) {
      m.ocupado.add(clave);
      const hh = String(Math.floor(h)).padStart(2, "0");
      const mm = h % 1 ? "30" : "00";
      const ini = Date.parse(`${fecha}T${hh}:${mm}:00-06:00`);
      return { ini, fin: ini + 30 * 60_000 };
    }
    preferida = undefined;
    if (intento % 8 === 7) {
      fecha = sumarDias(fecha, 1);
      const d2 = new Date(`${fecha}T12:00:00Z`).getUTCDay();
      if (d2 === 6) fecha = sumarDias(fecha, 2);
    }
  }
  return null;
}
const TEXTOS_NOTA = {
  control: [
    "Paciente con buena tolerancia al GLP-1. Náusea leve la primera semana, ya resuelta. Se mantiene plan nutricional alto en proteína.",
    "Baja de peso sostenida. Glucosa en ayuno mejorando. Se indica continuar con dosis actual y caminar 8,000 pasos diarios.",
    "Refiere estreñimiento ocasional: aumentar agua a 8 vasos y fibra. Revisar HbA1c en 4 semanas.",
    "Se escala dosis según protocolo. Educación sobre aplicación y rotación de zonas.",
  ],
  integral: [
    "Mejor calidad de sueño desde inicio de sermorelina. Energía en aumento. Continuar entrenamiento de fuerza 3 días.",
    "Perfil de lípidos en rango. Se ajusta suplementación con omega 3. Próxima revisión de biomarcadores en 8 semanas.",
    "Paciente refiere mayor recuperación post entrenamiento. Se mantiene protocolo de NAD+ semanal.",
  ],
  bienestar: [
    "Mejoría en luminosidad e hidratación de piel. Continúa glutatión semanal. Reforzar protector solar.",
    "Buena adherencia. Se sugiere aumentar consumo de proteína para soporte de colágeno.",
    "Sin efectos adversos. Se revisan hábitos de sueño y manejo de estrés.",
  ],
  libre: ["Orientación sobre suplementación básica y hábitos. Se invita a plan de seguimiento.", "Revisión de estudios: vitamina D baja. Se indica suplementación."],
};
for (const p of pacientes.filter((x) => x.medico)) {
  const m = p.medico;
  let fecha = sumarDias(p.vinculo, ent(1, 3));
  let n = 0;
  while (fecha <= HOY) {
    const slot = reservar(m, fecha);
    if (slot && slot.fin < AHORA) {
      const cancelada = n > 0 && si(0.07);
      citas.push({ medico_id: m.uid, paciente_id: p.uid, inicio: iso(slot.ini), fin: iso(slot.fin), estado: cancelada ? "cancelada" : "completada", motivo: n === 0 ? uno(MOTIVOS_1) : uno(MOTIVOS_S), cancelada_por: cancelada ? p.uid : null, creado: iso(slot.ini - ent(2, 9) * DIA) });
      if (!cancelada) notas.push({ medico_id: m.uid, paciente_id: p.uid, texto: uno(TEXTOS_NOTA[p.plan ?? "libre"]), visible_paciente: si(0.6), creado: iso(slot.fin + 10 * 60_000) });
      n++;
    }
    if (!p.plan) break;
    fecha = sumarDias(fecha, ent(24, 34));
  }
  // Próxima cita.
  if (p.plan && (p.demo || si(0.55))) {
    const slot = reservar(m, sumarDias(HOY, p.demo ? 2 : ent(1, 14)), p.demo ? 10 : undefined);
    if (slot) citas.push({ medico_id: m.uid, paciente_id: p.uid, inicio: iso(slot.ini), fin: iso(slot.fin), estado: "agendada", motivo: uno(MOTIVOS_S), cancelada_por: null, creado: iso(diasAtras(ent(0, 6))) });
  }
}
await insertar("citas", citas);
await insertar("notas_clinicas", notas);
console.log("citas", citas.length, "notas", notas.length);

const CHARLAS = [
  ["Hola doctora, ¿es normal sentir un poco de náusea después de la aplicación?", "Sí, es común las primeras semanas. Come porciones pequeñas y evita grasas. Si persiste más de 3 días me avisas.", "Gracias, ya me siento mejor."],
  ["Doctor, ya subí mis estudios de laboratorio.", "Los revisé: la glucosa bajó muy bien. Seguimos con la misma dosis.", "¡Qué buena noticia! Gracias."],
  ["¿Puedo tomar el omega 3 junto con mis otros medicamentos?", "Sí, sin problema. Tómalo con la comida principal."],
  ["Esta semana no pude aplicarme el martes, ¿lo hago hoy?", "Si no han pasado más de 4 días, aplícalo hoy y retoma tu día habitual la próxima semana.", "Perfecto, gracias."],
  ["Me siento con mucha más energía desde que empecé.", "Excelente. Mantén el entrenamiento de fuerza y el registro diario en la app."],
  ["¿Cuándo es mi siguiente consulta?", "Ya te agendé; la ves en la sección Consultas. Ahí mismo entras a la videollamada."],
];
const mensajes = [];
for (const p of pacientes.filter((x) => x.medico && (x.demo || si(0.55)))) {
  const charla = uno(CHARLAS);
  let t = diasAtras(ent(0, Math.min(40, Math.max(1, p.alta - 2))), ent(9, 20));
  for (const [k, texto] of charla.entries()) {
    const delPaciente = k % 2 === 0;
    t += ent(20, 300) * 60_000;
    if (t > AHORA) t = AHORA - ent(5, 60) * 60_000;
    mensajes.push({ medico_id: p.medico.uid, paciente_id: p.uid, autor_id: delPaciente ? p.uid : p.medico.uid, texto, creado: iso(t), leido: k === charla.length - 1 && si(0.35) ? null : iso(t + ent(5, 120) * 60_000) });
  }
}
await insertar("mensajes", mensajes);
console.log("mensajes", mensajes.length);

// ---------------------------------------------------------------- 9. Expedientes (perfil, cuestionario, estudios, registro diario y tratamientos)
const ZONAS = ["Abdomen", "Muslo", "Brazo"];
for (const p of pacientes) {
  const habitos = Object.fromEntries(preguntas.map((x) => {
    const op = x.op;
    const sesgo = p.plan ? 0.6 : 0.45;
    return [x.id, op[Math.min(op.length - 1, Math.floor(Math.pow(azar(), 1 - sesgo + 0.3) * op.length))]];
  }));
  const lab = (fecha, mejora) => {
    const dm = p.condiciones.includes("diabetes");
    const pre = p.condiciones.includes("prediabetes");
    const base = {
      glucosa: dm ? entre(128, 175) : pre ? entre(101, 122) : entre(78, 96),
      hba1c: dm ? entre(7, 8.8) : pre ? entre(5.7, 6.3) : entre(4.9, 5.5),
      colesterol_total: p.condiciones.includes("colesterol") ? entre(215, 260) : entre(160, 199),
      ldl: p.condiciones.includes("colesterol") ? entre(135, 175) : entre(85, 125),
      hdl: entre(36, 62),
      trigliceridos: p.condiciones.includes("colesterol") || dm ? entre(170, 280) : entre(80, 145),
      vitamina_d: entre(14, 38),
      tsh: entre(0.9, 3.8),
      creatinina: p.sexo === "M" ? entre(0.8, 1.2) : entre(0.6, 1),
      alt: entre(14, p.plan === "control" ? 52 : 34),
      ferritina: p.sexo === "M" ? entre(60, 240) : entre(25, 120),
      vitamina_b12: entre(260, 680),
      pcr: entre(0.6, p.plan === "control" ? 6 : 3),
    };
    const f = { glucosa: 0.82, hba1c: 0.88, colesterol_total: 0.92, ldl: 0.88, trigliceridos: 0.75, vitamina_d: 1.6, alt: 0.8, pcr: 0.6 };
    return Object.entries(base).map(([clave, v]) => ({ clave, valor: Math.round((mejora ? v * (f[clave] ?? 1) : v) * (clave === "hba1c" || clave === "tsh" || clave === "creatinina" || clave === "pcr" ? 10 : 1)) / (clave === "hba1c" || clave === "tsh" || clave === "creatinina" || clave === "pcr" ? 10 : 1), fecha }));
  };
  const semilla2 = semilla;
  const mediciones = p.alta > 3 || p.plan ? lab(p.altaFecha, false) : [];
  if (p.plan && p.alta > 55) {
    const despues = sumarDias(p.altaFecha, ent(50, Math.min(p.alta - 2, 75)));
    const seguir = semilla;
    semilla = semilla2; // mismos valores base, ya con mejoría
    mediciones.push(...lab(despues, true));
    semilla = seguir;
  }

  // Tratamientos en la app a partir de las indicaciones.
  const tratamientos = (p.indicaciones ?? []).map((ind) => {
    const t = { id: nuevoId(), tipo: ind.tipo, ref: ind.ref || "glutation", nombre: ind.nombre, estado: "activo", inicio: ind.inicio, frecuencia: ind.frecuencia, objetivo: ind.tipo === "peptido" ? { control: "Bajar de peso y controlar mi glucosa", integral: "Más energía y mejor recuperación", bienestar: "Piel más luminosa y firme" }[p.plan] ?? "Sentirme mejor" : undefined, indicadoPorMedico: true, indicacionId: ind.id, dosis: ind.historial, aplicaciones: [], efectos: [], avances: [], pesoInicio: p.peso, creado: ind.creado };
    // Semanales cada 7 días; diarios (orales, sermorelina y suplementos) cada día. Los pacientes constantes van al día.
    const cada = ind.frecuencia === "semanal" ? 7 : 1;
    const inyectable = ind.tipo === "peptido" && ind.nombre !== "Semaglutida oral";
    {
      for (let f = ind.inicio, k = 0; f <= HOY; f = sumarDias(f, cada), k++) {
        const reciente = Date.parse(HOY) - Date.parse(f) < cada * 2 * DIA;
        if (!si(p.activo + 0.12) && !(reciente && p.activo > 0.5)) continue;
        const dosis = [...ind.historial].reverse().find((d) => d.desde <= f).cantidad;
        t.aplicaciones.push({ fecha: f, cantidad: dosis, ...(inyectable ? { zona: ZONAS[k % 3] } : {}) });
        if (cada === 7 && k < 3 && ind.tipo === "peptido" && p.plan === "control" && si(0.5)) t.efectos.push({ fecha: sumarDias(f, 1), lista: [uno(["Náusea", "Falta de apetito", "Estreñimiento", "Cansancio"])], intensidad: uno(["leve", "leve", "moderado"]) });
      }
    }
    for (let f = sumarDias(ind.inicio, 14); f <= HOY; f = sumarDias(f, 14)) if (si(p.activo)) t.avances.push({ fecha: f, puntaje: Math.min(5, ent(3, 4) + (f > sumarDias(ind.inicio, 40) ? 1 : 0)) });
    return t;
  });
  const tomas = tratamientos.filter((t) => t.frecuencia === "diaria");

  // Registro diario y medidas.
  const dias = {};
  const medidas = [];
  const conGlp = (p.indicaciones ?? []).some((i) => ["semaglutida", "tirzepatida"].includes(i.ref));
  const ritmo = conGlp ? entre(0.55, 0.95) : p.plan === "integral" ? entre(0.15, 0.35) : entre(0, 0.25);
  const cintura0 = Math.round(p.peso * (p.sexo === "M" ? 1.05 : 0.98));
  for (let d = Math.min(p.alta, 95); d >= 0; d--) {
    const f = fechaDe(AHORA - d * DIA);
    const semanas = (Math.min(p.alta, 95) - d) / 7;
    if ((Math.min(p.alta, 95) - d) % 7 === 0 && si(p.activo + 0.15)) {
      const peso = r1(p.peso - ritmo * semanas + entre(-0.4, 0.4));
      medidas.push({ fecha: f, pesoKg: peso, ...(si(0.6) ? { cinturaCm: Math.round(cintura0 - ritmo * semanas * 0.9) } : {}) });
    }
    if (d > 60 || !si(p.activo)) continue;
    const ej = pesoAzar([["completa", 5], ["parcial", 2], ["no", 3]]);
    dias[f] = {
      comidas: Object.fromEntries(["desayuno", "comida", "cena", ...(si(0.5) ? ["colacion"] : [])].map((c) => [c, pesoAzar([["hecha", 7], ["cambie", 2], ["no", 1]])])),
      ejercicio: ej,
      minutosEjercicio: ej === "completa" ? ent(30, 60) : ej === "parcial" ? ent(15, 30) : 0,
      agua: ent(4, 9),
      sueno: r1(entre(5.5, 8.2)),
      energia: Math.min(5, ent(2, 4) + (semanas > 4 ? 1 : 0)),
      ...(tomas.some((t) => t.tipo === "suplemento") ? { tomas: Object.fromEntries(tomas.filter((t) => t.tipo === "suplemento").map((t) => [t.id, t.aplicaciones.some((x) => x.fecha === f)])) } : {}),
    };
  }
  const registro = { dias, medidas, tratamientos, revisiones: {} };
  const perfil = {
    nombre: p.nombre.split(" ")[0],
    fechaNacimiento: p.nacimiento,
    sexo: p.sexo,
    pesoKg: p.peso,
    estaturaCm: p.estatura,
    condiciones: p.condiciones,
    medicamentos: p.medicamentos,
    metas: p.metas,
    alimentacion: { patron: pesoAzar([["omnivoro", 8], ["pescetariano", 1], ["vegetariano", 1]]), alergias: si(0.1) ? [uno(["cacahuate", "mariscos", "nueces"])] : [], intolerancias: si(0.15) ? ["lactosa"] : [], noCome: si(0.2) ? uno(["Hígado", "Berenjena", "Champiñones", "Cilantro"]) : "", tiempoCocina: uno(["15", "30", "45"]), presupuesto: uno(["bajo", "medio", "alto"]), personas: String(ent(1, 4)) },
    entrenamiento: { dias: ent(2, 5), minutos: uno([30, 45, 60]), lugar: uno(["casa", "gimnasio", "gimnasio", "parque"]), molestias: si(0.2) ? [uno(["rodillas", "espalda", "hombros"])] : [] },
  };
  const activo = p.alta <= 1 && !p.demo && si(0.3);
  await q("insert into expedientes (user_id, perfil, habitos, mediciones, menu, entrenamiento, registro, consentimiento, version, actualizado) values ($1,$2,$3,$4,null,null,$5,$6,$7,$8)", [
    p.uid,
    activo ? null : perfil,
    activo ? null : habitos,
    JSON.stringify(mediciones),
    registro,
    { acepto: true, version: "2026-09-26", fecha: iso(p.altaMs) },
    nuevoId(),
    iso(Math.max(p.altaMs, diasAtras(ent(0, 5)))),
  ]);
}
console.log("expedientes listos");

// ---------------------------------------------------------------- 10. Compras e inventario (por lotes), luego ventas en orden cronológico
const eventos = []; // { t, tipo: 'recepcion' | 'venta', ... }
const lotesPorRecibir = [];
let folioLote = 1;
function ordenCompra(diasAtrasEmision, partidas, { recibir = true, pagar = true, cancelar = false } = {}) {
  const prov = provDe(partidas[0].p);
  const emision = diasAtras(diasAtrasEmision, 10, 15);
  const llegada = emision + ent(3, 7) * DIA;
  const subtotal = r2(partidas.reduce((s, x) => s + x.cantidad * x.p.costo, 0));
  const iva = r2(subtotal * 0.16);
  const recibida = recibir && llegada < AHORA;
  const vence = recibida ? sumarDias(fechaDe(llegada), prov.dias_credito) : null;
  const pagada = recibida && pagar && (prov.dias_credito === 0 || vence < HOY || si(0.5));
  lotesPorRecibir.push({ prov, emision, llegada, partidas, subtotal, iva, recibida, vence, pagada, cancelar });
}
const porProveedor = (filtro) => productos.filter(filtro);
const cant = (p, base) => (p.categoria === "peptido" ? Math.round(base * 0.6) : base);
// Surtido inicial (hace ~100 días) y resurtidos.
for (const grupo of [(p) => p.categoria === "peptido", (p) => p.categoria === "proteina" || p.sku === "ELV-CREATINA", (p) => ["vitamina", "suplemento"].includes(p.categoria) && p.sku !== "ELV-CREATINA", (p) => p.categoria === "crema"]) {
  ordenCompra(100, porProveedor(grupo).map((p) => ({ p, cantidad: cant(p, 26) })));
  ordenCompra(62, porProveedor(grupo).map((p) => ({ p, cantidad: cant(p, 16) })));
  // El último resurtido no incluyó los de mayor rotación: quedan bajo el mínimo y su orden va en camino.
  const ultimo = porProveedor(grupo).filter((p) => !["ELV-WHEY", "ELV-COLAGENO", "ELV-CREMA", "ELV-GLUTA"].includes(p.sku));
  if (ultimo.length) ordenCompra(30, ultimo.map((p) => ({ p, cantidad: cant(p, 12) })));
}
ordenCompra(12, ["ELV-SEMA", "ELV-TIRZ", "ELV-NAD"].map((s) => ({ p: P[s], cantidad: 10 })), { pagar: false });
ordenCompra(3, ["ELV-TIRZ", "ELV-SEMA", "ELV-GLUTA", "ELV-SERMO"].map((s) => ({ p: P[s], cantidad: 20 })), { recibir: false });
ordenCompra(2, ["ELV-WHEY", "ELV-COLAGENO"].map((s) => ({ p: P[s], cantidad: 30 })), { recibir: false });
ordenCompra(45, [{ p: P["ELV-CREMA"], cantidad: 10 }], { recibir: false, cancelar: true });

for (const oc of lotesPorRecibir) {
  const { rows } = await q(
    "insert into ordenes_compra (proveedor_id, estado, fecha, fecha_esperada, recibida_en, subtotal, iva, total, pagada, pagada_en, vence, notas, autor, creado) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) returning id, folio",
    [oc.prov.id, oc.cancelar ? "cancelada" : oc.recibida ? "recibida" : "enviada", fechaDe(oc.emision), fechaDe(oc.llegada), oc.recibida ? iso(oc.llegada) : null, oc.subtotal, oc.iva, r2(oc.subtotal + oc.iva), oc.pagada, oc.pagada ? (oc.prov.dias_credito === 0 ? fechaDe(oc.llegada) : sumarDias(oc.vence, -ent(0, 5)) < HOY ? sumarDias(oc.vence, -ent(0, 5)) : HOY) : null, oc.vence, oc.cancelar ? "Cancelada: el proveedor no tenía existencia." : "", equipo.almacen.uid, iso(oc.emision)],
  );
  oc.id = rows[0].id;
  oc.folio = rows[0].folio;
  await insertar("orden_compra_items", oc.partidas.map((x) => ({ orden_id: oc.id, producto_id: x.p.id, cantidad: x.cantidad, costo_unitario: x.p.costo })));
  if (oc.recibida) eventos.push({ t: oc.llegada, tipo: "recepcion", oc });
}
// Ajuste: la última vez que se compró, el costo se actualiza.
console.log("órdenes de compra", lotesPorRecibir.length);

// Pedidos de la tienda: ~150 en 90 días, creciendo con el tiempo.
const ENVIOS = [
  { carrier: "fedex", service: "standard", nombre: "FedEx Estándar", precio: 189, estimado: "2 a 4 días hábiles" },
  { carrier: "dhl", service: "express", nombre: "DHL Express", precio: 259, estimado: "1 a 2 días hábiles" },
  { carrier: "estafeta", service: "standard", nombre: "Estafeta Día Siguiente", precio: 165, estimado: "1 a 3 días hábiles" },
];
const SIN_RECETA = productos.filter((p) => !p.requiere_receta);
const pedidos = [];
for (let d = 89; d >= 0; d--) {
  const esperados = 0.9 + (89 - d) * 0.016;
  let n = Math.floor(esperados) + (si(esperados % 1) ? 1 : 0);
  while (n-- > 0) {
    const t = diasAtras(d);
    if (t > AHORA) continue;
    const f = fechaDe(t);
    const candidatos = pacientes.filter((p) => p.altaFecha <= f);
    if (!candidatos.length) continue;
    const p = si(0.72) ? uno(candidatos.filter((x) => planEn(x, f)).length ? candidatos.filter((x) => planEn(x, f)) : candidatos) : uno(candidatos);
    const lineas = new Map();
    const indicadas = (p.indicaciones ?? []).filter((i) => i.tipo === "peptido" && i.inicio <= sumarDias(f, 3));
    if (indicadas.length && si(0.6)) {
      const i = uno(indicadas);
      lineas.set(i._x.sku, 1);
    }
    const extras = lineas.size ? ent(0, 2) : ent(1, 3);
    for (let k = 0; k < extras; k++) {
      const x = uno(SIN_RECETA);
      lineas.set(x.sku, (lineas.get(x.sku) ?? 0) + (si(0.2) ? 2 : 1));
    }
    const plan = planEn(p, f);
    const desc = plan ? DESCUENTO_PLAN[plan] : null;
    const items = [...lineas].map(([sku, cantidad]) => {
      const pr = P[sku];
      const pct = desc ? (pr.categoria === "peptido" ? desc.peptidos : desc.tienda) : 0;
      return { pr, cantidad, precio: r2(pr.precio * (1 - pct / 100)) };
    });
    const lista = items.reduce((s, x) => s + x.pr.precio * x.cantidad, 0);
    const subtotal = r2(items.reduce((s, x) => s + x.precio * x.cantidad, 0));
    const envio = { ...uno(ENVIOS) };
    envio.precio += ent(-20, 40);
    let estado = d > 9 ? "entregado" : d > 3 ? "enviado" : d > 1 ? "preparando" : "pagado";
    if (si(0.03)) estado = "cancelado";
    if (d <= 2 && si(0.12)) estado = "pendiente_pago";
    pedidos.push({ t, p, items, plan, lista, subtotal, envio, estado });
  }
}
for (const pe of pedidos) {
  const pagado = !["pendiente_pago"].includes(pe.estado) && !(pe.estado === "cancelado" && si(0.5));
  pe.pagado = pagado && pe.estado !== "cancelado";
  const guia = ["enviado", "entregado"].includes(pe.estado) ? String(ent(100000000000, 999999999999)) : null;
  const { rows } = await q(
    "insert into pedidos (paciente_id, estado, subtotal, envio, total, direccion, envio_opcion, mp_preferencia, mp_pago_id, guia, rastreo_url, creado, pagado_en, descuento, plan) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) returning id",
    [pe.p.uid, pe.estado, pe.subtotal, pe.envio.precio, r2(pe.subtotal + pe.envio.precio), pe.p.direccion, pe.envio, `beta-pref-${nuevoId()}`, pe.pagado ? `BETA-${ent(10000000000, 99999999999)}` : null, guia, guia ? `https://envia.com/es-MX/rastreo?label=${guia}` : null, iso(pe.t - ent(2, 15) * 60_000), pe.pagado ? iso(pe.t) : null, r2(pe.lista - pe.subtotal), pe.plan],
  );
  pe.id = rows[0].id;
  await insertar("pedido_items", pe.items.map((x) => ({ pedido_id: pe.id, producto_id: x.pr.id, nombre: x.pr.nombre, precio: x.precio, cantidad: x.cantidad })));
  if (pe.pagado) eventos.push({ t: pe.t, tipo: "venta", pe });
}
console.log("pedidos", pedidos.length);

// Movimientos en orden: recepciones crean lotes; ventas salen FEFO.
const LOTE_PREF = { peptido: "PEP", proteina: "PRO", vitamina: "VIT", suplemento: "SUP", crema: "DER" };
eventos.sort((a, b) => a.t - b.t);
const existencia = Object.fromEntries(productos.map((p) => [p.id, 0]));
for (const ev of eventos) {
  if (ev.tipo === "recepcion") {
    for (const x of ev.oc.partidas) {
      // Un lote de vitamina B12 caduca pronto, para que la alerta de caducidad tenga algo que mostrar.
      const meses = x.p.sku === "ELV-B12" && ev.oc.llegada < AHORA - 80 * DIA ? 4 : x.p.categoria === "peptido" ? ent(10, 16) : ent(14, 24);
      const caducidad = sumarMeses(fechaDe(ev.oc.llegada), meses);
      const lote = `${LOTE_PREF[x.p.categoria]}-${fechaDe(ev.oc.llegada).slice(2, 7).replace("-", "")}-${String(folioLote++).padStart(3, "0")}`;
      const { rows } = await q("insert into lotes (producto_id, lote, caducidad, cantidad_inicial, cantidad_actual, costo_unitario, orden_id, recibido_en) values ($1,$2,$3,$4,0,$5,$6,$7) returning id", [x.p.id, lote, caducidad, x.cantidad, x.p.costo, ev.oc.id, iso(ev.oc.llegada)]);
      await q("insert into movimientos_inventario (producto_id, lote_id, tipo, cantidad, referencia, motivo, autor, creado) values ($1,$2,'entrada',$3,$4,$5,$6,$7)", [x.p.id, rows[0].id, x.cantidad, ev.oc.id, `Recepción OC-${ev.oc.folio}`, equipo.almacen.uid, iso(ev.oc.llegada)]);
      existencia[x.p.id] += x.cantidad;
    }
  } else {
    for (const x of ev.pe.items) {
      const sale = Math.min(x.cantidad, existencia[x.pr.id]);
      if (sale <= 0) continue;
      await q("select salida_fefo($1, $2, 'venta', $3, $4)", [x.pr.id, sale, ev.pe.id, "Pedido pagado"]);
      existencia[x.pr.id] -= sale;
    }
    await q("update movimientos_inventario set creado = $1 where referencia = $2 and tipo = 'venta'", [iso(ev.t), ev.pe.id]);
  }
}
// Mermas y un conteo físico.
for (const [sku, n, tipo, motivo, d] of [["ELV-WHEY", -1, "merma", "Bolsa dañada en recepción", 40], ["ELV-SEMA", -1, "merma", "Ruptura de cadena de frío en una pieza", 25], ["ELV-OMEGA3", 2, "ajuste", "Conteo físico mensual", 31], ["ELV-MAGNESIO", -1, "ajuste", "Conteo físico mensual", 31]]) {
  if (existencia[P[sku].id] + n < 0) continue;
  await q("insert into movimientos_inventario (producto_id, tipo, cantidad, motivo, autor, creado) values ($1,$2,$3,$4,$5,$6)", [P[sku].id, tipo, n, motivo, equipo.almacen.uid, iso(diasAtras(d))]);
}
await q("update productos p set costo = coalesce((select l.costo_unitario from lotes l where l.producto_id = p.id order by recibido_en desc limit 1), p.costo)");
console.log("inventario aplicado", eventos.length, "eventos");

// ---------------------------------------------------------------- 11. Gastos (3 meses cerrados + mes en curso)
const gastos = [];
const mesActual = HOY.slice(0, 7);
const meses = [3, 2, 1, 0].map((k) => {
  const d = new Date(`${mesActual}-15T12:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - k);
  return d.toISOString().slice(0, 7);
});
const ingresosMes = (m) => pedidos.filter((x) => x.pagado && fechaDe(x.t).startsWith(m)).reduce((s, x) => s + x.subtotal + x.envio.precio, 0) + suscripciones.filter((s) => s.inicio?.startsWith(m)).reduce((s, x) => s + precioMensual(x.plan, x.meses) * x.meses, 0);
for (const m of meses) {
  const enCurso = m === mesActual;
  const dia = (n) => `${m}-${String(n).padStart(2, "0")}`;
  const hasta = (n) => (enCurso ? dia(n) <= HOY : true);
  const g = (n, categoria, concepto, monto, extra = {}) => hasta(n) || extra.pagado === false ? gastos.push({ fecha: dia(n), categoria, concepto, monto: r2(monto), pagado: true, metodo: "transferencia", notas: "", ...extra }) : null;
  g(15, "nomina", `Nómina 1ª quincena ${m}`, 72_500);
  if (!enCurso || HOY >= dia(28)) g(28, "nomina", `Nómina 2ª quincena ${m}`, 72_500);
  g(1, "renta", "Renta de oficina y almacén (Providencia)", 28_000);
  g(3, "software", "Supabase, Vercel, Daily y dominios", ent(5_800, 7_200), { metodo: "tarjeta" });
  g(5, "marketing", "Meta Ads — campaña de lanzamiento", ent(28_000, 42_000), { metodo: "tarjeta" });
  g(6, "marketing", "Google Ads — búsqueda", ent(12_000, 18_000), { metodo: "tarjeta" });
  g(10, "servicios", "Luz, internet y telefonía", ent(2_800, 3_600), { metodo: "domiciliado" });
  if (si(0.7)) g(ent(12, 22), "otros", uno(["Papelería y empaque", "Mensajería local", "Insumos de limpieza"]), ent(1_200, 4_500), { metodo: "tarjeta" });
  // Honorarios: $450 por consulta completada del mes.
  const consultas = citas.filter((c) => c.estado === "completada" && c.inicio.slice(0, 7) === m).length;
  if (consultas) g(enCurso ? Math.min(Number(HOY.slice(8, 10)), 20) : 28, "honorarios_medicos", `Honorarios médicos (${consultas} consultas)`, consultas * 450, enCurso ? { pagado: false, vence: sumarDias(HOY, 5) } : {});
  const envios = pedidos.filter((x) => x.pagado && fechaDe(x.t).startsWith(m)).reduce((s, x) => s + x.envio.precio * 0.82, 0);
  if (envios) g(enCurso ? Math.min(Number(HOY.slice(8, 10)), 24) : 27, "logistica", "Guías envia.com", envios, { metodo: "tarjeta" });
  const ingreso = ingresosMes(m);
  if (ingreso) g(enCurso ? Math.min(Number(HOY.slice(8, 10)), 24) : 30, "comisiones", "Comisiones Mercado Pago (3.49% + IVA)", ingreso * 0.0349 * 1.16, { metodo: "domiciliado" });
  if (!enCurso) g(17, "impuestos", "Pago provisional ISR e IVA", ingreso * 0.06);
}
gastos.push({ fecha: sumarDias(HOY, -12), categoria: "marketing", concepto: "Sesión de fotos y video de producto", monto: 18_500, pagado: false, vence: sumarDias(HOY, -2), metodo: "transferencia", notas: "Pendiente de factura del proveedor." });
gastos.push({ fecha: sumarDias(HOY, -1), categoria: "software", concepto: "Licencia anual de diseño", monto: 6_900, pagado: false, vence: sumarDias(HOY, 10), metodo: "tarjeta", notas: "" });
await insertar("gastos", gastos.map((x) => ({ ...x, vence: x.vence ?? null, autor: equipo.contabilidad.uid, creado: iso(Date.parse(`${x.fecha}T12:00:00-06:00`)) })), ["fecha", "categoria", "concepto", "monto", "pagado", "vence", "metodo", "notas", "autor", "creado"]);
console.log("gastos", gastos.length);

// ---------------------------------------------------------------- 12. CRM: empresas, actividades y tareas
const empresas = [
  ["Grupo Corporativo Altamira", "Programa de bienestar para 120 colaboradores", 540_000, "propuesta"],
  ["Club Deportivo Andares", "Membresías Integral para socios del club", 320_000, "calificado"],
  ["Hotel Casa Vallarta", "Programa de longevidad para huéspedes", 180_000, "contactado"],
  ["Aseguradora Pacífico Salud", "Convenio de prevención para asegurados", 900_000, "nuevo"],
  ["Spa Lumière", "Reventa de cremas y protocolos de bienestar", 95_000, "ganado"],
  ["Despacho Fiscal Orozco", "Plan Control para directivos", 72_000, "perdido"],
];
for (const [k, [empresa, interes, valor, etapa]] of empresas.entries()) {
  await q("insert into crm_contactos (tipo, nombre, correo, telefono, ciudad, empresa, origen, etapa, interes, valor_estimado, responsable, notas, motivo_perdida, creado, actualizado) values ('empresa',$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$13)", [
    `${uno(NOMBRES_F.concat(NOMBRES_M))} ${uno(APELLIDOS)}`,
    `contacto${k + 1}@${sinAcentos(empresa).replace(/[^a-z]/g, "").slice(0, 14)}.test`,
    `33${ent(10000000, 99999999)}`,
    uno(["Guadalajara", "Zapopan", "Puerto Vallarta"]),
    empresa,
    uno(["evento", "referido", "manual"]),
    etapa,
    interes,
    valor,
    equipo.ventas.uid,
    "Cuenta corporativa (B2B).",
    etapa === "perdido" ? "Eligieron un programa de su aseguradora." : "",
    iso(diasAtras(ent(20, 80))),
  ]);
}
const { rows: contactos } = await q("select id, tipo, etapa, user_id, creado from crm_contactos");
const ACT = {
  llamada: ["Llamada de seguimiento: interesada en plan Control", "Llamada: resolvimos dudas sobre péptidos", "Llamada sin respuesta, dejar mensaje"],
  whatsapp: ["Envié información de planes por WhatsApp", "Confirmó su primera consulta", "Le compartí el enlace de la app"],
  correo: ["Correo con propuesta y precios", "Correo de bienvenida a la red", "Envié caso de éxito"],
  reunion: ["Reunión de presentación (videollamada)", "Reunión con RH para programa corporativo"],
  nota: ["Prefiere que lo contacten por la tarde", "Pidió cotización para su esposa también", "Viene referido por la Dra. Ríos"],
};
const actividades = [];
for (const c of contactos) {
  if (c.tipo === "paciente" && !c.user_id && c.etapa === "nuevo" && si(0.5)) continue;
  const n = c.tipo === "empresa" ? ent(2, 5) : c.etapa === "ganado" ? ent(1, 3) : ent(0, 3);
  const desde = new Date(c.creado).getTime();
  for (let k = 0; k < n; k++) {
    const tipo = pesoAzar([["llamada", 4], ["whatsapp", 5], ["correo", 2], ["reunion", c.tipo === "empresa" ? 3 : 0.3], ["nota", 2]]);
    const t = Math.min(AHORA - 3600_000, desde + entre(0.5, 1) * (AHORA - desde) * ((k + 1) / (n + 1)));
    actividades.push({ contacto_id: c.id, tipo, descripcion: uno(ACT[tipo]), vence: null, completada: true, responsable: equipo.ventas.uid, autor: equipo.ventas.uid, creado: iso(t) });
  }
  if (["nuevo", "contactado", "calificado", "propuesta"].includes(c.etapa) && si(c.tipo === "empresa" ? 1 : 0.25)) {
    const vence = AHORA + ent(-4, 10) * DIA;
    actividades.push({ contacto_id: c.id, tipo: "tarea", descripcion: uno(["Llamar para cerrar plan", "Enviar propuesta corporativa", "Dar seguimiento a cotización", "Agendar valoración inicial", "Confirmar pago de membresía"]), vence: iso(vence), completada: false, responsable: equipo.ventas.uid, autor: equipo.ventas.uid, creado: iso(AHORA - ent(1, 6) * DIA) });
  }
}
await insertar("crm_actividades", actividades);
await q("update crm_contactos c set ultimo_contacto = x.ultimo from (select contacto_id, max(creado) ultimo from crm_actividades where tipo <> 'tarea' group by 1) x where x.contacto_id = c.id");
console.log("actividades CRM", actividades.length);

// ---------------------------------------------------------------- 13. Analítica de uso (90 días)
const RUTAS_APP = [["/inicio", 10], ["/progreso", 8], ["/plan/menu", 5], ["/plan/ejercicio", 4], ["/marketplace", 5], ["/mi-medico", 4], ["/consultas", 3], ["/resultados", 3], ["/peptidos", 3], ["/membresia", 1.5], ["/perfil", 1], ["/marketplace/carrito", 1.5], ["/marketplace/pedidos", 1]];
const RUTAS_MED = [["/medico", 6], ["/medico/agenda", 4], ["/medico/pacientes/x", 6], ["/medico/invitar", 0.5]];
const RUTAS_ADM = { direccion: ["/admin/indicadores", "/admin/finanzas", "/admin/membresias", "/admin/crm"], ventas: ["/admin/crm", "/admin/crm/tareas", "/admin/membresias", "/admin"], almacen: ["/admin/pedidos", "/admin/inventario", "/admin/compras", "/admin/productos"], contabilidad: ["/admin/finanzas", "/admin/pedidos", "/admin/compras", "/admin/membresias"] };
const UTM = ["instagram / social / lanzamiento", "facebook / cpc / control-peso", "google / cpc / peptidos", "newsletter / email / octubre"];
const ev = [];
const disp = () => pesoAzar([["movil", 64], ["escritorio", 30], ["tableta", 6]]);
function sesion({ visitante, usuario = null, inicio, rutas, referente = null, utm = null, dispositivo = disp(), area }) {
  const s = nuevoId();
  let t = inicio;
  for (const [k, ruta] of rutas.entries()) {
    ev.push({ creado: iso(t), visitante, sesion: s, usuario, tipo: "vista", area: area ?? (ruta === "/" ? "landing" : ruta.startsWith("/medico") ? "medico" : ruta.startsWith("/admin") ? "admin" : /^\/(entrar|privacidad|profesionales)/.test(ruta) ? "publico" : "app"), ruta, referente: k === 0 ? referente : null, utm: k === 0 ? utm : null, dispositivo });
    const permanencia = ent(20, ruta === "/" ? 150 : 240);
    for (let l = 30; l < permanencia; l += 30) ev.push({ creado: iso(t + l * 1000), visitante, sesion: s, usuario, tipo: "latido", area: ev.at(-1).area, ruta, referente: null, utm: null, dispositivo });
    t += permanencia * 1000 + ent(1, 5) * 1000;
  }
}
const origenDe = (o) => (o === "utm" ? { referente: null, utm: uno(UTM) } : { referente: o, utm: null });
for (const p of pacientes) {
  p.visitante = nuevoId();
  // Primera visita: llega a la landing desde su origen y crea su cuenta.
  sesion({ visitante: p.visitante, inicio: p.altaMs - ent(3, 40) * 60_000, rutas: si(0.4) ? ["/", "/profesionales", "/entrar"] : ["/", "/entrar"], ...origenDe(p.origen) });
}
for (let d = 89; d >= 0; d--) {
  const fecha = fechaDe(AHORA - d * DIA);
  const finDeSemana = [0, 6].includes(new Date(`${fecha}T12:00:00Z`).getUTCDay());
  // Visitantes anónimos de la landing.
  const anonimos = Math.round((30 + (89 - d) * 0.9) * (finDeSemana ? 0.75 : 1) * entre(0.8, 1.2));
  for (let k = 0; k < anonimos; k++) {
    const inicio = diasAtras(d, pesoAzar([[9, 1], [11, 2], [13, 2], [16, 2], [19, 3], [21, 3], [22, 2]]) + ent(0, 1));
    if (inicio > AHORA) continue;
    const o = pesoAzar([["www.google.com", 30], ["l.instagram.com", 22], [null, 28], ["m.facebook.com", 10], ["www.tiktok.com", 5], ["utm", 5]]);
    sesion({ visitante: nuevoId(), inicio, rutas: si(0.25) ? ["/", pesoAzar([["/entrar", 3], ["/profesionales", 1], ["/privacidad", 0.3]])] : ["/"], ...origenDe(o) });
  }
  // Pacientes en la app.
  for (const p of pacientes) {
    if (p.altaFecha > fecha || !si(p.activo * (finDeSemana ? 0.8 : 1) * 0.8)) continue;
    const inicio = diasAtras(d, pesoAzar([[7, 2], [8, 2], [13, 1], [14, 1], [20, 3], [21, 3], [22, 2]]));
    if (inicio > AHORA) continue;
    const rutas = Array.from({ length: ent(1, 5) }, () => pesoAzar(RUTAS_APP.map(([r, w]) => [r, w * (r === "/membresia" && !p.plan ? 2 : 1)])));
    sesion({ visitante: p.visitante, usuario: p.uid, inicio, rutas: [rutas[0] === "/inicio" ? "/inicio" : "/inicio", ...rutas.slice(1)] });
  }
  // Médicos y equipo en días hábiles.
  if (!finDeSemana) {
    for (const m of medicos) {
      m.visitante ??= nuevoId();
      for (let k = 0; k < ent(1, 3); k++) {
        const inicio = diasAtras(d, ent(8, 19));
        if (inicio < AHORA) sesion({ visitante: m.visitante, usuario: m.uid, inicio, dispositivo: "escritorio", rutas: Array.from({ length: ent(2, 6) }, () => pesoAzar(RUTAS_MED)).map((r) => (r === "/medico/pacientes/x" ? `/medico/pacientes/${uno(pacientes.filter((p) => p.medico === m)).uid}` : r)) });
      }
    }
    for (const [rol, e] of Object.entries(equipo)) {
      e.visitante ??= nuevoId();
      const inicio = diasAtras(d, ent(9, 17));
      if (inicio < AHORA && si(0.85)) sesion({ visitante: e.visitante, usuario: e.uid, inicio, dispositivo: "escritorio", rutas: Array.from({ length: ent(2, 6) }, () => uno(RUTAS_ADM[rol])) });
    }
  }
}
await insertar("eventos_uso", ev, ["creado", "visitante", "sesion", "usuario", "tipo", "area", "ruta", "referente", "utm", "dispositivo"]);
console.log("eventos de uso", ev.length);

// ---------------------------------------------------------------- Resumen
const { rows: resumen } = await q(`select
  (select count(*) from equipo) equipo, (select count(*) from medicos) medicos, (select count(*) from expedientes) pacientes,
  (select count(distinct paciente_id) from suscripciones where estado='activa' and fin >= current_date) socios,
  (select sum(precio_mensual) from suscripciones where estado='activa' and fin >= current_date) mrr,
  (select count(*) from pedidos) pedidos, (select sum(total) from pedidos where pagado_en is not null and estado <> 'cancelado') ventas,
  (select count(*) from citas) citas, (select count(*) from lotes) lotes, (select sum(stock) from productos) piezas,
  (select count(*) from productos where stock <= stock_minimo) bajo_minimo, (select count(*) from crm_contactos) contactos`);
console.log(resumen[0]);
const demos = pacientes.filter((p) => p.demo).map((p) => ({ correo: p.correo, nombre: p.nombre, plan: p.demo, medico: p.medico?.nombre ?? null }));
fs.writeFileSync(new URL("./credenciales.json", import.meta.url), JSON.stringify({ CLAVES, equipo: Object.fromEntries(Object.entries(equipo).map(([k, v]) => [k, { correo: v.correo, nombre: v.nombre }])), medicos: medicos.map((m) => ({ correo: `${m.corto}@${DOMINIO}`, nombre: m.nombre, especialidad: m.especialidad })), demos }, null, 2));
await db.end();
