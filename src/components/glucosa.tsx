"use client";

import { useState } from "react";
import { Marco, Tabla } from "@/components/graficas";
import type { Bandas, PuntoAgp, Registro } from "@/lib/diabetes";
import { cn } from "@/lib/utils";

// Escala divergente del tiempo en rango (convención clínica: rojos abajo, verde en meta, ámbar arriba). Validada para
// daltonismo; cada segmento lleva etiqueta y hay vista de tabla.
export const COLOR_BANDA: Record<keyof Bandas, string> = { muy_bajo: "var(--risk)", bajo: "var(--risk-fill)", rango: "var(--ok-fill)", alto: "var(--warn-fill)", muy_alto: "var(--warn)" };
const ORDEN: (keyof Bandas)[] = ["muy_alto", "alto", "rango", "bajo", "muy_bajo"];

export function etiquetasBandas(min: number, max: number): Record<keyof Bandas, string> {
  return { muy_alto: "Muy alto (>250)", alto: `Alto (${max + 1}–250)`, rango: `En rango (${min}–${max})`, bajo: `Bajo (54–${min - 1})`, muy_bajo: "Muy bajo (<54)" };
}
const META: Record<keyof Bandas, string> = { muy_alto: "<5%", alto: "<25%", rango: ">70%", bajo: "<4%", muy_bajo: "<1%" };

/** Barra apilada de tiempo en rango con la meta de cada franja (consenso internacional). */
export function TiempoEnRango({ bandas, min, max, sensor }: { bandas: Bandas; min: number; max: number; sensor: boolean }) {
  const etiquetas = etiquetasBandas(min, max);
  return (
    <Marco
      titulo={sensor ? "Tiempo en rango" : "Lecturas en rango"}
      subtitulo={sensor ? "Últimos 14 días del sensor" : "Últimos 14 días de mediciones"}
      tabla={<Tabla columnas={["Franja", "Tu resultado", "Meta"]} filas={ORDEN.map((k) => [etiquetas[k], `${bandas[k]}%`, META[k]])} />}
    >
      <div className="flex items-stretch gap-5">
        <div className="flex h-56 w-14 shrink-0 flex-col gap-[2px] overflow-hidden rounded-md" role="img" aria-label={`En rango ${bandas.rango}%`}>
          {ORDEN.map((k) => (
            <div key={k} title={`${etiquetas[k]}: ${bandas[k]}%`} style={{ flexGrow: Math.max(bandas[k], 0.0001), background: COLOR_BANDA[k] }} />
          ))}
        </div>
        <ul className="flex flex-1 flex-col justify-between text-sm">
          {ORDEN.map((k) => (
            <li key={k} className="flex items-center gap-2">
              <span className="size-3 shrink-0 rounded-sm" style={{ background: COLOR_BANDA[k] }} aria-hidden />
              <span className="flex-1 text-muted-foreground">{etiquetas[k]}</span>
              <span className={cn("tabular-nums", k === "rango" ? "text-base font-semibold" : "font-medium")}>{bandas[k]}%</span>
              <span className="w-12 text-right text-xs text-muted-foreground">meta {META[k]}</span>
            </li>
          ))}
        </ul>
      </div>
    </Marco>
  );
}

const Y_MIN = 40;
const Y_MAX = 300;

