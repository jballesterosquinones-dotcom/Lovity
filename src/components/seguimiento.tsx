"use client";

import Link from "next/link";
import { ArrowRight, CalendarClock, CalendarPlus, CircleAlert, CircleCheck, Minus } from "lucide-react";
import { Boton, Card, SeccionTitulo } from "@/components/kit";
import { fechaLarga, formatoNumero } from "@/lib/calculos";
import { archivoCalendario, type Cambio, type ProximoEstudio, type Tendencia } from "@/lib/seguimiento";
import { cn } from "@/lib/utils";

function descargarRecordatorio(p: ProximoEstudio) {
  const url = URL.createObjectURL(new Blob([archivoCalendario(p)], { type: "text/calendar" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "proximo-estudio-eleviamd.ics";
  a.click();
  URL.revokeObjectURL(url);
}

export function ProximoEstudioCard({ p, compacto = false }: { p: ProximoEstudio; compacto?: boolean }) {
  return (
    <Card className={cn(p.vencido && "border-warn/40")}>
      <p className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
        <CalendarClock className="size-4 text-primary" aria-hidden /> Tu próximo estudio
      </p>
      <p className="mt-3 font-heading text-3xl font-medium">{p.vencido ? "Ya te toca" : `Antes del ${fechaLarga(p.fecha)}`}</p>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        {p.vencido ? `Tu fecha sugerida era el ${fechaLarga(p.fecha)}. ` : ""}
        {p.motivo}
      </p>
      {!compacto && p.incluir.length > 0 && (
        <div className="mt-4">
          <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Pide que incluya</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {p.incluir.map((x) => (
              <span key={x} className="rounded-md bg-muted px-2 py-1 text-xs font-medium">
                {x}
              </span>
            ))}
          </div>
        </div>
      )}
      <div className="mt-5 flex flex-wrap gap-2">
        {!compacto && (
          <Link href="/marketplace" className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
            Qué pedir y dónde <ArrowRight className="size-4" aria-hidden />
          </Link>
        )}
        <Boton variant="secondary" onClick={() => descargarRecordatorio(p)}>
          <CalendarPlus className="size-4" aria-hidden /> Agregar a mi calendario
        </Boton>
        {compacto && (
          <Link href="/resultados#seguimiento" className="inline-flex h-10 items-center gap-1 px-2 text-sm font-semibold text-primary">
            Qué incluir <ArrowRight className="size-4" aria-hidden />
          </Link>
        )}
      </div>
    </Card>
  );
}

const TENDENCIA: Record<Tendencia, { etiqueta: string; clase: string; icono: typeof Minus }> = {
  mejoro: { etiqueta: "Mejoró", clase: "bg-ok-soft text-ok", icono: CircleCheck },
  empeoro: { etiqueta: "Empeoró", clase: "bg-risk-soft text-risk", icono: CircleAlert },
  igual: { etiqueta: "Sin cambio", clase: "bg-muted text-muted-foreground", icono: Minus },
};

function FilaCambio({ c }: { c: Cambio }) {
  const t = c.enRango ? { etiqueta: "En rango", clase: "bg-ok-soft text-ok", icono: CircleCheck } : TENDENCIA[c.tendencia];
  const Icono = t.icono;
  const dif = c.ahora.valor - c.antes.valor;
  return (
    <Link
      href={`/resultados/${c.b.clave}`}
      className="flex items-center gap-4 px-5 py-3.5 transition-colors first:rounded-t-2xl last:rounded-b-2xl hover:bg-muted/50 sm:px-6"
    >
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{c.b.nombre.split(" (")[0]}</span>
        <span className="text-xs text-muted-foreground tabular-nums">
          {formatoNumero(c.antes.valor, 2)} → {formatoNumero(c.ahora.valor, 2)} {c.b.unidad}
          <span className="ml-1">{Math.abs(dif) < 0.005 ? "(igual)" : `(${dif > 0 ? "+" : "−"}${formatoNumero(Math.abs(dif), 2)})`}</span>
        </span>
      </span>
      <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold", t.clase)}>
        <Icono className="size-3.5" aria-hidden /> {t.etiqueta}
      </span>
    </Link>
  );
}

export function CambiosLista({ cambios }: { cambios: Cambio[] }) {
  if (!cambios.length) return null;
  const relevantes = cambios.filter((c) => !c.enRango);
  const enRango = cambios.filter((c) => c.enRango);
  const n = { mejoro: 0, empeoro: 0 };
  for (const c of relevantes) if (c.tendencia !== "igual") n[c.tendencia]++;
  return (
    <section>
      <SeccionTitulo cuenta={cambios.length}>Cambios desde tu estudio anterior</SeccionTitulo>
      <p className="mb-3 text-sm text-muted-foreground">
        <span className="font-semibold text-ok">{n.mejoro} mejoraron</span>, <span className="font-semibold text-risk">{n.empeoro} empeoraron</span> y{" "}
        {enRango.length} siguen en rango.
      </p>
      {relevantes.length > 0 && (
        <Card className="divide-y p-0">
          {relevantes.map((c) => (
            <FilaCambio key={c.b.clave} c={c} />
          ))}
        </Card>
      )}
      {enRango.length > 0 && (
        <details className="group mt-3">
          <summary className="cursor-pointer list-none text-sm font-semibold text-primary">
            <span className="group-open:hidden">Ver {enRango.length} valores que siguen en rango</span>
            <span className="hidden group-open:inline">Ocultar valores en rango</span>
          </summary>
          <Card className="mt-3 divide-y p-0">
            {enRango.map((c) => (
              <FilaCambio key={c.b.clave} c={c} />
            ))}
          </Card>
        </details>
      )}
    </section>
  );
}
