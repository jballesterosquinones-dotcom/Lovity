"use client";

import { useId, useMemo, useState } from "react";
import { Card } from "@/components/kit";
import { cn } from "@/lib/utils";

/**
 * Gráficas del sistema de gestión. Una sola serie por gráfica, en el burdeos de la marca (contraste alto sobre la
 * tarjeta); la cuadrícula es recesiva y los textos usan los tonos de texto, nunca el color de la serie. Cada gráfica
 * tiene información al pasar el cursor y una vista de tabla.
 */

const SERIE = "#6b1426";
const REJILLA = "#ece3d7";

export const compacto = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M` : n >= 1_000 ? `${(n / 1_000).toFixed(1).replace(/\.0$/, "")}K` : `${Math.round(n)}`);

/** Tarjeta de indicador: etiqueta, valor y una nota opcional. */
export function Indicador({ etiqueta, valor, nota }: { etiqueta: string; valor: string; nota?: string }) {
  return (
    <Card className="p-5">
      <p className="text-sm text-muted-foreground">{etiqueta}</p>
      <p className="mt-2 text-3xl font-semibold tracking-tight">{valor}</p>
      {nota && <p className="mt-1 text-xs text-muted-foreground">{nota}</p>}
    </Card>
  );
}

export function Marco({ titulo, subtitulo, tabla, children }: { titulo: string; subtitulo?: string; tabla: React.ReactNode; children: React.ReactNode }) {
  const [verTabla, setVerTabla] = useState(false);
  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-semibold">{titulo}</h3>
          {subtitulo && <p className="text-sm text-muted-foreground">{subtitulo}</p>}
        </div>
        <button type="button" onClick={() => setVerTabla(!verTabla)} className="text-xs font-semibold text-primary">
          {verTabla ? "Ver gráfica" : "Ver tabla"}
        </button>
      </div>
      {verTabla ? <div className="max-h-72 overflow-y-auto">{tabla}</div> : children}
    </Card>
  );
}

export function Tabla({ filas, columnas }: { filas: (string | number)[][]; columnas: string[] }) {
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-left text-xs text-muted-foreground">
          {columnas.map((c, i) => (
            <th key={c} className={cn("pb-2 font-medium", i > 0 && "text-right")}>
              {c}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y">
        {filas.map((f, i) => (
          <tr key={i}>
            {f.map((v, j) => (
              <td key={j} className={cn("py-1.5", j > 0 && "text-right tabular-nums")}>
                {v}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const fechaCorta = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("es-MX", { day: "numeric", month: "short" });

/** Tendencia diaria: línea de 2 px con área tenue, retícula y cursor con información del día. */
/** `ajustar`: el eje parte cerca del mínimo de los datos (medidas corporales) en lugar de cero. */
export function GraficaLinea({ titulo, subtitulo, datos, unidad, ajustar = false }: { titulo: string; subtitulo?: string; datos: { fecha: string; valor: number }[]; unidad: string; ajustar?: boolean }) {
  const [activo, setActivo] = useState<number | null>(null);
  const idArea = useId();
  const W = 640;
  const H = 220;
  const M = { izq: 36, der: 12, arr: 12, abj: 26 };
  const max = Math.max(1, ...datos.map((d) => d.valor));
  const minDatos = Math.min(...datos.map((d) => d.valor));
  // Marcas del eje redondeadas a números limpios.
  const paso = useMemo(() => {
    const crudo = (ajustar ? Math.max(max - minDatos, max * 0.05) : max) / 4;
    const base = 10 ** Math.floor(Math.log10(crudo || 1));
    return [1, 2, 5, 10].map((m) => m * base).find((m) => m >= crudo) ?? base;
  }, [max, minDatos, ajustar]);
  const piso = ajustar ? Math.max(0, Math.floor(minDatos / paso) * paso - paso) : 0;
  const tope = Math.max(piso + paso, Math.ceil(max / paso) * paso);
  const x = (i: number) => M.izq + (datos.length <= 1 ? 0 : (i / (datos.length - 1)) * (W - M.izq - M.der));
  const y = (v: number) => M.arr + (1 - (v - piso) / (tope - piso)) * (H - M.arr - M.abj);
  const linea = datos.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(d.valor).toFixed(1)}`).join(" ");
  const marcas = Array.from({ length: Math.round((tope - piso) / paso) + 1 }, (_, i) => piso + i * paso);
  // Con pasos menores a 1 (p. ej. HbA1c de 6.1 a 6.4) el eje lleva decimales; si no, todas las marcas dirían lo mismo.
  const decimales = paso < 1 ? Math.min(2, Math.ceil(-Math.log10(paso))) : 0;
  const marca = (m: number) => (decimales ? m.toFixed(decimales) : compacto(m));
  const etiquetasX = datos.map((d, i) => ({ d, i })).filter(({ i }) => i === 0 || i === datos.length - 1 || i % Math.ceil(datos.length / 6) === 0);
  const ultimo = datos.at(-1);

  return (
    <Marco titulo={titulo} subtitulo={subtitulo} tabla={<Tabla columnas={["Día", unidad]} filas={[...datos].reverse().map((d) => [fechaCorta(d.fecha), d.valor])} />}>
      <div className="relative">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full"
          role="img"
          aria-label={`${titulo}: ${ultimo ? `${ultimo.valor} ${unidad} el ${fechaCorta(ultimo.fecha)}` : "sin datos"}`}
          onMouseLeave={() => setActivo(null)}
          onMouseMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            const px = ((e.clientX - r.left) / r.width) * W;
            const i = Math.round(((px - M.izq) / (W - M.izq - M.der)) * (datos.length - 1));
            setActivo(Math.min(datos.length - 1, Math.max(0, i)));
          }}
        >
          <defs>
            <linearGradient id={idArea} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor={SERIE} stopOpacity="0.12" />
              <stop offset="1" stopColor={SERIE} stopOpacity="0.02" />
            </linearGradient>
          </defs>
          {marcas.map((m) => (
            <g key={m}>
              <line x1={M.izq} x2={W - M.der} y1={y(m)} y2={y(m)} stroke={REJILLA} strokeWidth="1" />
              <text x={M.izq - 6} y={y(m) + 4} textAnchor="end" fontSize="10" fill="#6e5b53" className="tabular-nums">
                {marca(m)}
              </text>
            </g>
          ))}
          {etiquetasX.map(({ d, i }) => (
            <text key={d.fecha} x={x(i)} y={H - 8} textAnchor={i === 0 ? "start" : i === datos.length - 1 ? "end" : "middle"} fontSize="10" fill="#6e5b53">
              {fechaCorta(d.fecha)}
            </text>
          ))}
          {datos.length > 1 && <path d={`${linea} L${x(datos.length - 1)} ${y(piso)} L${x(0)} ${y(piso)} Z`} fill={`url(#${idArea})`} />}
          <path d={linea} fill="none" stroke={SERIE} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          {activo !== null && (
            <>
              <line x1={x(activo)} x2={x(activo)} y1={M.arr} y2={H - M.abj} stroke="#cdbfae" strokeWidth="1" />
              <circle cx={x(activo)} cy={y(datos[activo].valor)} r="5" fill={SERIE} stroke="#fffdf9" strokeWidth="2" />
            </>
          )}
          {ultimo && activo === null && <circle cx={x(datos.length - 1)} cy={y(ultimo.valor)} r="4.5" fill={SERIE} stroke="#fffdf9" strokeWidth="2" />}
        </svg>
        {activo !== null && (
          <div
            className="pointer-events-none absolute top-0 rounded-lg border bg-card px-3 py-2 text-xs shadow-elevated"
            style={{ left: `${(x(activo) / W) * 100}%`, transform: `translateX(${activo > datos.length / 2 ? "-105%" : "5%"})` }}
          >
            <p className="text-muted-foreground">{fechaCorta(datos[activo].fecha)}</p>
            <p className="font-semibold">
              {datos[activo].valor} {unidad}
            </p>
          </div>
        )}
      </div>
    </Marco>
  );
}