/** Perfil ambulatorio de glucosa: día "típico" con bandas de percentiles (5–95 y 25–75) y la mediana. */
export function GraficaAgp({ puntos, min, max }: { puntos: PuntoAgp[]; min: number; max: number }) {
  const [activo, setActivo] = useState<number | null>(null);
  const W = 640;
  const H = 240;
  const M = { izq: 34, der: 10, arr: 10, abj: 24 };
  const x = (h: number) => M.izq + (h / 23) * (W - M.izq - M.der);
  const y = (v: number) => M.arr + (1 - (Math.min(Y_MAX, Math.max(Y_MIN, v)) - Y_MIN) / (Y_MAX - Y_MIN)) * (H - M.arr - M.abj);
  const banda = (a: keyof PuntoAgp, b: keyof PuntoAgp) => `${puntos.map((p) => `${x(p.hora)},${y(p[a])}`).join(" ")} ${[...puntos].reverse().map((p) => `${x(p.hora)},${y(p[b])}`).join(" ")}`;
  const p = activo !== null ? puntos.find((q) => q.hora === activo) : null;
  const hora = (h: number) => `${String(h).padStart(2, "0")}:00`;
  return (
    <Marco
      titulo="Perfil de glucosa por hora (AGP)"
      subtitulo="Cómo se comporta tu glucosa en un día típico; la franja verde es tu rango meta"
      tabla={<Tabla columnas={["Hora", "Mediana", "25–75%", "5–95%"]} filas={puntos.map((q) => [hora(q.hora), q.p50, `${q.p25}–${q.p75}`, `${q.p5}–${q.p95}`])} />}
    >
      {puntos.length < 6 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">Se necesita más información (idealmente un sensor) para dibujar tu día típico.</p>
      ) : (
        <div className="relative">
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Perfil ambulatorio de glucosa" onMouseLeave={() => setActivo(null)}>
            <rect x={M.izq} width={W - M.izq - M.der} y={y(max)} height={y(min) - y(max)} fill="var(--ok-fill)" opacity={0.1} />
            {[54, min, max, 250].map((v) => (
              <g key={v}>
                <line x1={M.izq} x2={W - M.der} y1={y(v)} y2={y(v)} stroke="currentColor" className="text-border" strokeDasharray={v === min || v === max ? undefined : "3 3"} />
                <text x={M.izq - 6} y={y(v) + 4} textAnchor="end" className="fill-muted-foreground text-[10px]">
                  {v}
                </text>
              </g>
            ))}
            {[0, 6, 12, 18, 23].map((h) => (
              <text key={h} x={x(h)} y={H - 6} textAnchor="middle" className="fill-muted-foreground text-[10px]">
                {h === 23 ? "23:00" : hora(h)}
              </text>
            ))}
            <polygon points={banda("p95", "p5")} fill="var(--primary)" opacity={0.12} />
            <polygon points={banda("p75", "p25")} fill="var(--primary)" opacity={0.28} />
            <polyline points={puntos.map((q) => `${x(q.hora)},${y(q.p50)}`).join(" ")} fill="none" stroke="var(--primary)" strokeWidth={2} strokeLinejoin="round" />
            {p && (
              <>
                <line x1={x(p.hora)} x2={x(p.hora)} y1={M.arr} y2={H - M.abj} stroke="currentColor" className="text-foreground/30" />
                <circle cx={x(p.hora)} cy={y(p.p50)} r={5} fill="var(--primary)" stroke="var(--card)" strokeWidth={2} />
              </>
            )}
            {puntos.map((q) => (
              <rect key={q.hora} x={x(q.hora) - (W - M.izq - M.der) / 46} width={(W - M.izq - M.der) / 23} y={M.arr} height={H - M.arr - M.abj} fill="transparent" onMouseEnter={() => setActivo(q.hora)} onTouchStart={() => setActivo(q.hora)} />
            ))}
          </svg>
          {p && (
            <div className="pointer-events-none absolute top-1 right-1 rounded-lg border bg-card px-3 py-2 text-xs shadow-card">
              <p className="font-semibold">{hora(p.hora)}</p>
              <p>Mediana {p.p50} mg/dL</p>
              <p className="text-muted-foreground">
                La mitad de los días: {p.p25}–{p.p75}
              </p>
              <p className="text-muted-foreground">
                Casi siempre: {p.p5}–{p.p95}
              </p>
            </div>
          )}
          <div className="mt-2 flex flex-wrap gap-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className="h-0.5 w-5 bg-primary" aria-hidden /> Mediana
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-5 rounded-sm bg-primary/30" aria-hidden /> La mitad de los días (25–75%)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-5 rounded-sm bg-primary/12" aria-hidden /> Casi siempre (5–95%)
            </span>
          </div>
        </div>
      )}
    </Marco>
  );
}

