"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarCheck, ChevronDown, Ellipsis, Pill, Syringe, TriangleAlert, Trash2 } from "lucide-react";
import { Badge, Boton, BotonLink, Card, Confirmar } from "@/components/kit";
import { BarraEtapa, ChipProxima, estadoProxima, PanelAplicacion, PanelSintomas, TiraSemana } from "@/components/progreso/registro-tratamiento";
import { ESTADO, FormAvance, FormDosis } from "@/components/progreso/tratamientos";
import { fechaLarga, formatoNumero, hoyISO } from "@/lib/calculos";
import { alertaEfectos, dosisActual, semanaDeTratamiento, siguienteZona, sumarDias, type EstadoTratamiento, type Registro, type Tratamiento } from "@/lib/registro";
import { borrarTratamiento, guardarTratamiento } from "@/lib/store";
import { cn } from "@/lib/utils";

const PUNTAJES = ["Peor", "Igual", "Algo mejor", "Mejor", "Mucho mejor"];

/** Tarjeta de un tratamiento en Mi progreso: estado visual, registro en un paso y resumen. */
export function TarjetaTratamiento({ t, registro }: { t: Tratamiento; registro: Registro }) {
  const hoy = hoyISO();
  const [panel, setPanel] = useState<"aplicacion" | "sintomas" | "avance" | "dosis" | null>(null);
  const alerta = alertaEfectos({ ...t, efectos: t.efectos.filter((e) => e.fecha >= sumarDias(hoy, -7)) });
  const estado = estadoProxima(t, hoy);
  // Se abre sola cuando toca o va atrasada; después de eso, la persona decide (no se cierra al registrar).
  const [abierta, setAbierta] = useState(estado.tono === "hoy" || estado.tono === "atrasada");
  const pesoActual = registro.medidas.filter((m) => m.pesoKg && m.fecha >= t.inicio).at(-1)?.pesoKg;
  const cambioPeso = t.pesoInicio && pesoActual ? pesoActual - t.pesoInicio : null;
  const Icono = t.tipo === "peptido" ? Syringe : Pill;
  const activo = t.estado === "activo";
  const aplicadaHoy = t.aplicaciones.some((a) => a.fecha === hoy);
  const ultimoAvance = [...(t.avances ?? [])].sort((a, b) => a.fecha.localeCompare(b.fecha)).at(-1);
  const cambiarEstado = (estado: EstadoTratamiento) =>
    guardarTratamiento({ ...t, estado, ...(estado === "activo" && t.estado === "planeado" ? { inicio: hoy } : {}), ...(estado === "terminado" ? { fin: hoy } : {}) });
  const registrarHoy = () =>
    guardarTratamiento({ ...t, aplicaciones: [...t.aplicaciones, { fecha: hoy, cantidad: dosisActual(t), zona: t.tipo === "peptido" ? siguienteZona(t) : undefined }] });

  return (
    <Card className={cn("p-0", estado.tono === "atrasada" && "border-risk/30")}>
      <details className="group" open={abierta} onToggle={(e) => setAbierta(e.currentTarget.open)}>
        <summary className="flex cursor-pointer list-none items-start gap-4 p-5 sm:p-6">
          <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl", estado.tono === "hoy" ? "bg-primary text-primary-foreground" : estado.tono === "atrasada" ? "bg-risk-soft text-risk" : "bg-primary-soft text-primary")}>
            <Icono className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-semibold">{t.nombre}</h3>
              <Badge tone={ESTADO[t.estado].tono}>{ESTADO[t.estado].texto}</Badge>
              {!t.indicadoPorMedico && <Badge tone="warn">Sin indicación médica</Badge>}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
              <ChipProxima t={t} />
              {activo && (
                <span className="text-xs text-muted-foreground">
                  Semana {semanaDeTratamiento(t, hoy)}
                  {dosisActual(t) && ` · ${dosisActual(t)}`}
                </span>
              )}
            </div>
            {t.estado !== "planeado" && (
              <div className="mt-3">
                <TiraSemana t={t} hoy={hoy} />
              </div>
            )}
            {alerta && (
              <p className="mt-3 flex gap-2 text-sm font-medium text-risk">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {alerta}
              </p>
            )}
          </div>
          <ChevronDown className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
        </summary>

        <div className="space-y-5 border-t px-5 py-5 text-sm sm:px-6">
          {!t.indicadoPorMedico && t.tipo === "peptido" && t.estado !== "terminado" && (
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-warn/25 bg-warn-soft px-4 py-3 text-warn">
              Lo registraste sin indicación médica. Un médico puede valorar si te conviene y con qué dosis.
              <Link href="/especialistas" className="font-semibold underline underline-offset-2">
                Encuentra a quién consultar
              </Link>
            </p>
          )}
          {/* Acción principal */}
          {t.estado === "planeado" && (
            <div className="flex flex-wrap gap-2">
              <Boton onClick={() => cambiarEstado("activo")}>Empecé hoy</Boton>
              <Boton variant="secondary" onClick={() => cambiarEstado("terminado")}>
                Ya no lo voy a usar
              </Boton>
            </div>
          )}
          {activo && panel !== "aplicacion" && (
            <div className="flex flex-wrap gap-2">
              {aplicadaHoy ? (
                <Boton variant="secondary" disabled>
                  <CalendarCheck className="size-4" aria-hidden /> {t.tipo === "peptido" ? "Aplicación de hoy registrada" : "Toma de hoy registrada"}
                </Boton>
              ) : (
                <Boton onClick={registrarHoy}>
                  <CalendarCheck className="size-4" aria-hidden />
                  {t.tipo === "peptido" ? `Me la apliqué hoy · ${siguienteZona(t).toLowerCase()}` : "La tomé hoy"}
                </Boton>
              )}
              <Boton variant="secondary" onClick={() => setPanel("aplicacion")}>
                {t.tipo === "peptido" ? "Registrar con detalle" : "Registrar otra fecha"}
              </Boton>
              <Boton variant="secondary" onClick={() => setPanel(panel === "sintomas" ? null : "sintomas")}>
                Síntomas
              </Boton>
              <Boton variant="secondary" onClick={() => setPanel(panel === "avance" ? null : "avance")}>
                ¿Cómo vas?
              </Boton>
            </div>
          )}
          {t.estado === "pausado" && <Boton onClick={() => cambiarEstado("activo")}>Reanudar</Boton>}

          {panel === "aplicacion" && <PanelAplicacion t={t} onListo={() => setPanel(null)} />}
          {panel === "sintomas" && <PanelSintomas t={t} onListo={() => setPanel(null)} />}
          {panel === "avance" && <FormAvance t={t} onListo={() => setPanel(null)} />}
          {panel === "dosis" && <FormDosis t={t} onListo={() => setPanel(null)} />}

          {activo && (
            <div className="rounded-xl bg-muted/60 p-4">
              <BarraEtapa t={t} hoy={hoy} />
              {!t.tipo || t.tipo !== "peptido" || (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>
                    Dosis registrada: <strong className="text-foreground">{dosisActual(t) || "sin registrar"}</strong>
                  </span>
                  <button type="button" onClick={() => setPanel(panel === "dosis" ? null : "dosis")} className="font-semibold text-primary hover:underline">
                    Ajustar dosis
                  </button>
                </div>
              )}
              {t.tipo === "suplemento" && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>
                    Dosis registrada: <strong className="text-foreground">{dosisActual(t) || "sin registrar"}</strong>
                  </span>
                  <button type="button" onClick={() => setPanel(panel === "dosis" ? null : "dosis")} className="font-semibold text-primary hover:underline">
                    Ajustar dosis
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Resumen en cifras */}
          {t.estado !== "planeado" && (
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Cifra etiqueta={t.tipo === "peptido" ? "Aplicaciones" : "Tomas"} valor={String(t.aplicaciones.length)} nota={t.aplicaciones.length ? `última ${fechaLarga(t.aplicaciones.at(-1)!.fecha)}` : "ninguna aún"} />
              <Cifra etiqueta="Síntomas" valor={String(t.efectos.length)} nota={t.efectos.length ? `último: ${t.efectos.at(-1)!.lista[0].toLowerCase()}` : "sin molestias registradas"} />
              <Cifra etiqueta={t.objetivo ? t.objetivo : "Cómo vas"} valor={ultimoAvance ? `${ultimoAvance.puntaje}/5` : "—"} nota={ultimoAvance ? PUNTAJES[ultimoAvance.puntaje - 1] : "registra tu avance"} />
              <Cifra etiqueta="Peso" valor={cambioPeso === null ? (t.pesoInicio ? `${formatoNumero(t.pesoInicio)} kg` : "—") : `${cambioPeso > 0 ? "+" : ""}${formatoNumero(cambioPeso)} kg`} nota={cambioPeso === null ? "desde que empezaste" : `${formatoNumero(t.pesoInicio!)} → ${formatoNumero(pesoActual!)} kg`} />
            </dl>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
            <BotonLink href={`/progreso/tratamiento/${t.id}`} variant="secondary">
              Ver seguimiento completo <ArrowRight className="size-4" aria-hidden />
            </BotonLink>
            <details className="relative">
              <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm text-muted-foreground hover:bg-muted">
                <Ellipsis className="size-4" aria-hidden /> Más
              </summary>
              <div className="absolute right-0 z-10 mt-1 flex w-52 flex-col rounded-xl border bg-card p-1 shadow-card">
                {t.tipo === "peptido" && (
                  <Link href={`/peptidos#p-${t.ref}`} className="rounded-lg px-3 py-2 text-left text-sm hover:bg-muted">
                    Ver la ficha del péptido
                  </Link>
                )}
                {activo && (
                  <button type="button" onClick={() => cambiarEstado("pausado")} className="rounded-lg px-3 py-2 text-left text-sm hover:bg-muted">
                    Pausar
                  </button>
                )}
                {t.estado !== "terminado" && t.estado !== "planeado" && (
                  <button type="button" onClick={() => cambiarEstado("terminado")} className="rounded-lg px-3 py-2 text-left text-sm hover:bg-muted">
                    Terminar
                  </button>
                )}
                <Confirmar
                  titulo="¿Borrar este tratamiento?"
                  descripcion="Se borrarán sus dosis, aplicaciones, síntomas y avances registrados. Esta acción no se puede deshacer."
                  accion="Borrar"
                  onConfirmar={() => borrarTratamiento(t.id)}
                  trigger={
                    <button type="button" className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-left text-sm text-risk hover:bg-risk-soft">
                      <Trash2 className="size-4" aria-hidden /> Borrar
                    </button>
                  }
                />
              </div>
            </details>
          </div>
        </div>
      </details>
    </Card>
  );
}

function Cifra({ etiqueta, valor, nota }: { etiqueta: string; valor: string; nota?: string }) {
  return (
    <div className="rounded-xl border bg-card p-3">
      <dt className="truncate text-xs text-muted-foreground">{etiqueta}</dt>
      <dd className="mt-0.5 font-heading text-xl font-medium tabular-nums">{valor}</dd>
      {nota && <dd className="truncate text-[11px] text-muted-foreground">{nota}</dd>}
    </div>
  );
}
