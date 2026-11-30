import { ESPECIALIDADES, type EnfoqueId, type EspecialidadId, type Especialista } from "@/data/especialistas";
import { valoresActuales, valoresParaMedico } from "@/lib/calculos";
import type { Contexto } from "@/lib/motor";
import type { Datos } from "@/lib/tipos";

/** A quién acudir según los datos de la persona: especialidad, por qué, qué preguntarle y qué enfoque buscar. */
export type Sugerencia = { especialidad: EspecialidadId; motivos: string[]; preguntas: string[]; prioridad: number; enfoques: EnfoqueId[] };

export function sugerirEspecialistas(c: Contexto, datos: Datos): Sugerencia[] {
  const out = new Map<EspecialidadId, Sugerencia>();
  const agregar = (especialidad: EspecialidadId, prioridad: number, motivo: string, preguntas: string[] = [], enfoques: EnfoqueId[] = []) => {
    const s = out.get(especialidad) ?? { especialidad, motivos: [], preguntas: [], prioridad: 0, enfoques: [] };
    if (!s.motivos.includes(motivo)) s.motivos.push(motivo);
    for (const p of preguntas) if (!s.preguntas.includes(p)) s.preguntas.push(p);
    for (const e of enfoques) if (!s.enfoques.includes(e)) s.enfoques.push(e);
    s.prioridad = Math.max(s.prioridad, prioridad);
    out.set(especialidad, s);
  };
  const mayor = (x: number | undefined, u: number) => x !== undefined && x >= u;

  // Tratamientos (péptidos) sin indicación médica: lo más importante.
  const sinMedico = (datos.registro?.tratamientos ?? []).filter((t) => t.tipo === "peptido" && !t.indicadoPorMedico && t.estado !== "terminado");
  if (sinMedico.length)
    agregar(
      "endocrinologia",
      100,
      `Registraste ${sinMedico.map((t) => t.nombre).join(" y ")} sin indicación médica.`,
      ["¿Es un tratamiento adecuado para mí y con qué dosis?", "¿Qué análisis debo hacerme antes y cada cuánto?"],
      ["glp1"],
    );

  // Resultados que ameritan ver a un médico.
  const urgentes = valoresParaMedico(valoresActuales(datos.mediciones, c.perfil), c.sexo);
  if (urgentes.length)
    agregar(
      "medicina_interna",
      urgentes.some((u) => u.g.urgencia === "urgente") ? 98 : 85,
      `Tienes ${urgentes.length === 1 ? "un resultado" : `${urgentes.length} resultados`} que conviene revisar con un médico: ${urgentes
        .slice(0, 3)
        .map((u) => u.b.nombre.split(" (")[0])
        .join(", ")}.`,
      ["¿Qué significan estos resultados y qué estudios siguen?"],
    );

  // Azúcar.
  const diabetes = mayor(c.v("glucosa"), 126) || mayor(c.v("hba1c"), 6.5) || c.tiene("diabetes");
  if (diabetes || mayor(c.v("glucosa"), 100) || mayor(c.v("hba1c"), 5.7) || c.tiene("prediabetes")) {
    agregar(
      "endocrinologia",
      diabetes ? 90 : 75,
      diabetes ? "Tu azúcar está en rango de diabetes o ya tienes el diagnóstico." : "Tu azúcar está en rango de prediabetes.",
      ["¿Necesito medicamento o basta con cambios de alimentación y ejercicio?"],
      ["diabetes"],
    );
    agregar("nutricion", 70, "Para bajar tu azúcar, la alimentación es lo que más pesa.", ["¿Cómo acomodo mis carbohidratos en el día?"], ["diabetes"]);
  }

  // Peso.
  if (c.imc >= 30 || (c.imc >= 27 && c.quiere("peso"))) {
    agregar(
      "nutricion",
      72,
      `Tu índice de masa corporal es ${c.imc.toFixed(1)} y quieres cuidar tu peso.`,
      ["¿Cuánto debería comer y cómo lo sostengo?"],
      ["obesidad", "composicion"],
    );
    agregar(
      "endocrinologia",
      65,
      "Con ese índice de masa corporal, un médico puede valorar si un medicamento para el peso es opción para ti.",
      ["¿Soy candidato a semaglutida o tirzepatida?"],
      ["obesidad", "glp1"],
    );
  }

  // Colesterol, riñón, hígado.
  if (mayor(c.v("ldl"), 160) || mayor(c.v("trigliceridos"), 200) || c.tiene("colesterol"))
    agregar("medicina_interna", 70, "Tu colesterol o tus triglicéridos están altos.", ["¿Necesito medicamento para el colesterol?"], ["colesterol"]);
  if ((c.v("tfge") !== undefined && c.v("tfge")! < 60) || c.tiene("renal") || c.tiene("hepatica"))
    agregar("medicina_interna", 80, "Tus riñones o tu hígado necesitan seguimiento médico.", [], ["renal"]);

  // Movimiento.
  const molestias = c.perfil.entrenamiento?.molestias ?? [];
  if (molestias.length)
    agregar(
      "fisioterapia",
      68,
      `Marcaste molestias en ${molestias.map((m) => ({ rodillas: "rodillas", espalda: "espalda baja", hombros: "hombros" })[m] ?? m).join(" y ")}.`,
      ["¿Qué ejercicios me convienen y cuáles evito?"],
      ["lesiones"],
    );
  if (c.tiene("cardiovascular") || (c.edad >= 50 && c.quiere("musculo")))
    agregar(
      "medicina_deporte",
      66,
      c.tiene("cardiovascular")
        ? "Tienes una condición del corazón: conviene una valoración antes de subir la intensidad."
        : "Antes de entrenar fuerte después de los 50, una valoración te da seguridad.",
      ["¿Hasta qué intensidad puedo entrenar?"],
      ["deportiva"],
    );
  if (c.quiere("musculo") || datos.entrenamiento) agregar("entrenamiento", 40, "Para aprender la técnica y progresar con tu plan de ejercicio.", [], ["fuerza"]);

  // Si no hay nada específico, un nutriólogo siempre ayuda a aterrizar el plan.
  if (!out.size) agregar("nutricion", 30, "Para aterrizar tu menú a tu día a día.");

  return [...out.values()].sort((a, b) => b.prioridad - a.prioridad);
}

