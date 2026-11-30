"use client";

import Link from "next/link";
import { ArrowUpRight, Gauge } from "lucide-react";
import { Card } from "@/components/kit";
import type { Completitud } from "@/lib/completitud";
import { cn } from "@/lib/utils";

/** How complete the person's data is, as a meter, plus the next steps that add the most precision. */
export function DatosCompletos({ c, className }: { c: Completitud; className?: string }) {
  const nivel = c.porcentaje >= 85 ? "Alta" : c.porcentaje >= 55 ? "Media" : "Baja";
  return (
    <Card className={className}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <Gauge className="size-4 text-primary" aria-hidden /> Precisión de tus recomendaciones
          </p>
          <p className="mt-3 font-heading text-4xl leading-none font-medium">
            {c.porcentaje}%<span className="ml-2 font-sans text-base font-medium text-muted-foreground">de tus datos · {nivel}</span>
          </p>
        </div>
      </div>
      <div
        className="mt-4 h-2 overflow-hidden rounded-full bg-muted"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={c.porcentaje}
        aria-label="Datos completos"
      >
        <div className={cn("h-full rounded-full", c.porcentaje >= 85 ? "bg-ok-fill" : "bg-primary")} style={{ width: `${c.porcentaje}%` }} />
      </div>
      {c.pendientes.length > 0 ? (
        <ul className="mt-5 divide-y">
          {c.pendientes.slice(0, 3).map((p) => (
            <li key={p.texto}>
              <Link href={p.href} className="group flex items-start gap-3 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">{p.texto}</span>
                  <span className="block text-xs leading-relaxed text-muted-foreground">{p.detalle}</span>
                </span>
                <span className="shrink-0 rounded-full bg-primary-soft px-2 py-0.5 text-xs font-semibold text-primary">+{p.puntos}%</span>
                <ArrowUpRight className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-muted-foreground">Tienes todos los datos clave. Tus recomendaciones son lo más precisas posible.</p>
      )}
    </Card>
  );
}
