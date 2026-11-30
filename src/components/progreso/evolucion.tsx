"use client";

import { ArrowDownRight, ArrowRight, ArrowUpRight, TrendingUp } from "lucide-react";
import { Card } from "@/components/kit";
import { fechaLarga, formatoNumero, hoyISO, phenoAge, valoresActuales } from "@/lib/calculos";
import { historialSemanas, medidasInicioYAhora, numeroSemana, sumarDias, tieneRegistro, type Registro, type SemanaHistorial } from "@/lib/registro";
import { cambiosEntreEstudios, type Tendencia } from "@/lib/seguimiento";
import type { Datos } from "@/lib/tipos";
import { cn } from "@/lib/utils";

const TONO: Record<Tendencia, string> = { mejoro: "bg-ok-soft text-ok", empeoro: "bg-risk-soft text-risk", igual: "bg-muted text-muted-foreground" };
const TEXTO_TENDENCIA: Record<Tendencia, string> = { mejoro: "Mejoró", empeoro: "Empeoró", igual: "Sin cambio" };

/** Mejora o empeora según la dirección deseada ("baja", "sube" o sin dirección). */
function tendencia(delta: number, mejorSi: "baja" | "sube" | null, umbral = 0.05): Tendencia {
  if (!mejorSi || Math.abs(delta) < umbral) return "igual";
  return delta < 0 === (mejorSi === "baja") ? "mejoro" : "empeoro";
}

const corto = (f: string) => `${Number(f.slice(8))}/${Number(f.slice(5, 7))}`;
const sem = (lunes: string) => `S${numeroSemana(lunes)}`;
/** "S39 (21/9 al 27/9)", para títulos y lectores de pantalla. */
const etiquetaSemana = (lunes: string) => `${sem(lunes)} (${corto(lunes)} al ${corto(sumarDias(lunes, 6))})`;

function Comparacion({
  etiqueta,
  antes,
  ahora,
  unidad,
  desde,
  t,
  decimales = 1,
  textoIgual = TEXTO_TENDENCIA.igual,
}: {
  etiqueta: string;
  antes: number;
  ahora: number;
  unidad: string;
  desde: string;
  t: Tendencia;
  decimales?: number;
  /** En análisis, "igual" significa que sigue igual de lejos del rango (o dentro), aunque el número cambie. */
  textoIgual?: string;
}) {
  const delta = ahora - antes;
  const Flecha = Math.abs(delta) < 1e-9 ? ArrowRight : delta < 0 ? ArrowDownRight : ArrowUpRight;
  return (
    <div className="rounded-2xl border bg-card p-4 shadow-card">
      <p className="text-xs font-medium text-muted-foreground">{etiqueta}</p>
      <p className="mt-2 flex items-baseline gap-2 tabular-nums">
        <span className="text-sm text-muted-foreground">{formatoNumero(antes, decimales)}</span>
        <ArrowRight className="size-3.5 text-muted-foreground" aria-hidden />
        <span className="font-heading text-2xl font-medium">{formatoNumero(ahora, decimales)}</span>
        <span className="text-xs text-muted-foreground">{unidad}</span>
      </p>
      <p className="mt-2 flex flex-wrap items-center gap-2 text-xs">
        <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold", TONO[t])}>
          <Flecha className="size-3" aria-hidden />
          {delta > 0 ? "+" : ""}
          {formatoNumero(delta, decimales)} · {t === "igual" ? textoIgual : TEXTO_TENDENCIA[t]}
        </span>
        <span className="text-muted-foreground">desde el {fechaLarga(desde)}</span>
      </p>
    </div>
  );
}

