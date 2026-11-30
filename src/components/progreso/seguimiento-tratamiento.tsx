"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CalendarCheck, ClipboardList, HeartPulse, LineChart, Pill, Syringe, TriangleAlert } from "lucide-react";
import { Badge, Boton, Card, PageHeader, SeccionTitulo } from "@/components/kit";
import { PanelAplicacion, PanelSintomas } from "@/components/progreso/registro-tratamiento";
import { ESTADO, FormAvance, FormDosis } from "@/components/progreso/tratamientos";
import { BIOMARCADOR_POR_CLAVE } from "@/data/biomarcadores";
import { PEPTIDOS } from "@/data/peptidos";
import { USO_PEPTIDOS } from "@/data/uso-peptidos";
import { evaluarBiomarcador, fechaLarga, formatoNumero, hoyISO } from "@/lib/calculos";
import {
  alertaEfectos,
  analisisDesdeInicio,
  calendarioAplicaciones,
  cumplimientoAplicaciones,
  dosisActual,
  etapaEsquema,
  intervaloDias,
  proximaAplicacion,
  retrasoAplicacion,
  semanaDeTratamiento,
  siguienteZona,
  sumarDias,
  type Registro,
  type Tratamiento,
} from "@/lib/registro";
import { guardarTratamiento } from "@/lib/store";
import type { Datos } from "@/lib/tipos";
import { cn } from "@/lib/utils";

const DIAS = ["L", "M", "M", "J", "V", "S", "D"];
const PUNTAJES = ["Peor", "Igual", "Algo mejor", "Mejor", "Mucho mejor"];
const corto = (f: string) => `${Number(f.slice(8))}/${Number(f.slice(5, 7))}`;

