import { AlertTriangle, CalendarClock, Stethoscope } from "lucide-react";
import { URGENCIAS, type Guia, type Urgencia } from "@/data/guias";
import { cn } from "@/lib/utils";

const ESTILO: Record<Urgencia, { caja: string; icono: typeof Stethoscope; color: string }> = {
  rutina: { caja: "border bg-card", icono: Stethoscope, color: "text-primary" },
  pronto: { caja: "border-warn/30 bg-warn-soft", icono: CalendarClock, color: "text-warn" },
  urgente: { caja: "border-risk/30 bg-risk-soft", icono: AlertTriangle, color: "text-risk" },
};

/** "What to do" for an out-of-range value, with how urgently to see a doctor. */
export function GuiaMedica({ guia }: { guia: Guia }) {
  const e = ESTILO[guia.urgencia];
  const Icono = e.icono;
  return (
    <div className="space-y-3">
      {guia.acciones && guia.acciones.length > 0 && (
        <div className="rounded-2xl border bg-card p-6 shadow-card">
          <p className="text-sm leading-relaxed text-muted-foreground">{guia.texto}</p>
          <ol className="mt-4 space-y-2.5 text-sm">
            {guia.acciones.map((a, i) => (
              <li key={a} className="flex gap-3">
                <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary-soft text-[11px] font-semibold text-primary">{i + 1}</span>
                <span className="leading-relaxed">{a}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
      <div className={cn("flex gap-3 rounded-2xl border px-5 py-4", e.caja)}>
        <Icono className={cn("mt-0.5 size-5 shrink-0", e.color)} aria-hidden />
        <div>
          <p className={cn("font-semibold", e.color)}>{URGENCIAS[guia.urgencia].titulo}</p>
          <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">
            {guia.acciones?.length ? URGENCIAS[guia.urgencia].detalle : guia.texto}
          </p>
        </div>
      </div>
    </div>
  );
}