/** Barras de una serie por semana (una sola escala, empezando en cero), con el valor en el título de cada barra. */
function Barras({
  semanas,
  valor,
  formato,
  max,
}: {
  semanas: SemanaHistorial[];
  valor: (s: SemanaHistorial) => number | null;
  formato: (v: number) => string;
  max: number;
}) {
  return (
    <div
      className="mt-3 flex h-20 items-end gap-[3px]"
      role="img"
      aria-label={semanas.map((s) => `${etiquetaSemana(s.lunes)}: ${valor(s) === null ? "sin datos" : formato(valor(s)!)}`).join("; ")}
    >
      {semanas.map((s, i) => {
        const v = valor(s);
        const alto = v === null ? 0 : Math.max(4, (v / (max || 1)) * 100);
        return (
          <div
            key={s.lunes}
            className="group relative flex h-full flex-1 items-end"
            title={`${etiquetaSemana(s.lunes)}: ${v === null ? "sin datos" : formato(v)}`}
          >
            {v === null ? (
              <span className="h-px w-full bg-border" />
            ) : v === 0 ? (
              <span className="h-0.5 w-full rounded-full bg-primary/40" />
            ) : (
              <span
                className={cn("w-full rounded-t-[4px]", i === semanas.length - 1 ? "bg-primary" : "bg-primary/55")}
                style={{ height: `${alto}%` }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Línea para valores que no empiezan en cero (peso, cintura): la escala se ajusta a los datos. */
function Linea({ semanas, valor }: { semanas: SemanaHistorial[]; valor: (s: SemanaHistorial) => number | null }) {
  const puntos = semanas.map((s, i) => ({ i, v: valor(s) })).filter((p): p is { i: number; v: number } => p.v !== null);
  if (puntos.length < 2)
    return <p className="mt-3 flex h-20 items-center text-xs text-muted-foreground">Registra al menos 2 semanas para ver la línea.</p>;
  const vs = puntos.map((p) => p.v);
  const min = Math.min(...vs);
  const max = Math.max(...vs);
  const pad = (max - min || 1) * 0.3;
  const x = (i: number) => ((i + 0.5) / semanas.length) * 100;
  const y = (v: number) => 100 - ((v - (min - pad)) / (max - min + 2 * pad)) * 100;
  return (
    <div className="relative mt-3 h-20">
      <svg className="absolute inset-0 size-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
        <polyline
          fill="none"
          stroke="var(--primary)"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
          points={puntos.map((p) => `${x(p.i)},${y(p.v)}`).join(" ")}
        />
      </svg>
      {puntos.map((p) => (
        <span
          key={p.i}
          title={`${etiquetaSemana(semanas[p.i].lunes)}: ${formatoNumero(p.v)}`}
          className="absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary ring-2 ring-card"
          style={{ left: `${x(p.i)}%`, top: `${y(p.v)}%` }}
        />
      ))}
    </div>
  );
}

type Indicador = {
  titulo: string;
  valor: (s: SemanaHistorial) => number | null;
  formato: (v: number) => string;
  tipo: "barras" | "linea";
  max?: number;
};

export function TuEvolucion({ datos }: { datos: Datos }) {
  const hoy = hoyISO();
  const perfil = datos.perfil!;
  const registro: Registro = { dias: {}, medidas: [], tratamientos: [], ...(datos.registro ?? {}) };
  const semanas = historialSemanas(registro, hoy, 8);
  const conDatos = semanas.filter((s) => s.diasRegistrados || s.peso !== null || s.cintura !== null || s.pasos !== null || s.sueno !== null);
  const conReloj = semanas.some((s) => s.pasos !== null || s.fcReposo !== null);
  const { peso, cintura } = medidasInicioYAhora(registro);

  // Análisis: primer estudio contra el más reciente.
  const fechas = [...new Set(datos.mediciones.map((m) => m.fecha))].sort();
  const primera = fechas[0];
  const ultima = fechas.at(-1);
  const cambios =
    fechas.length >= 2
      ? cambiosEntreEstudios({ ...datos, mediciones: datos.mediciones.filter((m) => m.fecha === primera || m.fecha === ultima) })
      : [];
  const edad = (f: string) =>
    phenoAge(
      valoresActuales(
        datos.mediciones.filter((m) => m.fecha <= f),
        perfil,
      ),
      perfil,
    );
  const eb0 = primera ? edad(primera) : null;
  const eb1 = ultima ? edad(ultima) : null;

  const imc = (kg: number) => kg / (perfil.estaturaCm / 100) ** 2;
  const mejorPeso = peso ? (imc(peso[0].pesoKg!) >= 25 ? "baja" : imc(peso[0].pesoKg!) < 18.5 ? "sube" : null) : null;
  const mejorCintura = cintura && cintura[0].cinturaCm! >= (perfil.sexo === "F" ? 80 : 94) ? "baja" : null;

  // Frase de resumen con los datos (no usa IA).
  const primeraSemana = conDatos.find((s) => s.cumplimiento !== null);
  const ultimaSemana = [...conDatos].reverse().find((s) => s.cumplimiento !== null);
  const partes: string[] = [];
  if (peso) {
    const d = peso[1].pesoKg! - peso[0].pesoKg!;
    if (Math.abs(d) >= 0.1) partes.push(`${d < 0 ? "bajaste" : "subiste"} ${formatoNumero(Math.abs(d))} kg`);
  }
  if (cintura) {
    const d = cintura[1].cinturaCm! - cintura[0].cinturaCm!;
    if (Math.abs(d) >= 0.5) partes.push(`${formatoNumero(Math.abs(d))} cm de cintura ${d < 0 ? "menos" : "más"}`);
  }
  if (primeraSemana && ultimaSemana && primeraSemana.lunes !== ultimaSemana.lunes)
    partes.push(`tu cumplimiento en comidas pasó de ${primeraSemana.cumplimiento}% a ${ultimaSemana.cumplimiento}%`);
  const mejoraron = cambios.filter((c) => c.tendencia === "mejoro").length;
  if (cambios.length) partes.push(`${mejoraron} de ${cambios.length} análisis mejoraron`);
  // Desde el primer día que de verdad registró algo (no desde el lunes de esa semana).
  const primerDia = Object.keys(registro.dias)
    .filter((f) => tieneRegistro(registro.dias[f]))
    .sort()[0];
  const inicio = [primerDia, registro.medidas[0]?.fecha].filter(Boolean).sort()[0];
  const semanasTotales = inicio ? Math.max(1, Math.round((new Date(hoy).getTime() - new Date(inicio).getTime()) / (7 * 86_400_000))) : 0;

  const indicadores: Indicador[] = [
    { titulo: "Cumplimiento en comidas", valor: (s) => s.cumplimiento, formato: (v) => `${v}%`, tipo: "barras", max: 100 },
    {
      titulo: "Sesiones de ejercicio",
      valor: (s) => (s.diasRegistrados ? s.sesiones : null),
      formato: (v) => formatoNumero(v),
      tipo: "barras",
      max: Math.max(4, ...semanas.map((s) => s.sesiones)),
    },
    {
      titulo: "Minutos de ejercicio",
      valor: (s) => (s.diasRegistrados || s.minutos ? s.minutos : null),
      formato: (v) => `${v} min`,
      tipo: "barras",
      max: Math.max(150, ...semanas.map((s) => s.minutos)),
    },
    { titulo: "Peso", valor: (s) => s.peso, formato: (v) => `${formatoNumero(v)} kg`, tipo: "linea" },
    { titulo: "Energía (1 a 5)", valor: (s) => s.energia, formato: (v) => formatoNumero(v), tipo: "barras", max: 5 },
    { titulo: "Sueño", valor: (s) => s.sueno, formato: (v) => `${formatoNumero(v)} h`, tipo: "barras", max: 10 },
    ...(conReloj
      ? ([
          {
            titulo: "Pasos al día",
            valor: (s) => s.pasos,
            formato: (v) => v.toLocaleString("es-MX"),
            tipo: "barras",
            max: Math.max(10_000, ...semanas.map((s) => s.pasos ?? 0)),
          },
          { titulo: "Pulso en reposo", valor: (s) => s.fcReposo, formato: (v) => `${v} lpm`, tipo: "linea" },
        ] satisfies Indicador[])
      : []),
  ];

  // Solo se dibujan los indicadores con datos (la línea necesita al menos 2 semanas); los demás se nombran abajo.
  const conSuficiente = (ind: Indicador) => semanas.filter((s) => ind.valor(s) !== null).length >= (ind.tipo === "linea" ? 2 : 1);
  const visibles = indicadores.filter(conSuficiente);
  const pendientes = indicadores.filter((i) => !conSuficiente(i)).map((i) => i.titulo.replace(/ \(.*\)$/, "").toLowerCase());

  const hayComparacion = peso || cintura || cambios.length || (eb0?.ok && eb1?.ok && primera !== ultima);
  if (!conDatos.length && !hayComparacion)
    return (
      <p className="rounded-2xl border border-dashed px-5 py-6 text-center text-sm text-muted-foreground">
        Aquí verás cómo empezaste contra cómo vas cuando registres tu primera semana y tu peso.
      </p>
    );

  return (
    <div className="space-y-6">
      {partes.length > 0 && (
        <Card className="flex gap-4">
          <TrendingUp className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
          <p className="leading-relaxed">
            <strong>
              En {semanasTotales} {semanasTotales === 1 ? "semana" : "semanas"}
            </strong>{" "}
            {partes.join(", ").replace(/, ([^,]*)$/, " y $1")}.
          </p>
        </Card>
      )}

      {hayComparacion && (
        <div>
          <h3 className="mb-3 text-sm font-semibold">Tu punto de partida contra hoy</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {peso && (
              <Comparacion
                etiqueta="Peso"
                antes={peso[0].pesoKg!}
                ahora={peso[1].pesoKg!}
                unidad="kg"
                desde={peso[0].fecha}
                t={tendencia(peso[1].pesoKg! - peso[0].pesoKg!, mejorPeso, 0.1)}
              />
            )}
            {peso && (
              <Comparacion
                etiqueta="Índice de masa corporal"
                antes={imc(peso[0].pesoKg!)}
                ahora={imc(peso[1].pesoKg!)}
                unidad=""
                desde={peso[0].fecha}
                t={tendencia(imc(peso[1].pesoKg!) - imc(peso[0].pesoKg!), mejorPeso)}
              />
            )}
            {cintura && (
              <Comparacion
                etiqueta="Cintura"
                antes={cintura[0].cinturaCm!}
                ahora={cintura[1].cinturaCm!}
                unidad="cm"
                desde={cintura[0].fecha}
                t={tendencia(cintura[1].cinturaCm! - cintura[0].cinturaCm!, mejorCintura, 0.5)}
              />
            )}
            {eb0?.ok && eb1?.ok && primera !== ultima && (
              <Comparacion
                etiqueta="Edad de tu cuerpo frente a tu edad (años de diferencia)"
                antes={Math.round(eb0.edadBiologica) - eb0.edadCronologica}
                ahora={Math.round(eb1.edadBiologica) - eb1.edadCronologica}
                unidad="años"
                desde={primera!}
                t={tendencia(eb1.diferencia - eb0.diferencia, "baja", 0.2)}
                decimales={0}
              />
            )}
            {cambios.slice(0, 6).map((c) => (
              <Comparacion
                key={c.b.clave}
                etiqueta={c.b.nombre.split(" (")[0]}
                antes={c.antes.valor}
                ahora={c.ahora.valor}
                unidad={c.b.unidad}
                desde={c.antes.fecha}
                t={c.tendencia}
                decimales={2}
                textoIgual={c.enRango ? "Sigue en rango" : TEXTO_TENDENCIA.igual}
              />
            ))}
          </div>
        </div>
      )}

      {conDatos.length > 0 && (
        <div>
          <h3 className="mb-3 text-sm font-semibold">Semana a semana</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {visibles.map((ind) => {
              const actual = [...semanas]
                .reverse()
                .map(ind.valor)
                .find((v) => v !== null);
              return (
                <div key={ind.titulo} className="rounded-2xl border bg-card p-4 shadow-card">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-xs font-medium text-muted-foreground">{ind.titulo}</p>
                    <p className="text-sm font-semibold tabular-nums">{actual === undefined || actual === null ? "—" : ind.formato(actual)}</p>
                  </div>
                  {ind.tipo === "barras" ? (
                    <Barras semanas={semanas} valor={ind.valor} formato={ind.formato} max={ind.max ?? 1} />
                  ) : (
                    <Linea semanas={semanas} valor={ind.valor} />
                  )}
                  <div className="mt-1.5 flex gap-[3px] text-center text-[10px] tabular-nums text-muted-foreground" aria-hidden>
                    {semanas.map((s, i) => (
                      <span key={s.lunes} className={cn("flex-1", i === semanas.length - 1 && "font-semibold text-foreground")}>
                        {sem(s.lunes)}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
          {pendientes.length > 0 && (
            <p className="mt-3 text-sm text-muted-foreground">
              Aún sin datos suficientes: {pendientes.join(", ").replace(/, ([^,]*)$/, " y $1")}. Aparecerán aquí cuando los registres
              {pendientes.includes("peso") ? " (el peso, a partir de 2 semanas)" : ""}.
            </p>
          )}
          <details className="group mt-3">
            <summary className="cursor-pointer list-none text-sm font-medium text-primary">
              <span className="group-open:hidden">Ver la tabla con los números</span>
              <span className="hidden group-open:inline">Ocultar la tabla</span>
            </summary>
            <div className="mt-3 overflow-x-auto rounded-2xl border bg-card">
              <table className="w-full min-w-[640px] text-sm">
                <thead className="text-left text-xs text-muted-foreground">
                  <tr className="border-b">
                    <th className="px-4 py-2.5 font-medium">Semana</th>
                    <th className="px-4 py-2.5 font-medium">Días registrados</th>
                    <th className="px-4 py-2.5 font-medium">Comidas</th>
                    <th className="px-4 py-2.5 font-medium">Sesiones</th>
                    <th className="px-4 py-2.5 font-medium">Minutos</th>
                    <th className="px-4 py-2.5 font-medium">Peso</th>
                    <th className="px-4 py-2.5 font-medium">Energía</th>
                    <th className="px-4 py-2.5 font-medium">Sueño</th>
                    {conReloj && <th className="px-4 py-2.5 font-medium">Pasos</th>}
                    {conReloj && <th className="px-4 py-2.5 font-medium">Pulso</th>}
                  </tr>
                </thead>
                <tbody className="divide-y tabular-nums">
                  {[...semanas].reverse().map((s) => (
                    <tr key={s.lunes}>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        <span className="font-semibold">{sem(s.lunes)}</span>
                        <span className="text-muted-foreground">
                          {" "}
                          · {corto(s.lunes)} al {corto(sumarDias(s.lunes, 6))}
                        </span>
                      </td>
                      <td className="px-4 py-2.5">{s.diasRegistrados}</td>
                      <td className="px-4 py-2.5">{s.cumplimiento === null ? "—" : `${s.cumplimiento}%`}</td>
                      <td className="px-4 py-2.5">{s.diasRegistrados ? formatoNumero(s.sesiones) : "—"}</td>
                      <td className="px-4 py-2.5">{s.diasRegistrados || s.minutos ? s.minutos : "—"}</td>
                      <td className="px-4 py-2.5">{s.peso === null ? "—" : `${formatoNumero(s.peso)} kg`}</td>
                      <td className="px-4 py-2.5">{s.energia === null ? "—" : formatoNumero(s.energia)}</td>
                      <td className="px-4 py-2.5">{s.sueno === null ? "—" : `${formatoNumero(s.sueno)} h`}</td>
                      {conReloj && <td className="px-4 py-2.5">{s.pasos === null ? "—" : s.pasos.toLocaleString("es-MX")}</td>}
                      {conReloj && <td className="px-4 py-2.5">{s.fcReposo === null ? "—" : `${s.fcReposo} lpm`}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </div>
      )}
    </div>
  );
}
