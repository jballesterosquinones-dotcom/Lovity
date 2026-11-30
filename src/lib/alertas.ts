import { BIOMARCADOR_POR_CLAVE } from "@/data/biomarcadores";
import { direccionFueraDeRango, formatoNumero, valoresActuales, valoresParaMedico } from "@/lib/calculos";
import { alertaEfectos, diasEntre, retrasoAplicacion, sumarDias, tieneRegistro } from "@/lib/registro";
import type { Datos } from "@/lib/tipos";

/**
 * Alertas de seguimiento para el médico, calculadas con las mismas reglas que ve el paciente en su app.
 * Severidad: "risk" pide atención pronto, "warn" seguimiento y "info" es un recordatorio.
 */
export type Severidad = "risk" | "warn" | "info";
export type Alerta = { id: string; severidad: Severidad; titulo: string; detalle: string };

const PESO: Record<Severidad, number> = { risk: 2, warn: 1, info: 0 };

/** Último día con algo registrado por la persona: registro diario, medidas o aplicaciones. */
export function ultimaActividad(d: Datos): string | null {
  const r = d.registro;
  const fechas = [
    ...Object.entries(r?.dias ?? {})
      .filter(([, dia]) => tieneRegistro(dia))
      .map(([f]) => f),
    ...(r?.medidas ?? []).map((m) => m.fecha),
    ...(r?.tratamientos ?? []).flatMap((t) => t.aplicaciones.map((a) => a.fecha)),
  ];
  return fechas.sort().at(-1) ?? null;
}

export function calcularAlertas(d: Datos, hoy: string): Alerta[] {
  const alertas: Alerta[] = [];
  const perfil = d.perfil;

  // Laboratorios fuera de rango que ameritan consulta (mismas guías que ve el paciente).
  if (perfil) {
    const valores = valoresActuales(d.mediciones, perfil);
    const urgentes = valoresParaMedico(valores, perfil.sexo);
    for (const { b, v, g } of urgentes) {
      alertas.push({
        id: `lab-${v.clave}`,
        severidad: g.urgencia === "urgente" ? "risk" : "warn",
        titulo: `${b.nombre}: ${formatoNumero(v.valor, v.valor < 10 ? 1 : 0)} ${b.unidad}`,
        detalle: `${g.urgencia === "urgente" ? "Valor de atención urgente" : "Fuera de rango"} · ${v.fecha}`,
      });
    }
    // El resto de los valores fuera de rango, agrupados en un solo recordatorio.
    const otros = Object.values(valores).filter((v) => {
      const b = BIOMARCADOR_POR_CLAVE[v.clave];
      return b && !urgentes.some((u) => u.v.clave === v.clave) && direccionFueraDeRango(b, v.valor, perfil.sexo);
    });
    if (otros.length)
      alertas.push({ id: "lab-rango", severidad: "info", titulo: `${otros.length} ${otros.length === 1 ? "valor" : "valores"} fuera de rango`, detalle: otros.map((v) => nombreBiomarcador(v.clave)).join(", ") });
    const ultimoEstudio = d.mediciones.map((m) => m.fecha).sort().at(-1);
    if (!ultimoEstudio) alertas.push({ id: "lab-sin", severidad: "info", titulo: "Sin estudios de laboratorio", detalle: "Aún no captura resultados." });
    else if (diasEntre(ultimoEstudio, hoy) > 180)
      alertas.push({ id: "lab-viejo", severidad: "info", titulo: "Estudios con más de 6 meses", detalle: `Últimos: ${ultimoEstudio}` });
  } else {
    alertas.push({ id: "perfil", severidad: "info", titulo: "Perfil incompleto", detalle: "El paciente aún no llena sus datos básicos." });
  }

  // Tratamientos activos: dosis atrasadas y efectos fuertes.
  for (const t of (d.registro?.tratamientos ?? []).filter((x) => x.estado === "activo")) {
    const retraso = retrasoAplicacion(t, hoy);
    if (retraso && retraso.dias >= 2)
      alertas.push({ id: `dosis-${t.id}`, severidad: retraso.dias >= 7 ? "risk" : "warn", titulo: `${t.nombre}: dosis atrasada`, detalle: `${retraso.dias} días de retraso` });
    const recientes = t.efectos.filter((e) => e.fecha >= sumarDias(hoy, -14));
    if (recientes.length && alertaEfectos({ ...t, efectos: recientes }))
      alertas.push({ id: `efectos-${t.id}`, severidad: "risk", titulo: `${t.nombre}: efecto fuerte reportado`, detalle: recientes.filter((e) => e.intensidad === "fuerte").flatMap((e) => e.lista).join(", ") });
  }

  // Constancia: días sin registrar nada.
  const ultima = ultimaActividad(d);
  if (!ultima) alertas.push({ id: "actividad-nunca", severidad: "info", titulo: "Sin registros todavía", detalle: "No ha registrado comidas, peso ni aplicaciones." });
  else {
    const dias = diasEntre(ultima, hoy);
    if (dias >= 7) alertas.push({ id: "actividad", severidad: dias >= 14 ? "risk" : "warn", titulo: "Sin actividad reciente", detalle: `Último registro hace ${dias} días` });
  }

  // Peso: subida o bajada brusca en los últimos 30 días.
  const pesos = (d.registro?.medidas ?? []).filter((m) => m.pesoKg && m.fecha >= sumarDias(hoy, -30));
  if (pesos.length >= 2) {
    const [primero, ultimoPeso] = [pesos[0].pesoKg!, pesos.at(-1)!.pesoKg!];
    const cambio = ultimoPeso - primero;
    if (cambio >= 2) alertas.push({ id: "peso-sube", severidad: "warn", titulo: `Subió ${formatoNumero(cambio)} kg en 30 días`, detalle: `${formatoNumero(primero)} → ${formatoNumero(ultimoPeso)} kg` });
    else if (-cambio / primero >= 0.08)
      alertas.push({ id: "peso-baja", severidad: "warn", titulo: `Bajó ${formatoNumero(-cambio)} kg en 30 días`, detalle: "Pérdida rápida: revisar tolerancia y nutrición" });
  }

  return alertas.sort((a, b) => PESO[b.severidad] - PESO[a.severidad]);
}

/** Severidad más alta de una lista (para ordenar pacientes). */
export const severidadMaxima = (alertas: Alerta[]): Severidad | null => alertas[0]?.severidad ?? null;

export const nombreBiomarcador = (clave: string) => BIOMARCADOR_POR_CLAVE[clave]?.nombre ?? clave;
