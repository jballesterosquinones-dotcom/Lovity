import { CONDICIONES, MEDICAMENTOS } from "@/data/cuestionario";
import type { Respuestas } from "@/data/historia-clinica";
import { cliente } from "@/lib/nube";
import type { Datos } from "@/lib/tipos";

/** Historia clínica: el paciente contesta el interrogatorio; el médico lo completa, explora, diagnostica y firma. */

export type EstadoHistoria = "borrador" | "enviada" | "firmada";
export type Historia = {
  paciente_id: string;
  interrogatorio: Respuestas;
  medico: Respuestas;
  estado: EstadoHistoria;
  paciente_actualizado: string | null;
  enviada_en: string | null;
  medico_id: string | null;
  medico_actualizado: string | null;
  firmada_en: string | null;
  firma: { nombre: string; cedula: string; especialidad: string } | null;
};

export const ESTADO_HISTORIA: Record<EstadoHistoria, string> = { borrador: "En captura", enviada: "Enviada al médico", firmada: "Firmada por el médico" };

export async function historiaDe(uid: string): Promise<Historia | null> {
  const r = await cliente().from("historias_clinicas").select("*").eq("paciente_id", uid).maybeSingle();
  if (r.error) throw r.error;
  return r.data as Historia | null;
}

/** Guarda el interrogatorio (paciente) — y el estado si se envía. */
export async function guardarInterrogatorio(uid: string, interrogatorio: Respuestas, estado?: EstadoHistoria) {
  const r = await cliente().from("historias_clinicas").upsert({ paciente_id: uid, interrogatorio, ...(estado ? { estado } : {}) });
  if (r.error) throw r.error;
}

/** Guarda lo del médico (interrogatorio corregido y sus secciones); con `firmar` queda firmada con su cédula. */
export async function guardarHistoriaMedico(uid: string, interrogatorio: Respuestas, medico: Respuestas, estado?: EstadoHistoria) {
  // Al firmar (o volver a firmar) se limpia la fecha para que la base registre la firma nueva con la cédula vigente.
  const r = await cliente().from("historias_clinicas").upsert({ paciente_id: uid, interrogatorio, medico, ...(estado ? { estado } : {}), ...(estado === "firmada" ? { firmada_en: null } : {}) });
  if (r.error) throw r.error;
}

const nombres = (ids: readonly string[], catalogo: readonly { id: string; texto: string }[]) => ids.map((id) => catalogo.find((c) => c.id === id)?.texto ?? id);

// Condiciones de la app → opciones de la historia clínica.
const CONDICION_A_HISTORIA: Record<string, string> = {
  diabetes: "Diabetes tipo 2",
  prediabetes: "Prediabetes / resistencia a la insulina",
  hipertension: "Presión alta",
  colesterol: "Colesterol o triglicéridos altos",
  cardiovascular: "Enfermedad del corazón",
  renal: "Enfermedad de los riñones",
  tiroides: "Hipotiroidismo o hipertiroidismo",
  cancer: "Cáncer",
  pancreatitis: "Pancreatitis",
  trastorno_alimentario: "Trastorno de la conducta alimentaria",
};

/** Llena por adelantado lo que el paciente ya dio en la app (perfil y estilo de vida) para no preguntarlo dos veces. */
export function precargar(r: Respuestas, datos: Datos | null, nombreCompleto?: string | null): Respuestas {
  const p = datos?.perfil;
  if (!p) return r;
  const copia: Respuestas = JSON.parse(JSON.stringify(r));
  const poner = (sec: string, id: string, v: unknown) => {
    copia[sec] ??= {};
    if (copia[sec][id] === undefined || copia[sec][id] === "") copia[sec][id] = v;
  };
  if (nombreCompleto || p.nombre) poner("ficha", "nombre", nombreCompleto && nombreCompleto.includes(" ") ? nombreCompleto : p.nombre);
  poner("ficha", "nacimiento", p.fechaNacimiento);
  poner("ficha", "sexo", p.sexo === "F" ? "Mujer" : "Hombre");
  const enf = (p.condiciones ?? []).map((c) => CONDICION_A_HISTORIA[c]).filter(Boolean);
  if (enf.length) poner("patologicos", "enfermedades", enf);
  const otras = nombres((p.condiciones ?? []).filter((c) => !CONDICION_A_HISTORIA[c]), CONDICIONES);
  if (otras.length) poner("patologicos", "enfermedades_detalle", `También: ${otras.join(", ")}.`);
  const meds = nombres(p.medicamentos ?? [], MEDICAMENTOS);
  if (meds.length) poner("patologicos", "medicamentos", meds.map((m) => ({ nombre: m, dosis: "", frecuencia: "" })));
  if (p.alimentacion?.patron) poner("no_patologicos", "alimentacion", { omnivoro: "Como de todo", vegetariano: "Vegetariana", vegano: "Vegana" }[p.alimentacion.patron] ?? undefined);
  if (p.alimentacion?.alergias?.length) poner("patologicos", "alergia_otras", { respuesta: "si", detalle: `Alimentos: ${p.alimentacion.alergias.join(", ")}` });
  return copia;
}

/** Somatometría inicial para la exploración (peso y talla del perfil). */
export function precargarExploracion(m: Respuestas, datos: Datos | null): Respuestas {
  const p = datos?.perfil;
  if (!p) return m;
  const copia: Respuestas = JSON.parse(JSON.stringify(m));
  copia.exploracion ??= {};
  const peso = [...(datos?.registro?.medidas ?? [])].filter((x) => x.pesoKg).sort((a, b) => a.fecha.localeCompare(b.fecha)).at(-1)?.pesoKg ?? p.pesoKg;
  copia.exploracion.peso ??= peso;
  copia.exploracion.talla ??= p.estaturaCm;
  return copia;
}