const fechaHora = (iso: string) => new Date(iso).toLocaleString("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Lecturas de glucosa de los últimos días: cada punto una medición, con la franja meta. */
export function GraficaLecturas({ registros, min, max, dias = 14, ahora }: { registros: Registro[]; min: number; max: number; dias?: number; ahora: number }) {
  const [activo, setActivo] = useState<Registro | null>(null);
  const desde = ahora - dias * 86_400_000;
  const g = registros.filter((r) => r.tipo === "glucosa" && Date.parse(r.fecha) >= desde).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const W = 640;
  const H = 220;
  const M = { izq: 34, der: 10, arr: 10, abj: 24 };
  const x = (t: number) => M.izq + ((t - desde) / (ahora - desde)) * (W - M.izq - M.der);
  const y = (v: number) => M.arr + (1 - (Math.min(Y_MAX, Math.max(Y_MIN, v)) - Y_MIN) / (Y_MAX - Y_MIN)) * (H - M.arr - M.abj);
  const sensor = g.length > dias * 20;
  const color = (v: number) => (v < 54 ? COLOR_BANDA.muy_bajo : v < min ? COLOR_BANDA.bajo : v > 250 ? COLOR_BANDA.muy_alto : v > max ? COLOR_BANDA.alto : COLOR_BANDA.rango);
  return (
    <Marco
      titulo="Tus lecturas"
      subtitulo={`Últimos ${dias} días · ${g.length} mediciones`}
      tabla={<Tabla columnas={["Fecha", "mg/dL"]} filas={[...g].reverse().slice(0, 300).map((r) => [fechaHora(r.fecha), r.valor])} />}
    >
      {g.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">Aún no hay lecturas en este periodo.</p>
      ) : (
        <div className="relative">
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Lecturas de glucosa" onMouseLeave={() => setActivo(null)}>
            <rect x={M.izq} width={W - M.izq - M.der} y={y(max)} height={y(min) - y(max)} fill="var(--ok-fill)" opacity={0.1} />
            {[54, min, max, 250].map((v) => (
              <g key={v}>
                <line x1={M.izq} x2={W - M.der} y1={y(v)} y2={y(v)} stroke="currentColor" className="text-border" strokeDasharray={v === min || v === max ? undefined : "3 3"} />
                <text x={M.izq - 6} y={y(v) + 4} textAnchor="end" className="fill-muted-foreground text-[10px]">
                  {v}
                </text>
              </g>
            ))}
            {Array.from({ length: Math.floor(dias / 7) + 1 }, (_, k) => ahora - (dias - k * 7) * 86_400_000).map((t) => (
              <text key={t} x={x(t)} y={H - 6} textAnchor="middle" className="fill-muted-foreground text-[10px]">
                {new Date(t).toLocaleDateString("es-MX", { day: "numeric", month: "short" })}
              </text>
            ))}
            {sensor ? (
              <polyline points={g.map((r) => `${x(Date.parse(r.fecha))},${y(r.valor)}`).join(" ")} fill="none" stroke="var(--primary)" strokeWidth={1.25} strokeLinejoin="round" opacity={0.85} />
            ) : (
              g.map((r) => <circle key={r.id} cx={x(Date.parse(r.fecha))} cy={y(r.valor)} r={4.5} fill={color(r.valor)} stroke="var(--card)" strokeWidth={2} onMouseEnter={() => setActivo(r)} onTouchStart={() => setActivo(r)} />)
            )}
            {sensor &&
              g.filter((r) => r.valor < min).map((r) => <circle key={r.id} cx={x(Date.parse(r.fecha))} cy={y(r.valor)} r={3} fill={color(r.valor)} onMouseEnter={() => setActivo(r)} />)}
          </svg>
          {activo && (
            <div className="pointer-events-none absolute top-1 right-1 rounded-lg border bg-card px-3 py-2 text-xs shadow-card">
              <p className="font-semibold">{activo.valor} mg/dL</p>
              <p className="text-muted-foreground">{fechaHora(activo.fecha)}</p>
            </div>
          )}
        </div>
      )}
    </Marco>
  );
}
