"use client";

import Link from "next/link";
import { useState } from "react";
import { DURACIONES, plans } from "@/content/site";
import { cn } from "@/lib/utils";

const pesos = (n: number) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 });

/** Precio de un plan para una duración: mensual con descuento, total del periodo y ahorro contra el plan de 3 meses. */
export function precioPlan(precioMensual: number, meses: number) {
  const descuento = DURACIONES.find((d) => d.meses === meses)?.descuento ?? 0;
  const mensual = Math.round(precioMensual * (1 - descuento));
  return { mensual, total: mensual * meses, ahorro: (precioMensual - mensual) * meses, descuento };
}

/**
 * Sección de membresías con selector de 3, 6 o 12 meses. En la landing los botones llevan a contratar; dentro de la
 * app (`alElegir`) contratan directo y marcan el plan vigente.
 */
export function Planes({ alElegir, planActual, mesesInicial = 3, cargando }: { alElegir?: (plan: string, meses: number) => void; planActual?: string | null; mesesInicial?: number; cargando?: boolean } = {}) {
  const [meses, setMeses] = useState<number>(mesesInicial);

  return (
    <>
      <div className="mt-10 inline-flex rounded-full border border-line bg-ivory p-1" role="group" aria-label="Duración del plan">
        {DURACIONES.map((d) => (
          <button
            key={d.meses}
            type="button"
            onClick={() => setMeses(d.meses)}
            aria-pressed={meses === d.meses}
            className={cn("whitespace-nowrap rounded-full px-3 py-2.5 eyebrow text-[0.64rem] tracking-[0.08em] transition sm:px-5 sm:text-[0.7rem] sm:tracking-[0.24em]", meses === d.meses ? "bg-bordeaux text-ivory" : "text-bordeaux hover:bg-champagne")}
          >
            {d.meses} meses{d.descuento ? ` · −${Math.round(d.descuento * 100)}%` : ""}
          </button>
        ))}
      </div>

      <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {plans.map((p) => {
          const gratis = p.precioMensual === 0;
          const precio = precioPlan(p.precioMensual, meses);
          const oscuro = p.featured;
          return (
            <div key={p.id} className={cn("flex flex-col p-8 xl:p-7 2xl:p-9", oscuro ? "bg-bordeaux text-ivory shadow-[0_40px_80px_-40px_rgba(75,13,26,0.7)]" : "border border-line bg-ivory")}>
              <div className="flex min-h-[3.4rem] items-start justify-between gap-3">
                <p className="display text-lg">{p.name}</p>
                {p.featured && <span className="eyebrow shrink-0 text-gold-soft">Más completo</span>}
              </div>
              <p className={cn("mt-8 font-serif text-5xl 2xl:text-6xl", !oscuro && "text-bordeaux")}>
                {gratis ? "Gratis" : pesos(precio.mensual)}
                {!gratis && <span className={cn("ml-2 whitespace-nowrap font-sans text-sm", oscuro ? "text-ivory/60" : "text-taupe")}>MXN / mes</span>}
              </p>
              <p className={cn("mt-3 min-h-10 text-sm", oscuro ? "text-ivory/75" : "text-taupe")}>
                {gratis ? (
                  "Durante un mes, sin tarjeta."
                ) : (
                  <>
                    {pesos(precio.total)} por {meses} meses
                    {precio.ahorro > 0 && <span className={cn("ml-2 font-semibold", oscuro ? "text-gold-soft" : "text-bordeaux")}>Ahorras {pesos(precio.ahorro)}</span>}
                  </>
                )}
              </p>
              <p className={cn("mt-4 text-sm", oscuro ? "text-ivory/70" : "text-taupe")}>{p.description}</p>
              <ul className={cn("mt-8 flex-1 space-y-3 border-t pt-8 text-sm", oscuro ? "border-ivory/15" : "border-line")}>
                {p.features.map((f) => (
                  <li key={f} className="flex gap-3">
                    <span className="text-gold" aria-hidden>
                      ✦
                    </span>
                    {f}
                  </li>
                ))}
              </ul>
              {(() => {
                const clase = cn(
                  "mt-10 block w-full py-4 text-center eyebrow transition disabled:opacity-60",
                  oscuro ? "bg-ivory text-bordeaux hover:bg-champagne" : "border border-bordeaux text-bordeaux hover:bg-bordeaux hover:text-ivory",
                );
                const actual = alElegir && (planActual ?? "freemium") === p.id;
                if (actual) return <p className={cn(clase, "cursor-default")}>Tu plan actual</p>;
                if (alElegir && !gratis)
                  return (
                    <button type="button" disabled={cargando} onClick={() => alElegir(p.id, meses)} className={clase}>
                      {cargando ? (process.env.NEXT_PUBLIC_ENTORNO === "beta" ? "Activando…" : "Abriendo Mercado Pago…") : planActual ? `Cambiar a ${meses} meses` : `Contratar ${meses} meses`}
                    </button>
                  );
                if (alElegir) return null;
                return (
                  <Link href={gratis ? p.href : `/membresia?plan=${p.id}&meses=${meses}`} className={clase}>
                    {p.cta}
                  </Link>
                );
              })()}
            </div>
          );
        })}
      </div>
      <p className="mt-6 text-xs text-taupe">
        Precios en pesos mexicanos con IVA incluido. Los planes de 6 y 12 meses tienen 15% y 25% de descuento sobre el precio mensual del plan de 3 meses.
      </p>
    </>
  );
}
