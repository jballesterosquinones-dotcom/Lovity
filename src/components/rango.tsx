import type { Biomarcador, Tramo } from "@/data/biomarcadores";
import { formatoNumero, tramosDe } from "@/lib/calculos";
import { cn } from "@/lib/utils";
import type { Sexo } from "@/lib/tipos";
import { FILL } from "@/components/kit";

/** Band index and marker position (0-100) for a value. Bands have equal width so every range stays readable. */
function posicion(b: Biomarcador, tramos: Tramo[], valor: number) {
  const i = tramos.findIndex((t) => t.hasta === undefined || valor < t.hasta);
  const idx = i === -1 ? tramos.length - 1 : i;
  const desde = idx === 0 ? b.min : tramos[idx - 1].hasta!;
  const hasta = tramos[idx].hasta ?? Math.max(desde * 1.5, valor);
  const dentro = Math.min(Math.max((valor - desde) / (hasta - desde || 1), 0.08), 0.92);
  return { idx, pct: ((idx + dentro) / tramos.length) * 100 };
}

// Band limits are stored with tiny offsets (e.g. 100.01) to make them inclusive; show the clean number.
const fmt = (n: number) => formatoNumero(Math.round(n * 10) / 10);

export function BarraRangos({ b, sexo, valor }: { b: Biomarcador; sexo: Sexo; valor: number }) {
  const tramos = tramosDe(b, sexo);
  const { idx, pct } = posicion(b, tramos, valor);
  const limite = (t: Tramo, j: number) => (j === 0 ? `< ${fmt(t.hasta!)}` : t.hasta === undefined ? `≥ ${fmt(tramos[j - 1].hasta!)}` : `${fmt(tramos[j - 1].hasta!)} – ${fmt(t.hasta)}`);

  return (
    <div className="mt-8">
      <div className="relative">
        <div className="flex h-2 gap-1">
          {tramos.map((t, j) => (
            <span key={j} className={cn("flex-1 rounded-full", FILL[t.estado], j === idx ? "" : "opacity-25")} />
          ))}
        </div>
        <span
          className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-card bg-foreground shadow-elevated"
          style={{ left: `${pct}%` }}
          aria-hidden
        />
      </div>
      <div className="mt-3 flex gap-1 text-[11px] leading-tight text-muted-foreground">
        {tramos.map((t, j) => (
          <span key={j} className={cn("flex-1", j === idx && "font-semibold text-foreground")}>
            {t.etiqueta}
            <span className="block tabular-nums">{limite(t, j)}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

export function RangoMini({ b, sexo, valor }: { b: Biomarcador; sexo: Sexo; valor: number }) {
  const tramos = tramosDe(b, sexo);
  const { idx, pct } = posicion(b, tramos, valor);
  return (
    <div className="relative w-20 sm:w-28" aria-hidden>
      <div className="flex h-1.5 gap-0.5">
        {tramos.map((t, j) => (
          <span key={j} className={cn("flex-1 rounded-full", FILL[t.estado], j === idx ? "" : "opacity-25")} />
        ))}
      </div>
      <span className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card bg-foreground" style={{ left: `${pct}%` }} />
    </div>
  );
}
