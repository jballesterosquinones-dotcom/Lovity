import Link from "next/link";
import { ArrowRight, ShoppingBag } from "lucide-react";
import { DONDE_COMPRAR, LEYENDA } from "@/data/donde-comprar";
import type { Veredicto } from "@/lib/tipos";

/** "Consíguelo en EleviaMD" dentro de la tarjeta de un suplemento: solo si te salió "Podría ayudarte" o "Con precaución". */
export function DondeComprar({ id, veredicto }: { id: string; veredicto: Veredicto }) {
  const compra = DONDE_COMPRAR[id];
  if (!compra || (veredicto !== "recomendado" && veredicto !== "precaucion")) return null;
  return (
    <details className="group mt-5 rounded-xl border bg-surface">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-semibold">
        <ShoppingBag className="size-4 text-primary" aria-hidden />
        Consíguelo en la tienda EleviaMD
        <span className="ml-auto text-xs font-normal text-muted-foreground group-open:hidden">Ver</span>
      </summary>
      <div className="space-y-4 border-t px-4 py-4 text-sm">
        {veredicto === "precaucion" && <p className="rounded-lg bg-warn-soft px-3 py-2 text-warn">Antes de comprarlo, platícalo con tu médico.</p>}
        <div>
          <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Cómo tomarlo</p>
          <ul className="mt-2 space-y-1.5">
            {compra.fijate.map((t) => (
              <li key={t} className="flex gap-2">
                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden />
                {t}
              </li>
            ))}
          </ul>
        </div>
        <Link href="/marketplace#tienda" className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
          Ver en la tienda <ArrowRight className="size-4" aria-hidden />
        </Link>
        <p className="text-xs leading-relaxed text-muted-foreground">
          {LEYENDA}
        </p>
      </div>
    </details>
  );
}