/** Seguimiento completo de un tratamiento: aplicaciones, esquema, calendario, síntomas y avances. */
export function SeguimientoTratamiento({ datos, t }: { datos: Datos; t: Tratamiento }) {
  const hoy = hoyISO();
  const registro: Registro = { dias: {}, medidas: [], tratamientos: [], ...(datos.registro ?? {}) };
  const [accion, setAccion] = useState<"aplicacion" | "dosis" | "efectos" | "avance" | null>(null);
  const peptido = t.tipo === "peptido" ? PEPTIDOS.find((p) => p.id === t.ref) : undefined;
  const uso = t.tipo === "peptido" ? USO_PEPTIDOS[t.ref] : undefined;
  const proxima = proximaAplicacion(t);
  const retraso = retrasoAplicacion(t, hoy);
  const etapa = etapaEsquema(t, hoy);
  const cumplimiento = cumplimientoAplicaciones(t, hoy);
  const calendario = calendarioAplicaciones(t, hoy, 8);
  const alerta = alertaEfectos({ ...t, efectos: t.efectos.filter((e) => e.fecha >= sumarDias(hoy, -7)) });
  const pesoActual = registro.medidas.filter((m) => m.pesoKg && m.fecha >= t.inicio).at(-1)?.pesoKg;
  const cambioPeso = t.pesoInicio && pesoActual ? pesoActual - t.pesoInicio : null;
  const analisis = peptido ? analisisDesdeInicio(t, datos.mediciones, peptido.valoresClave) : [];
  const avances = [...(t.avances ?? [])].sort((a, b) => a.fecha.localeCompare(b.fecha));
  const Icono = t.tipo === "peptido" ? Syringe : Pill;
  const cada = intervaloDias(t);
  const activo = t.estado === "activo";

  const registrarHoy = () => {
    if (t.aplicaciones.some((a) => a.fecha === hoy)) return;
    guardarTratamiento({ ...t, aplicaciones: [...t.aplicaciones, { fecha: hoy, cantidad: dosisActual(t), zona: t.tipo === "peptido" ? siguienteZona(t) : undefined }] });
  };

  return (
    <>
      <Link href="/progreso#tratamientos" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Mi progreso
      </Link>
      <PageHeader eyebrow="Seguimiento de tu tratamiento" title={t.nombre} description={t.objetivo ? `Lo que esperas mejorar: ${t.objetivo}.` : undefined}>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={ESTADO[t.estado].tono}>{ESTADO[t.estado].texto}</Badge>
          {!t.indicadoPorMedico && <Badge tone="warn">Sin indicación médica</Badge>}
          {peptido && (
            <Link href={`/peptidos#p-${peptido.id}`} className="text-sm font-semibold text-primary hover:underline">
              Ver la ficha del péptido
            </Link>
          )}
        </div>
      </PageHeader>

      <div className="space-y-12">
        {/* Estado de hoy */}
        <section aria-labelledby="estado">
          <SeccionTitulo id="estado">Dónde vas</SeccionTitulo>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Dato etiqueta="Semana de tratamiento" valor={t.estado === "planeado" ? "—" : String(semanaDeTratamiento(t, hoy))} nota={t.estado === "planeado" ? `Empieza el ${fechaLarga(t.inicio)}` : `desde el ${fechaLarga(t.inicio)}`} />
            <Dato etiqueta="Dosis actual" valor={dosisActual(t) || "—"} nota={etapa ? `etapa ${etapa.indice + 1} de ${USO_PEPTIDOS[t.ref].esquema!.etapas.length} según la etiqueta` : undefined} />
            <Dato
              etiqueta={t.tipo === "peptido" ? "Próxima aplicación" : "Próxima toma"}
              valor={!activo ? "—" : proxima ? (proxima <= hoy ? "Hoy" : corto(proxima)) : "Cuando la necesites"}
              nota={proxima && proxima > hoy ? fechaLarga(proxima) : retraso && retraso.dias > 0 ? `${retraso.dias} ${retraso.dias === 1 ? "día" : "días"} de retraso` : cada ? `cada ${cada === 1 ? "día" : cada === 7 ? "semana" : `${cada} días`}` : undefined}
              destacado={!!proxima && proxima <= hoy}
            />
            <Dato etiqueta="Constancia" valor={cumplimiento.porcentaje === null ? "—" : `${cumplimiento.porcentaje}%`} nota={cumplimiento.esperadas ? `${cumplimiento.hechas} de ${cumplimiento.esperadas} que tocaban` : `${cumplimiento.hechas} registradas`} />
          </div>

          {retraso?.consejo && (
            <p className="mt-3 flex items-start gap-2 rounded-xl border border-warn/25 bg-warn-soft px-4 py-3 text-sm text-warn">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>
                <strong>Dosis atrasada {retraso.dias} {retraso.dias === 1 ? "día" : "días"}.</strong> Según la etiqueta: {retraso.consejo}
              </span>
            </p>
          )}
          {alerta && (
            <p className="mt-3 flex items-start gap-2 rounded-xl border border-risk/25 bg-risk-soft px-4 py-3 text-sm font-medium text-risk">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {alerta}
            </p>
          )}

          <div className="mt-4 flex flex-wrap gap-2">
            {t.estado === "planeado" && <Boton onClick={() => guardarTratamiento({ ...t, estado: "activo", inicio: hoy })}>Empecé hoy</Boton>}
            {activo && (
              <>
                {t.aplicaciones.some((a) => a.fecha === hoy) ? (
                  <Boton variant="secondary" disabled>
                    <CalendarCheck className="size-4" aria-hidden /> {t.tipo === "peptido" ? "Aplicación de hoy registrada" : "Toma de hoy registrada"}
                  </Boton>
                ) : (
                  <Boton onClick={registrarHoy}>
                    <CalendarCheck className="size-4" aria-hidden /> {t.tipo === "peptido" ? `Me la apliqué hoy${t.tipo === "peptido" ? ` · ${siguienteZona(t).toLowerCase()}` : ""}` : "La tomé hoy"}
                  </Boton>
                )}
                <Boton variant="secondary" onClick={() => setAccion(accion === "aplicacion" ? null : "aplicacion")}>
                  Registrar con detalle
                </Boton>
                <Boton variant="secondary" onClick={() => setAccion(accion === "efectos" ? null : "efectos")}>
                  Registrar síntomas
                </Boton>
                <Boton variant="secondary" onClick={() => setAccion(accion === "avance" ? null : "avance")}>
                  Registrar avance
                </Boton>
                <Boton variant="secondary" onClick={() => setAccion(accion === "dosis" ? null : "dosis")}>
                  Cambió mi dosis
                </Boton>
              </>
            )}
          </div>
          <div className="mt-3">
            {accion === "aplicacion" && <PanelAplicacion t={t} onListo={() => setAccion(null)} />}
            {accion === "dosis" && <FormDosis t={t} onListo={() => setAccion(null)} />}
            {accion === "efectos" && <PanelSintomas t={t} onListo={() => setAccion(null)} />}
            {accion === "avance" && <FormAvance t={t} onListo={() => setAccion(null)} />}
          </div>
        </section>

        {/* Esquema */}
        {t.tipo === "peptido" && (
          <section aria-labelledby="esquema">
            <SeccionTitulo id="esquema">Tu esquema</SeccionTitulo>
            {uso?.esquema ? (
              <Card>
                <p className="text-sm text-muted-foreground">
                  Según la etiqueta oficial ({uso.fuente}). Las fechas salen de tu fecha de inicio; tu médico puede ir más despacio o quedarse en una dosis menor.
                </p>
                <ol className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {uso.esquema.etapas.map((e, i) => {
                    const desde = sumarDias(t.inicio, (e.desdeSemana - 1) * 7);
                    const actual = etapa?.indice === i;
                    const pasada = etapa ? i < etapa.indice : false;
                    return (
                      <li key={e.desdeSemana} className={cn("rounded-xl border p-3 text-sm", actual ? "border-primary bg-primary-soft" : pasada ? "bg-muted/60 text-muted-foreground" : "bg-card")}>
                        <p className="flex items-center justify-between gap-2">
                          <strong>{e.cantidad}</strong>
                          {actual && <Badge tone="primary">Ahora</Badge>}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          Desde la semana {e.desdeSemana} · {fechaLarga(desde)}
                        </p>
                      </li>
                    );
                  })}
                </ol>
                {etapa?.siguiente && activo && (
                  <p className="mt-4 text-sm leading-relaxed">
                    <ArrowRight className="mr-1.5 -mt-0.5 inline size-4 text-primary" aria-hidden />
                    Siguiente etapa: <strong>{etapa.siguiente.cantidad}</strong> a partir del {fechaLarga(etapa.siguiente.fecha)}, si tu médico lo confirma.
                  </p>
                )}
                {uso.nota && <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{uso.nota}</p>}
              </Card>
            ) : (
              <Card>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {uso?.nota ?? "No hay un esquema establecido en humanos para este péptido."} Aquí registras el esquema que sigues con tu médico
                  {cada ? ` (cada ${cada === 1 ? "día" : cada === 7 ? "semana" : `${cada} días`})` : ""}; la app te avisa cuándo toca la siguiente y lleva la cuenta.
                </p>
              </Card>
            )}
          </section>
        )}

        {/* Calendario */}
        <section aria-labelledby="calendario">
          <SeccionTitulo id="calendario">{t.tipo === "peptido" ? "Calendario de aplicaciones" : "Calendario de tomas"}</SeccionTitulo>
          <Card>
            <div className="grid w-fit max-w-full grid-cols-[auto_repeat(7,2rem)] gap-1.5 text-center text-xs sm:grid-cols-[auto_repeat(7,2.5rem)]">
              <span />
              {DIAS.map((d, i) => (
                <span key={i} className="text-muted-foreground" aria-hidden>
                  {d}
                </span>
              ))}
              {calendario.map((semana) => (
                <Semana key={semana[0].fecha} semana={semana} />
              ))}
            </div>
            <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <li className="flex items-center gap-1.5">
                <span className="size-3 rounded-sm bg-primary" /> Aplicada
              </li>
              <li className="flex items-center gap-1.5">
                <span className="size-3 rounded-sm border-2 border-risk/60" /> Tocaba y no se registró
              </li>
              <li className="flex items-center gap-1.5">
                <span className="size-3 rounded-sm border-2 border-primary border-dashed" /> Próxima
              </li>
            </ul>
            {t.aplicaciones.length > 0 && (
              <details className="group mt-4">
                <summary className="cursor-pointer list-none text-sm font-medium text-primary">
                  <span className="group-open:hidden">Ver todas las aplicaciones ({t.aplicaciones.length})</span>
                  <span className="hidden group-open:inline">Ocultar la lista</span>
                </summary>
                <ul className="mt-3 divide-y text-sm">
                  {[...t.aplicaciones].reverse().map((a, i) => (
                    <li key={`${i}-${a.fecha}`} className="flex flex-wrap items-center justify-between gap-2 py-2">
                      <span>{fechaLarga(a.fecha)}</span>
                      <span className="text-muted-foreground">
                        {a.cantidad || "sin dosis anotada"}
                        {a.zona && ` · ${a.zona.toLowerCase()}`}
                      </span>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </Card>
        </section>

        {/* Síntomas */}
        <section aria-labelledby="sintomas">
          <SeccionTitulo id="sintomas" cuenta={t.efectos.length || undefined}>
            Síntomas y efectos
          </SeccionTitulo>
          <Card>
            {t.efectos.length ? (
              <ul className="divide-y text-sm">
                {[...t.efectos].reverse().map((e, i) => (
                  <li key={`${i}-${e.fecha}`} className="py-2.5">
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="text-muted-foreground">{fechaLarga(e.fecha)}</span>
                      <Badge tone={e.intensidad === "fuerte" ? "risk" : e.intensidad === "moderado" ? "warn" : "neutral"}>{e.intensidad}</Badge>
                    </p>
                    <p className="mt-1">{e.lista.join(", ")}</p>
                    {e.nota && <p className="mt-0.5 text-muted-foreground">{e.nota}</p>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">Aún no registras síntomas. Anota cualquier molestia el día que aparezca: así tu médico ve el patrón junto con las dosis.</p>
            )}
            {peptido && peptido.efectosAdversos.length > 0 && (
              <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
                <strong className="text-foreground">Lo que se ha descrito con {peptido.nombre.split(" (")[0]}:</strong> {peptido.efectosAdversos.join("; ").toLowerCase()}.
              </p>
            )}
          </Card>
        </section>

        {/* Avances */}
        <section aria-labelledby="avances">
          <SeccionTitulo id="avances">Tus avances</SeccionTitulo>
          <div className="grid gap-3 lg:grid-cols-2">
            <Card>
              <p className="flex items-center gap-2 text-sm font-medium">
                <LineChart className="size-4 text-primary" aria-hidden /> {t.objetivo ? `Cómo va "${t.objetivo}"` : "Cómo va lo que esperabas mejorar"}
              </p>
              {avances.length ? (
                <>
                  <GraficaAvances avances={avances} />
                  <ul className="mt-3 space-y-1 text-sm">
                    {[...avances].reverse().slice(0, 4).map((a, i) => (
                      <li key={`${i}-${a.fecha}`}>
                        <span className="text-muted-foreground">{corto(a.fecha)}</span> · <strong>{PUNTAJES[a.puntaje - 1]}</strong>
                        {a.nota && <span className="text-muted-foreground"> · {a.nota}</span>}
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="mt-2 text-sm text-muted-foreground">Cada semana o dos, registra cómo va lo que buscabas (de 1 a 5). Verás la tendencia aquí.</p>
              )}
            </Card>
            <Card>
              <p className="flex items-center gap-2 text-sm font-medium">
                <HeartPulse className="size-4 text-primary" aria-hidden /> Tus números desde que empezaste
              </p>
              <dl className="mt-3 space-y-2 text-sm">
                {t.pesoInicio && (
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted-foreground">Peso</dt>
                    <dd className="tabular-nums">
                      {formatoNumero(t.pesoInicio)} kg → {pesoActual ? `${formatoNumero(pesoActual)} kg` : "sin registro nuevo"}
                      {cambioPeso !== null && <strong className={cn("ml-2", cambioPeso < 0 ? "text-ok" : cambioPeso > 0 ? "text-warn" : "")}>{cambioPeso > 0 ? "+" : ""}{formatoNumero(cambioPeso)}</strong>}
                    </dd>
                  </div>
                )}
                {analisis.map((a) => {
                  const b = BIOMARCADOR_POR_CLAVE[a.clave];
                  if (!b) return null;
                  const est = a.despues ? evaluarBiomarcador(b, a.despues.valor, datos.perfil!.sexo) : undefined;
                  return (
                    <div key={a.clave} className="flex items-center justify-between gap-3">
                      <dt className="text-muted-foreground">{b.nombre.split(" (")[0]}</dt>
                      <dd className="text-right tabular-nums">
                        {a.antes ? formatoNumero(a.antes.valor, 2) : "—"} → {a.despues ? formatoNumero(a.despues.valor, 2) : "pendiente"} {b.unidad}
                        {est && <span className="ml-2 text-xs text-muted-foreground">{est.etiqueta}</span>}
                      </dd>
                    </div>
                  );
                })}
                {!t.pesoInicio && !analisis.length && <p className="text-muted-foreground">Registra tu peso en Mi progreso y sube tu siguiente estudio: aquí verás el antes y el después.</p>}
              </dl>
              {peptido && peptido.seguimiento.length > 0 && (
                <div className="mt-4 border-t pt-4">
                  <p className="flex items-center gap-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    <ClipboardList className="size-3.5" aria-hidden /> Lo que suele revisar tu médico
                  </p>
                  <ul className="mt-2 space-y-1 text-sm">
                    {peptido.seguimiento.map((s) => (
                      <li key={s.cuando}>
                        <strong>{s.cuando}:</strong> <span className="text-muted-foreground">{s.que}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Card>
          </div>
        </section>

        <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
          <Icono className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          Este seguimiento es para que tú y tu médico vean el patrón completo: dosis, constancia, síntomas y resultados. No sustituye sus indicaciones.
        </p>
      </div>
    </>
  );
}

function Dato({ etiqueta, valor, nota, destacado }: { etiqueta: string; valor: string; nota?: string; destacado?: boolean }) {
  return (
    <div className={cn("rounded-2xl border p-4 shadow-card", destacado ? "border-primary bg-primary-soft" : "bg-card")}>
      <p className="text-xs font-medium text-muted-foreground">{etiqueta}</p>
      <p className="mt-1 font-heading text-2xl font-medium tabular-nums">{valor}</p>
      {nota && <p className="mt-0.5 text-xs text-muted-foreground">{nota}</p>}
    </div>
  );
}

function Semana({ semana }: { semana: ReturnType<typeof calendarioAplicaciones>[number] }) {
  return (
    <>
      <span className="self-center pr-1 text-[11px] text-muted-foreground tabular-nums">{corto(semana[0].fecha)}</span>
      {semana.map((d) => {
        const estado = d.aplicada ? "aplicada" : d.proxima ? "próxima" : d.tocaba && !d.futuro ? "tocaba y no se registró" : d.futuro ? "" : "sin aplicación";
        return (
          <span
            key={d.fecha}
            title={`${fechaLarga(d.fecha)}${estado ? `: ${estado}` : ""}`}
            aria-label={`${fechaLarga(d.fecha)}${estado ? `: ${estado}` : ""}`}
            role="img"
            className={cn(
              "size-8 rounded-md border-2 sm:size-10",
              d.aplicada ? "border-primary bg-primary" : d.proxima ? "border-dashed border-primary bg-primary-soft" : d.tocaba && !d.futuro ? "border-risk/60 bg-risk-soft" : d.futuro ? "border-transparent bg-muted/40" : "border-transparent bg-muted",
            )}
          />
        );
      })}
    </>
  );
}

function GraficaAvances({ avances }: { avances: { fecha: string; puntaje: number }[] }) {
  const x = (i: number) => (avances.length === 1 ? 50 : (i / (avances.length - 1)) * 100);
  const y = (p: number) => 100 - ((p - 1) / 4) * 100;
  return (
    <figure className="mt-3">
      <div className="relative h-24" role="img" aria-label={avances.map((a) => `${corto(a.fecha)}: ${PUNTAJES[a.puntaje - 1]}`).join("; ")}>
        {[1, 3, 5].map((p) => (
          <span key={p} className="absolute left-0 right-0 border-t border-dashed border-border" style={{ top: `${y(p)}%` }} aria-hidden />
        ))}
        {avances.length > 1 && (
          <svg className="absolute inset-0 size-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
            <polyline fill="none" stroke="var(--primary)" strokeWidth="2" vectorEffect="non-scaling-stroke" points={avances.map((a, i) => `${x(i)},${y(a.puntaje)}`).join(" ")} />
          </svg>
        )}
        {avances.map((a, i) => (
          <span key={`${i}-${a.fecha}`} className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary ring-2 ring-card" style={{ left: `${x(i)}%`, top: `${y(a.puntaje)}%` }} aria-hidden />
        ))}
      </div>
      <figcaption className="mt-1 flex justify-between text-[11px] text-muted-foreground" aria-hidden>
        <span>{corto(avances[0].fecha)}</span>
        <span>1 peor · 5 mucho mejor</span>
        <span>{corto(avances.at(-1)!.fecha)}</span>
      </figcaption>
    </figure>
  );
}
