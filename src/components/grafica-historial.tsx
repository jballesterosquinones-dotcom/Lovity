"use client";

import type { Biomarcador } from "@/data/biomarcadores";
import { evaluarBiomarcador, fechaLarga, formatoNumero, tramosDe } from "@/lib/calculos";
import { cn } from "@/lib/utils";
import type { Medicion, Sexo } from "@/lib/tipos";

const FILL_PUNTO = { ok: "bg-ok-fill", warn: "bg-warn-fill", risk: "bg-risk-fill" };

/**
 * One-series history chart: 2px line, 8px markers with a surface ring, the normal range as a soft band,
 * direct label on the latest value and a per-point hover/focus tooltip.
 * The SVG only draws the line (non-scaling stroke); markers and labels are HTML so text never distorts.
 */
export function GraficaHistorial({ b, sexo, historial }: { b: Biomarcador; sexo: Sexo; historial: Medicion[] }) {
  const puntos = [...historial].sort((a, c) => a.fecha.localeCompare(c.fecha));
  if (puntos.length < 2) return null;

  // Normal band limits (finite ones only).
  const tramos = tramosDe(b, sexo);
  const i0 = tramos.findIndex((t) => t.estado === "ok");
  let i1 = i0;
  while (i1 + 1 < tramos.length && tramos[i1 + 1].estado === "ok") i1++;
  const lo = i0 > 0 ? tramos[i0 - 1].hasta! : undefined;
  const hi = tramos[i1].hasta;

  // The domain always shows the whole normal band: open-ended bands extend to 0 (below) or 20% past the data (above).
  const valores = puntos.map((p) => p.valor);
  let yMin = lo === undefined ? 0 : Math.min(...valores, lo);
  let yMax = hi === undefined ? Math.max(...valores, lo ?? 0) * 1.2 : Math.max(...valores, hi);
  const pad = (yMax - yMin || yMax || 1) * 0.12;
  yMin = Math.max(0, yMin - (lo === undefined ? 0 : pad));
  yMax += hi === undefined ? 0 : pad;

  const t0 = new Date(puntos[0].fecha).getTime();
  const t1 = new Date(puntos.at(-1)!.fecha).getTime();
  const x = (f: string) => 4 + ((new Date(f).getTime() - t0) / (t1 - t0 || 1)) * 92; // % with side margins
  const y = (v: number) => 100 - ((v - yMin) / (yMax - yMin)) * 100; // %
  const bandaTop = hi !== undefined ? y(Math.min(hi, yMax)) : 0;
  const bandaBottom = lo !== undefined ? y(Math.max(lo, yMin)) : 100;
  const redondeo = (n: number) => formatoNumero(Math.round(n * 10) / 10);

  return (
    <figure>
      <figcaption className="sr-only">Historial de {b.nombre}</figcaption>
      <div className="relative ml-10 h-48">
        {/* Normal range band */}
        <div className="absolute inset-x-0 bg-ok-fill/15" style={{ top: `${bandaTop}%`, height: `${Math.max(bandaBottom - bandaTop, 0)}%` }} aria-hidden />
        {/* Y ticks: the band limits */}
        {[lo, hi]
          .filter((v): v is number => v !== undefined && v > yMin && v < yMax)
          .map((v) => (
            <div key={v} className="absolute inset-x-0 border-t border-ok-fill/40" style={{ top: `${y(v)}%` }} aria-hidden>
              <span className="absolute -left-10 w-9 -translate-y-1/2 text-right text-[10px] text-muted-foreground tabular-nums">{redondeo(v)}</span>
            </div>
          ))}
        <svg className="absolute inset-0 size-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          <polyline
            points={puntos.map((p) => `${x(p.fecha)},${y(p.valor)}`).join(" ")}
            fill="none"
            className="stroke-primary"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {puntos.map((p, i) => {
          const estado = evaluarBiomarcador(b, p.valor, sexo);
          const ultimo = i === puntos.length - 1;
          return (
            <div key={p.fecha} className="group absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${x(p.fecha)}%`, top: `${y(p.valor)}%` }}>
              {/* Hit target larger than the mark */}
              <button type="button" className="grid size-8 place-items-center rounded-full outline-none" aria-label={`${fechaLarga(p.fecha)}: ${formatoNumero(p.valor, 2)} ${b.unidad}, ${estado.etiqueta}`}>
                <span className={cn("block size-3 rounded-full ring-2 ring-card", FILL_PUNTO[estado.estado])} />
              </button>
              {ultimo && (
                <span className="pointer-events-none absolute bottom-full left-1/2 mb-0.5 -translate-x-1/2 text-xs font-semibold whitespace-nowrap tabular-nums group-hover:opacity-0">
                  {formatoNumero(p.valor, 2)}
                </span>
              )}
              <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 rounded-lg border bg-popover px-2.5 py-1.5 text-xs whitespace-nowrap text-popover-foreground shadow-elevated group-focus-within:block group-hover:block">
                <span className="block text-muted-foreground">{fechaLarga(p.fecha)}</span>
                <span className="font-semibold tabular-nums">
                  {formatoNumero(p.valor, 2)} {b.unidad}
                </span>{" "}
                · {estado.etiqueta}
              </span>
            </div>
          );
        })}
      </div>
      <div className="relative mt-2 ml-10 h-4 text-[10px] text-muted-foreground">
        {[puntos[0], puntos.at(-1)!].map((p, i) => (
          <span key={p.fecha} className={cn("absolute", i === 0 ? "left-0" : "right-0")}>
            {new Date(p.fecha + "T00:00:00").toLocaleDateString("es-MX", { month: "short", year: "numeric" })}
          </span>
        ))}
      </div>
      <p className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
        <span className="inline-block h-2.5 w-4 rounded-sm bg-ok-fill/20" aria-hidden /> Rango normal
      </p>
    </figure>
  );
}
