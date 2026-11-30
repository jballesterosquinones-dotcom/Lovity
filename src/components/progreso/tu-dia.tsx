"use client";

import Link from "next/link";
import { Activity, Check, Droplets, Dumbbell, Footprints, HeartPulse, Minus, Moon, Pill, Plus, Salad, Syringe, Zap } from "lucide-react";
import { Card } from "@/components/kit";
import { fechaLarga, formatoNumero, hoyISO } from "@/lib/calculos";
import {
  comidasDelDia,
  dosisActual,
  sesionDelDia,
  siguienteZona,
  tratamientosDelDia,
  type EstadoComida,
  type DatosReloj,
  type EstadoSesion,
  type Registro,
} from "@/lib/registro";
import { actualizarDia, guardarTratamiento } from "@/lib/store";
import type { Datos } from "@/lib/tipos";
import { cn } from "@/lib/utils";

const OPCIONES_COMIDA: { id: EstadoComida; texto: string }[] = [
  { id: "hecha", texto: "La hice" },
  { id: "cambie", texto: "La cambié" },
  { id: "no", texto: "No" },
];
const OPCIONES_SESION: { id: EstadoSesion; texto: string }[] = [
  { id: "completa", texto: "Completa" },
  { id: "parcial", texto: "A medias" },
  { id: "no", texto: "No" },
];
const ENERGIA = ["Muy baja", "Baja", "Normal", "Buena", "Excelente"];

/** Botones de opción única con estado accesible (aria-pressed). */
function Opciones<T extends string>({
  opciones,
  valor,
  onCambiar,
  etiqueta,
}: {
  opciones: { id: T; texto: string }[];
  valor?: T;
  onCambiar: (v: T) => void;
  etiqueta: string;
}) {
  return (
    <div role="group" aria-label={etiqueta} className="flex flex-wrap gap-1.5">
      {opciones.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={valor === o.id}
          onClick={() => onCambiar(o.id)}
          className={cn(
            "rounded-lg border px-3 py-1.5 text-xs font-semibold transition",
            valor === o.id
              ? o.id === "no"
                ? "border-risk/40 bg-risk-soft text-risk"
                : o.id === "hecha" || o.id === "completa"
                  ? "border-ok/40 bg-ok-soft text-ok"
                  : "border-warn/40 bg-warn-soft text-warn"
              : "bg-surface text-muted-foreground hover:text-foreground",
          )}
        >
          {o.texto}
        </button>
      ))}
    </div>
  );
}

function Fila({ icon: Icon, titulo, detalle, children }: { icon: typeof Salad; titulo: string; detalle?: string; children: React.ReactNode }) {
  return (
    <li className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:gap-4">
      {/* En celular el texto va completo arriba y los botones debajo; desde tablet, en el mismo renglón. */}
      <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center">
        <Icon className="mt-0.5 size-4 shrink-0 text-primary sm:mt-0" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">{titulo}</p>
          {detalle && <p className="text-xs text-muted-foreground sm:truncate">{detalle}</p>}
        </div>
      </div>
      <div className="pl-7 sm:pl-0">{children}</div>
    </li>
  );
}

