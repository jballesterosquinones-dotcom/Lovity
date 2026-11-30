"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, FileLock2, Package, ShoppingBag } from "lucide-react";
import { Badge, Boton, Card } from "@/components/kit";
import { agregarAlCarrito, CATEGORIAS, pesos, precioSocio, puedeComprar, useCarrito, type MiPlan, type Producto } from "@/lib/tienda";
import { cn } from "@/lib/utils";

/** Botón del carrito con el número de piezas. */
export function BotonCarrito({ className }: { className?: string }) {
  const carrito = useCarrito();
  const piezas = carrito.reduce((s, l) => s + l.cantidad, 0);
  return (
    <Link href="/marketplace/carrito" className={cn("relative inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90", className)}>
      <ShoppingBag className="size-4" aria-hidden /> Carrito
      {piezas > 0 && <span className="grid min-w-5 place-items-center rounded-full bg-sidebar-accent px-1.5 text-xs text-sidebar">{piezas}</span>}
    </Link>
  );
}

/** Tarjeta de un producto de la tienda. Los que requieren receta solo se agregan si el médico los indicó. */
/** Motivo de recomendación cuando el médico lo indicó; la tarjeta no repite la etiqueta de receta. */
export const MOTIVO_MEDICO = "Indicado por tu médico";

export function ProductoCard({ producto, indicadas, motivo, socio = null }: { producto: Producto; indicadas: { ref: string; nombre: string }[]; motivo?: string; socio?: MiPlan }) {
  const [agregado, setAgregado] = useState(false);
  const permitido = puedeComprar(producto, indicadas);
  const agotado = producto.stock <= 0;
  const categoria = CATEGORIAS.find((c) => c.id === producto.categoria)?.nombre;

  return (
    <Card className="flex flex-col overflow-hidden p-0">
      <div className="relative aspect-[4/3] bg-gradient-to-b from-[#ebdfcf] to-[#e3cdbb]">
        {producto.imagen_url ? (
          // eslint-disable-next-line @next/next/no-img-element -- fotos del almacenamiento de Supabase, de tamaño libre
          <img src={producto.imagen_url} alt={producto.nombre} className="size-full object-cover" loading="lazy" />
        ) : (
          <div className="grid size-full place-items-center text-primary/40">
            <Package className="size-12" aria-hidden />
          </div>
        )}
        <span className="absolute top-3 left-3 rounded-full bg-card/90 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-primary uppercase">{categoria}</span>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-semibold">{producto.nombre}</h3>
        {producto.presentacion && <p className="text-sm text-muted-foreground">{producto.presentacion}</p>}
        {motivo && <p className="mt-2 rounded-lg bg-primary-soft px-3 py-2 text-xs text-primary">{motivo}</p>}
        {producto.descripcion && <p className="mt-2 line-clamp-3 flex-1 text-sm text-muted-foreground">{producto.descripcion}</p>}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          {socio && precioSocio(producto, socio) < producto.precio ? (
            <p className="font-heading text-2xl font-medium">
              {pesos(precioSocio(producto, socio))}
              <span className="ml-2 text-sm font-normal text-muted-foreground line-through">{pesos(producto.precio)}</span>
            </p>
          ) : (
            <p className="font-heading text-2xl font-medium">{pesos(producto.precio)}</p>
          )}
          {producto.requiere_receta && !(permitido && motivo === MOTIVO_MEDICO) && (
            <Badge tone={permitido ? "ok" : "warn"}>
              <FileLock2 className="size-3" aria-hidden /> {permitido ? "Indicado por tu médico" : "Requiere receta"}
            </Badge>
          )}
        </div>
        {agotado ? (
          <p className="mt-4 text-sm text-muted-foreground">Agotado por ahora</p>
        ) : permitido ? (
          <Boton
            className="mt-4 w-full"
            onClick={() => {
              agregarAlCarrito(producto.id);
              setAgregado(true);
              setTimeout(() => setAgregado(false), 1800);
            }}
          >
            {agregado ? <Check className="size-4" aria-hidden /> : <ShoppingBag className="size-4" aria-hidden />}
            {agregado ? "Agregado" : "Agregar al carrito"}
          </Boton>
        ) : (
          <Link href="/mi-medico" className="mt-4 inline-flex h-10 w-full items-center justify-center rounded-xl border bg-card text-sm font-semibold hover:bg-muted">
            Consúltalo con tu médico
          </Link>
        )}
      </div>
    </Card>
  );
}