/** Comparación de magnitudes: barras horizontales de un solo tono, valor al final de cada barra. */
export function Barras({ titulo, subtitulo, datos, formato = (n) => compacto(n), columna }: { titulo: string; subtitulo?: string; datos: { etiqueta: string; valor: number; nota?: string }[]; formato?: (n: number) => string; columna: string }) {
  const [activo, setActivo] = useState<number | null>(null);
  const max = Math.max(1, ...datos.map((d) => d.valor));
  return (
    <Marco titulo={titulo} subtitulo={subtitulo} tabla={<Tabla columnas={["", columna]} filas={datos.map((d) => [d.etiqueta, formato(d.valor)])} />}>
      {datos.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">Aún no hay datos en este periodo.</p>
      ) : (
        <ul className="space-y-3">
          {datos.map((d, i) => (
            <li key={d.etiqueta} onMouseEnter={() => setActivo(i)} onMouseLeave={() => setActivo(null)} className="relative">
              <div className="mb-1 flex justify-between gap-3 text-sm">
                <span className="truncate">{d.etiqueta}</span>
                <span className="shrink-0 font-medium tabular-nums">{formato(d.valor)}</span>
              </div>
              <div className="h-3 rounded-r bg-transparent">
                <div className="h-3 rounded-r-[4px] transition-opacity" style={{ width: `${Math.max(1.5, (d.valor / max) * 100)}%`, background: SERIE, opacity: activo === null || activo === i ? 1 : 0.45 }} />
              </div>
              {activo === i && d.nota && <p className="mt-1 text-xs text-muted-foreground">{d.nota}</p>}
            </li>
          ))}
        </ul>
      )}
    </Marco>
  );
}