/** Registro de un día: lo que tocaba del plan, los tratamientos y los hábitos. */
export function TuDia({ datos, fecha }: { datos: Datos; fecha: string }) {
  const registro: Registro = { dias: {}, medidas: [], tratamientos: [], ...(datos.registro ?? {}) };
  const dia = registro.dias[fecha] ?? {};
  const comidas = comidasDelDia(datos.menu, fecha);
  const sesion = sesionDelDia(datos.entrenamiento, fecha);
  const tratamientos = tratamientosDelDia(registro, fecha);
  if (fecha > hoyISO()) return <DiaFuturo fecha={fecha} comidas={comidas} sesion={sesion} tratamientos={tratamientos} />;

  const aplicar = (id: string) => {
    const t = registro.tratamientos.find((x) => x.id === id);
    if (!t) return;
    // Rota la zona de aplicación respecto de la última.
    guardarTratamiento({
      ...t,
      aplicaciones: [...t.aplicaciones, { fecha, cantidad: dosisActual(t), zona: t.tipo === "peptido" ? siguienteZona(t) : undefined }],
    });
  };
  const quitarAplicacion = (id: string) => {
    const t = registro.tratamientos.find((x) => x.id === id);
    if (t) guardarTratamiento({ ...t, aplicaciones: t.aplicaciones.filter((a) => a.fecha !== fecha) });
  };

  return (
    <div className="space-y-4">
      <Card className="py-2">
        <p className="pt-3 text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">Tu plan de hoy</p>
        <ul className="divide-y">
          {comidas.length ? (
            comidas.map((c) => (
              <Fila key={c.tiempo} icon={Salad} titulo={c.nombre} detalle={c.receta}>
                <Opciones
                  etiqueta={`${c.nombre}: ¿la hiciste?`}
                  opciones={OPCIONES_COMIDA}
                  valor={dia.comidas?.[c.tiempo]}
                  onCambiar={(v) => actualizarDia(fecha, { comidas: { ...(dia.comidas ?? {}), [c.tiempo]: v } })}
                />
              </Fila>
            ))
          ) : (
            <li className="py-3 text-sm text-muted-foreground">
              No tienes menú para esta semana.{" "}
              <Link href="/plan/menu" className="font-semibold text-primary">
                Crea tu plan de alimentación
              </Link>
              .
            </li>
          )}
          {sesion ? (
            sesion.tipo === "descanso" ? (
              <Fila icon={Moon} titulo="Ejercicio" detalle="Hoy toca descanso activo: camina un poco y muévete.">
                <span />
              </Fila>
            ) : (
              <Fila icon={Dumbbell} titulo="Ejercicio" detalle={`${sesion.titulo} · ${sesion.minutos} min`}>
                <Opciones
                  etiqueta="¿Hiciste tu sesión?"
                  opciones={OPCIONES_SESION}
                  valor={dia.ejercicio}
                  onCambiar={(v) =>
                    actualizarDia(fecha, {
                      ejercicio: v,
                      minutosEjercicio: v === "completa" ? sesion.minutos : v === "parcial" ? Math.round(sesion.minutos / 2) : 0,
                    })
                  }
                />
              </Fila>
            )
          ) : (
            <li className="py-3 text-sm text-muted-foreground">
              No tienes plan de ejercicio para esta semana.{" "}
              <Link href="/plan/ejercicio" className="font-semibold text-primary">
                Crea tu plan de ejercicio
              </Link>
              .
            </li>
          )}
          {tratamientos.map(({ t, tipo, hecho }) => {
            const hechaHoy = t.aplicaciones.find((a) => a.fecha === fecha);
            const zona = t.tipo === "peptido" ? siguienteZona(t) : undefined;
            const detalle =
              tipo === "toma"
                ? `Toma de hoy${dosisActual(t) ? ` · ${dosisActual(t)}` : ""}`
                : hechaHoy
                  ? `Aplicada${hechaHoy.cantidad ? ` · ${hechaHoy.cantidad}` : ""}${hechaHoy.zona ? ` · ${hechaHoy.zona.toLowerCase()}` : ""}`
                  : `Te toca hoy${dosisActual(t) ? ` · ${dosisActual(t)}` : " · anota tu dosis en la tarjeta de abajo"}${zona ? ` · zona sugerida: ${zona.toLowerCase()}` : ""}`;
            return (
              <Fila key={t.id} icon={t.tipo === "peptido" ? Syringe : Pill} titulo={t.nombre} detalle={detalle}>
                {tipo === "toma" ? (
                  <button
                    type="button"
                    aria-pressed={hecho}
                    onClick={() => actualizarDia(fecha, { tomas: { ...(dia.tomas ?? {}), [t.id]: !hecho } })}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold",
                      hecho ? "border-ok/40 bg-ok-soft text-ok" : "bg-surface text-muted-foreground",
                    )}
                  >
                    {hecho && <Check className="size-3.5" aria-hidden />} {hecho ? "Tomado" : "Marcar como tomado"}
                  </button>
                ) : hecho ? (
                  <span className="flex flex-wrap items-center gap-2 sm:justify-end">
                    <span
                      className="inline-flex items-center gap-1.5 rounded-lg border border-ok/40 bg-ok-soft px-3 py-1.5 text-xs font-semibold text-ok"
                      aria-label={`Aplicación de ${t.nombre} registrada`}
                    >
                      <Check className="size-3.5" aria-hidden /> Aplicada
                    </span>
                    <button
                      type="button"
                      onClick={() => quitarAplicacion(t.id)}
                      className="text-xs font-medium text-muted-foreground hover:text-foreground"
                    >
                      Deshacer
                    </button>
                    <Link href={`/progreso/tratamiento/${t.id}`} className="text-xs font-semibold text-primary hover:underline">
                      Ver seguimiento
                    </Link>
                  </span>
                ) : (
                  <span className="flex flex-wrap items-center gap-2 sm:justify-end">
                    <button
                      type="button"
                      onClick={() => aplicar(t.id)}
                      className="rounded-lg border border-primary/40 bg-primary-soft px-3 py-1.5 text-xs font-semibold text-primary"
                      aria-label={`Registrar la aplicación de hoy de ${t.nombre}${zona ? ` en ${zona.toLowerCase()}` : ""}`}
                    >
                      Registrar aplicación
                    </button>
                    <Link href={`/progreso/tratamiento/${t.id}`} className="text-xs font-semibold text-muted-foreground hover:text-foreground">
                      Con detalle
                    </Link>
                  </span>
                )}
              </Fila>
            );
          })}
        </ul>
      </Card>

      <Card className="grid gap-5 sm:grid-cols-3">
        <div>
          <p className="flex items-center gap-2 text-sm font-medium">
            <Droplets className="size-4 text-primary" aria-hidden /> Agua
          </p>
          <div className="mt-2 flex items-center gap-3">
            <button
              type="button"
              aria-label="Un vaso menos"
              onClick={() => actualizarDia(fecha, { agua: Math.max(0, (dia.agua ?? 0) - 1) })}
              className="grid size-9 place-items-center rounded-lg border bg-surface"
            >
              <Minus className="size-4" aria-hidden />
            </button>
            <span className="min-w-16 text-center text-sm tabular-nums" aria-live="polite">
              <strong className="text-lg">{dia.agua ?? 0}</strong> vasos
            </span>
            <button
              type="button"
              aria-label="Un vaso más"
              onClick={() => actualizarDia(fecha, { agua: Math.min(20, (dia.agua ?? 0) + 1) })}
              className="grid size-9 place-items-center rounded-lg border bg-surface"
            >
              <Plus className="size-4" aria-hidden />
            </button>
          </div>
        </div>
        <label className="block">
          <span className="flex items-center gap-2 text-sm font-medium">
            <Moon className="size-4 text-primary" aria-hidden /> Horas de sueño
          </span>
          <select
            value={dia.sueno ?? ""}
            onChange={(e) => actualizarDia(fecha, { sueno: e.target.value ? Number(e.target.value) : undefined })}
            className="mt-2 h-9 w-full rounded-lg border bg-surface px-2 text-sm"
          >
            <option value="">{dia.reloj?.suenoH ? `Según tu anillo: ${formatoNumero(dia.reloj.suenoH)} h` : "Sin registrar"}</option>
            {[4, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9, 10].map((h) => (
              <option key={h} value={h}>
                {h} horas
              </option>
            ))}
          </select>
        </label>
        <div>
          <p className="flex items-center gap-2 text-sm font-medium">
            <Zap className="size-4 text-primary" aria-hidden /> Tu energía
          </p>
          <div role="group" aria-label="Tu energía hoy" className="mt-2 flex gap-1">
            {ENERGIA.map((e, i) => (
              <button
                key={e}
                type="button"
                aria-pressed={dia.energia === i + 1}
                aria-label={e}
                title={e}
                onClick={() => actualizarDia(fecha, { energia: i + 1 })}
                className={cn(
                  "h-9 flex-1 rounded-lg border text-xs font-semibold",
                  dia.energia === i + 1 ? "border-primary bg-primary text-primary-foreground" : "bg-surface text-muted-foreground",
                )}
              >
                {i + 1}
              </button>
            ))}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">{dia.energia ? ENERGIA[dia.energia - 1] : "1 muy baja · 5 excelente"}</p>
        </div>
      </Card>

      {dia.reloj && <LoQueMidio r={dia.reloj} />}
    </div>
  );
}

