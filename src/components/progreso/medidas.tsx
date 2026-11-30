"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Boton, Card } from "@/components/kit";
import { fechaLarga, formatoNumero, hoyISO, parseNumero } from "@/lib/calculos";
import type { Medida } from "@/lib/registro";
import { borrarMedida, guardarMedida } from "@/lib/store";

const INPUT = "h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";

/** Gráfica de una serie: línea de 2 px, puntos de 8 px con anillo y etiqueta directa en el último valor. */
function Grafica({ puntos, unidad, etiqueta }: { puntos: { fecha: string; valor: number }[]; unidad: string; etiqueta: string }) {
  if (puntos.length < 2) return null;
  const valores = puntos.map((p) => p.valor);
  const min = Math.min(...valores);
  const max = Math.max(...valores);
  const pad = (max - min || 1) * 0.25;
  const y = (v: number) => 100 - ((v - (min - pad)) / (max - min + 2 * pad)) * 100;
  const t0 = new Date(puntos[0].fecha).getTime();
  const t1 = new Date(puntos.at(-1)!.fecha).getTime();
  const x = (f: string) => 4 + ((new Date(f).getTime() - t0) / (t1 - t0 || 1)) * 88;
  const ultimo = puntos.at(-1)!;
  return (
    <figure className="mt-4" aria-label={`${etiqueta}: de ${formatoNumero(puntos[0].valor)} a ${formatoNumero(ultimo.valor)} ${unidad}`}>
      <div className="relative h-36">
        <svg className="absolute inset-0 size-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          <polyline
            fill="none"
            stroke="var(--primary)"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
            strokeLinejoin="round"
            points={puntos.map((p) => `${x(p.fecha)},${y(p.valor)}`).join(" ")}
          />
        </svg>
        {puntos.map((p) => (
          <span
            key={p.fecha}
            title={`${fechaLarga(p.fecha)}: ${formatoNumero(p.valor)} ${unidad}`}
            className="absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary ring-2 ring-card"
            style={{ left: `${x(p.fecha)}%`, top: `${y(p.valor)}%` }}
          />
        ))}
        <span className="absolute -translate-y-1/2 pl-2 text-xs font-semibold tabular-nums" style={{ left: `${x(ultimo.fecha)}%`, top: `${y(ultimo.valor)}%` }}>
          {formatoNumero(ultimo.valor)}
        </span>
      </div>
      <figcaption className="mt-2 flex justify-between text-xs text-muted-foreground">
        <span>{fechaLarga(puntos[0].fecha)}</span>
        <span>{fechaLarga(ultimo.fecha)}</span>
      </figcaption>
    </figure>
  );
}

export function PesoYCintura({ medidas }: { medidas: Medida[] }) {
  const [fecha, setFecha] = useState(hoyISO());
  const [peso, setPeso] = useState("");
  const [cintura, setCintura] = useState("");
  const pesos = medidas.filter((m) => m.pesoKg).map((m) => ({ fecha: m.fecha, valor: m.pesoKg! }));
  const cinturas = medidas.filter((m) => m.cinturaCm).map((m) => ({ fecha: m.fecha, valor: m.cinturaCm! }));
  const cambio = (xs: { valor: number }[]) => (xs.length >= 2 ? xs.at(-1)!.valor - xs[0].valor : null);

  const [error, setError] = useState("");

  const guardar = () => {
    const p = parseNumero(peso);
    const c = parseNumero(cintura);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || fecha > hoyISO()) return setError("Revisa la fecha: no puede estar vacía ni ser futura.");
    if (p === undefined && c === undefined) return setError("Escribe tu peso, tu cintura o los dos.");
    if (peso.trim() && (p === undefined || p < 25 || p > 350)) return setError("El peso debe ser un número entre 25 y 350 kg.");
    if (cintura.trim() && (c === undefined || c < 40 || c > 250)) return setError("La cintura debe ser un número entre 40 y 250 cm.");
    setError("");
    guardarMedida({ fecha, ...(p !== undefined ? { pesoKg: p } : {}), ...(c !== undefined ? { cinturaCm: c } : {}) });
    setPeso("");
    setCintura("");
  };

  return (
    <div className="space-y-4">
      <Card>
        <p className="text-sm text-muted-foreground">Mídete una vez por semana, a la misma hora y en ayunas. La cintura se mide a la altura del ombligo, sin apretar.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-4 sm:items-end">
          <label className="block text-sm">
            <span className="font-medium">Fecha</span>
            <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className={`${INPUT} mt-1.5`} />
          </label>
          <label className="block text-sm">
            <span className="font-medium">Peso (kg)</span>
            <input inputMode="decimal" value={peso} onChange={(e) => setPeso(e.target.value)} placeholder="78.5" className={`${INPUT} mt-1.5`} />
          </label>
          <label className="block text-sm">
            <span className="font-medium">Cintura (cm)</span>
            <input inputMode="decimal" value={cintura} onChange={(e) => setCintura(e.target.value)} placeholder="92" className={`${INPUT} mt-1.5`} />
          </label>
          <Boton onClick={guardar} disabled={!peso && !cintura}>
            Guardar
          </Boton>
        </div>
        {error && (
          <p role="alert" className="mt-3 text-sm text-risk">
            {error}
          </p>
        )}
      </Card>

      {(pesos.length > 0 || cinturas.length > 0) && (
        <div className="grid gap-4 md:grid-cols-2">
          {[
            { t: "Peso", u: "kg", xs: pesos },
            { t: "Cintura", u: "cm", xs: cinturas },
          ].map(({ t, u, xs }) =>
            xs.length ? (
              <Card key={t}>
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="font-semibold">{t}</h3>
                  <p className="text-sm tabular-nums">
                    <strong className="text-lg">{formatoNumero(xs.at(-1)!.valor)}</strong> {u}
                    {cambio(xs) !== null && (
                      <span className="ml-2 text-muted-foreground">
                        ({cambio(xs)! > 0 ? "+" : ""}
                        {formatoNumero(cambio(xs)!)} desde el inicio)
                      </span>
                    )}
                  </p>
                </div>
                {xs.length >= 2 ? <Grafica puntos={xs} unidad={u} etiqueta={t} /> : <p className="mt-3 text-sm text-muted-foreground">Registra otra medición para ver tu tendencia.</p>}
              </Card>
            ) : null,
          )}
        </div>
      )}

      {medidas.length > 0 && (
        <Card className="p-0">
          <ul className="divide-y text-sm">
            {[...medidas].reverse().slice(0, 8).map((m) => (
              <li key={m.fecha} className="flex items-center gap-3 px-5 py-3">
                <span className="flex-1">{fechaLarga(m.fecha)}</span>
                {m.pesoKg && <span className="tabular-nums">{formatoNumero(m.pesoKg)} kg</span>}
                {m.cinturaCm && <span className="text-muted-foreground tabular-nums">{formatoNumero(m.cinturaCm)} cm</span>}
                <button
                  type="button"
                  onClick={() => window.confirm(`¿Borrar la medición del ${fechaLarga(m.fecha)}?`) && borrarMedida(m.fecha)}
                  aria-label={`Borrar la medición del ${fechaLarga(m.fecha)}`}
                  className="rounded-lg p-1.5 text-muted-foreground hover:bg-risk-soft hover:text-risk"
                >
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