/** Especialistas verificados de esa especialidad, primero los que atienden los enfoques que la persona necesita. */
export function especialistasPara(s: Sugerencia, lista: Especialista[]): { e: Especialista; coinciden: EnfoqueId[] }[] {
  return lista
    .filter((e) => e.especialidad === s.especialidad)
    .map((e) => ({ e, coinciden: e.enfoques.filter((x) => s.enfoques.includes(x)) }))
    .sort((a, b) => b.coinciden.length - a.coinciden.length);
}

/** Enlace de WhatsApp con un mensaje listo para enviar. */
export function enlaceWhatsApp(e: Pick<Especialista, "whatsapp">): string | null {
  const digitos = (e.whatsapp ?? "").replace(/\D/g, "").slice(-10);
  if (digitos.length !== 10) return null;
  const texto = "Hola, te encontré en EleviaMD y me gustaría agendar una consulta.";
  return `https://wa.me/52${digitos}?text=${encodeURIComponent(texto)}`;
}

export const enlaceMapa = (e: Pick<Especialista, "domicilio" | "municipio">) =>
  e.domicilio ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${e.domicilio}, ${e.municipio}, Jalisco`)}` : null;

export const nombreEspecialidad = (id: EspecialidadId) => ESPECIALIDADES[id].nombre;

/** Iniciales para la foto de respaldo: "Dra. Ana López Ruiz" → "AL". */
export const iniciales = (nombre: string) =>
  nombre
    .replace(/^(Dra?\.|Mtr[oa]\.|Lic\.|L\.N\.)\s+/i, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