/** Lo que midió el dispositivo conectado ese día (solo lectura). */
function LoQueMidio({ r }: { r: DatosReloj }) {
  const datos = [
    { icon: Footprints, etiqueta: "Pasos", valor: r.pasos === undefined ? null : r.pasos.toLocaleString("es-MX") },
    { icon: Activity, etiqueta: "Actividad moderada o intensa", valor: r.minutosActivos === undefined ? null : `${r.minutosActivos} min` },
    { icon: Moon, etiqueta: "Sueño", valor: r.suenoH === undefined ? null : `${formatoNumero(r.suenoH)} h` },
    { icon: HeartPulse, etiqueta: "Pulso en reposo", valor: r.fcReposo === undefined ? null : `${r.fcReposo} lpm` },
    { icon: HeartPulse, etiqueta: "Variabilidad cardiaca", valor: r.vfc === undefined ? null : `${r.vfc} ms` },
    { icon: Zap, etiqueta: "Recuperación", valor: r.recuperacion === undefined ? null : `${r.recuperacion} de 100` },
    { icon: Dumbbell, etiqueta: "Entrenamientos", valor: r.entrenos ? `${r.entrenos} · ${r.minutosEntreno ?? 0} min` : null },
  ].filter((d) => d.valor !== null);
  if (!datos.length) return null;
  return (
    <Card>
      <p className="text-sm font-medium">Lo que midió tu anillo Oura</p>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
        {datos.map(({ icon: Icon, etiqueta, valor }) => (
          <div key={etiqueta}>
            <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Icon className="size-3.5 text-primary" aria-hidden /> {etiqueta}
            </dt>
            <dd className="mt-0.5 font-semibold tabular-nums">{valor}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

/** Un día que aún no llega: solo se consulta qué toca; se registra cuando llegue. */
function DiaFuturo({
  fecha,
  comidas,
  sesion,
  tratamientos,
}: {
  fecha: string;
  comidas: ReturnType<typeof comidasDelDia>;
  sesion: ReturnType<typeof sesionDelDia>;
  tratamientos: ReturnType<typeof tratamientosDelDia>;
}) {
  const vacio = !comidas.length && !sesion && !tratamientos.length;
  return (
    <Card className="py-2">
      <p className="pt-3 text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">Lo que te toca el {fechaLarga(fecha)}</p>
      <ul className="divide-y">
        {comidas.map((c) => (
          <Fila key={c.tiempo} icon={Salad} titulo={c.nombre} detalle={c.receta}>
            <span />
          </Fila>
        ))}
        {sesion && (
          <Fila
            icon={sesion.tipo === "descanso" ? Moon : Dumbbell}
            titulo="Ejercicio"
            detalle={sesion.tipo === "descanso" ? "Descanso activo: camina un poco y muévete." : `${sesion.titulo} · ${sesion.minutos} min`}
          >
            <span />
          </Fila>
        )}
        {tratamientos.map(({ t, tipo }) => (
          <Fila
            key={t.id}
            icon={t.tipo === "peptido" ? Syringe : Pill}
            titulo={t.nombre}
            detalle={`${tipo === "aplicacion" ? "Te toca aplicarla" : "Te toca tomarlo"}${dosisActual(t) ? ` · ${dosisActual(t)}` : ""}${t.tipo === "peptido" ? ` · zona sugerida: ${siguienteZona(t).toLowerCase()}` : ""}`}
          >
            <span />
          </Fila>
        ))}
        {vacio && (
          <li className="py-3 text-sm text-muted-foreground">
            Nada programado para ese día todavía: si creas tu menú o tu plan de ejercicio, aquí aparecerá.
          </li>
        )}
      </ul>
      <p className="py-3 text-xs text-muted-foreground">Es un día que aún no llega: aquí ves qué te toca; podrás registrarlo cuando sea ese día.</p>
    </Card>
  );
}

/** Resumen corto del día para Inicio, con acceso a Mi progreso. */
export function TuDiaResumen({ datos, fecha }: { datos: Datos; fecha: string }) {
  const registro: Registro = { dias: {}, medidas: [], tratamientos: [], ...(datos.registro ?? {}) };
  const dia = registro.dias[fecha] ?? {};
  const comidas = comidasDelDia(datos.menu, fecha);
  const sesion = sesionDelDia(datos.entrenamiento, fecha);
  const trat = tratamientosDelDia(registro, fecha);
  const pendientes =
    comidas.filter((c) => !dia.comidas?.[c.tiempo]).length +
    (sesion && sesion.tipo !== "descanso" && !dia.ejercicio ? 1 : 0) +
    trat.filter((x) => !x.hecho).length;
  const total = comidas.length + (sesion && sesion.tipo !== "descanso" ? 1 : 0) + trat.length;
  return (
    <Link
      href="/progreso"
      className="group flex items-center gap-4 rounded-2xl border bg-card px-5 py-4 shadow-card transition hover:border-primary/40 sm:px-6"
    >
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
        <Check className="size-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">Registra tu día</span>
        <span className="mt-0.5 block text-sm text-muted-foreground">
          {total === 0
            ? "Crea tu menú o tu plan de ejercicio para dar seguimiento a lo que haces."
            : pendientes === 0
              ? "¡Listo! Registraste todo lo de hoy."
              : `Te ${pendientes === 1 ? "falta 1 cosa" : `faltan ${pendientes} cosas`} por registrar hoy: comidas, ejercicio o tratamientos.`}
        </span>
      </span>
      <span className="text-sm font-semibold text-primary">Abrir</span>
    </Link>
  );
}
