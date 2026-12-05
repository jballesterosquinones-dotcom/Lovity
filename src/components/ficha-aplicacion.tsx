"use client";

import Link from "next/link";
import type { FichaAplicacion } from "@/data/fichas-peptidos";
import { cn } from "@/lib/utils";

/**
 * Ficha de aplicación de un péptido (protocolo del proveedor cargado en Lovity): reconstitución, escalamiento de
 * dosis, dosis en jeringa, frecuencia, ciclo, conservación y semáforo de efectos. Se usa en el catálogo de péptidos,
 * en el portal del especialista al indicarlo y en el tratamiento del paciente.
 */

const SEMAFORO = [
  { clave: "verde", titulo: "Verde · Normal", caja: "border-ok/25 bg-ok-soft/60", texto: "text-ok", punto: "bg-ok-fill" },
  { clave: "amarillo", titulo: "Amarillo · Ajustar", caja: "border-warn/25 bg-warn-soft/60", texto: "text-warn", punto: "bg-warn-fill" },
  { clave: "rojo", titulo: "Rojo · Suspender", caja: "border-risk/25 bg-risk-soft/60", texto: "text-risk", punto: "bg-risk-fill" },
] as const;

/** Jeringa de insulina de 100 UI con las unidades cargadas. */
function Jeringa({ ui, etiqueta }: { ui: number; etiqueta: string }) {
  const pct = Math.max(0, Math.min(100, ui));
  return (
    <div className="mt-3" role="img" aria-label={`Jeringa de 100 unidades: ${etiqueta}`}>
      <div className="flex max-w-md items-center">
        <div className="relative h-5 flex-1 overflow-hidden rounded-l-md border border-white/25 bg-white/5">
          <div className="absolute inset-y-0 left-0 bg-sidebar-accent" style={{ width: `${pct}%` }} />
          {[10, 20, 30, 40, 50, 60, 70, 80, 90].map((m) => (
            <span key={m} className="absolute top-0 h-2 w-px bg-white/40" style={{ left: `${m}%` }} aria-hidden />
          ))}
        </div>
        <div className="h-3 w-3 bg-white/30" aria-hidden />
        <div className="h-px w-8 bg-white/50" aria-hidden />
      </div>
      <div className="mt-1 flex max-w-md justify-between pr-11 text-[10px] text-white/50" aria-hidden>
        {[0, 20, 40, 60, 80, 100].map((m) => (
          <span key={m}>{m}</span>
        ))}
      </div>
      <p className="mt-1 text-xs font-semibold text-sidebar-accent">{etiqueta}</p>
    </div>
  );
}

export function FichaAplicacionBloque({ f }: { f: FichaAplicacion }) {
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-semibold">Ficha de aplicación</p>
        <span className="text-xs font-semibold tracking-wide text-primary uppercase">{f.categoria}</span>
      </div>
      <p className="mt-1 text-muted-foreground">
        {f.resumen}. Protocolo de referencia: la dosis, la frecuencia y la duración las define tu médico. UI = unidades de una jeringa de
        insulina de 1 ml (100 UI).
      </p>

      <div className="mt-4 rounded-xl border p-4">
        <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Reconstitución</p>
        <p className="mt-1.5 leading-relaxed">{f.reconstitucion}</p>
        <Link href="/peptidos/conoce#reconstitucion" className="mt-2 inline-block text-xs font-semibold text-primary hover:underline">
          Calcula las UI con la calculadora de reconstitución
        </Link>
      </div>

      {f.tabla && (
        <div className="mt-4 overflow-x-auto rounded-xl border">
          <table className="w-full text-left">
            <thead className="bg-sidebar text-xs tracking-wide text-white uppercase">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Dosis</th>
                <th className="px-4 py-2.5 font-semibold">En jeringa</th>
                <th className="px-4 py-2.5 font-semibold">Duración por nivel</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {f.tabla.map((t) => (
                <tr key={t.dosis} className="even:bg-muted/40">
                  <td className="px-4 py-2 font-semibold text-primary">{t.dosis}</td>
                  <td className="px-4 py-2 tabular-nums">{t.jeringa}</td>
                  <td className="px-4 py-2">{t.duracion}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-4 rounded-xl bg-sidebar p-4 text-white">
        <p className="text-xs font-semibold tracking-wide text-sidebar-accent uppercase">Dosis en jeringa</p>
        <p className="mt-1 font-semibold">{f.jeringa.texto}</p>
        <Jeringa ui={f.jeringa.ui} etiqueta={f.jeringa.etiqueta} />
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {[
          ["Frecuencia y vía", f.frecuencia],
          ["Concentración", f.concentracion],
          ["Ciclo y descanso", f.ciclo],
          ["Conservación", f.conservacion],
        ].map(([t, v]) => (
          <div key={t} className="rounded-xl border p-4">
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{t}</p>
            <p className="mt-1.5 font-medium leading-relaxed">{v}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {SEMAFORO.map((s) => (
          <div key={s.clave} className={cn("rounded-xl border p-4", s.caja)}>
            <p className={cn("text-xs font-semibold tracking-wide uppercase", s.texto)}>{s.titulo}</p>
            <ul className="mt-2 space-y-1.5">
              {f[s.clave].map((x) => (
                <li key={x} className={cn("flex gap-2 leading-relaxed", s.texto)}>
                  <span className={cn("mt-2 size-1.5 shrink-0 rounded-full", s.punto)} aria-hidden />
                  {x}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      {f.notas && f.notas.length > 0 && (
        <div className="mt-4 space-y-2 rounded-xl border p-4">
          {f.notas.map((n) => (
            <p key={n} className="font-medium leading-relaxed">
              {n}
            </p>
          ))}
        </div>
      )}
      <p className="mt-3 text-xs text-muted-foreground">Fuente: ficha de aplicación del proveedor.</p>
    </div>
  );
}

