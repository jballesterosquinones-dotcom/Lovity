"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowUpRight, PackageCheck } from "lucide-react";
import { Badge, Card, Cargando, PageHeader, SeccionTitulo } from "@/components/kit";
import { ETIQUETA_PEDIDO, misPedidos, pesos, type EstadoPedido, type Pedido } from "@/lib/tienda";

const TONO: Record<EstadoPedido, "neutral" | "primary" | "ok" | "warn"> = {
  pendiente_pago: "warn",
  pagado: "primary",
  preparando: "primary",
  enviado: "primary",
  entregado: "ok",
  cancelado: "neutral",
};

export default function PedidosPage() {
  return (
    <Suspense fallback={<Cargando />}>
      <Contenido />
    </Suspense>
  );
}

function Contenido() {
  const params = useSearchParams();
  const recien = params.get("pedido");
  const [pedidos, setPedidos] = useState<Pedido[] | null>(null);

  useEffect(() => {
    let vigente = true;
    void misPedidos().then((p) => vigente && setPedidos(p));
    return () => {
      vigente = false;
    };
  }, []);

  if (!pedidos) return <Cargando />;
  const nuevo = pedidos.find((p) => p.id === recien);

  return (
    <>
      <Link href="/marketplace" className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Tienda
      </Link>
      <PageHeader eyebrow="Tienda EleviaMD" title="Mis pedidos" />

      {nuevo && (
        <Card className="mb-8 border-ok/40 bg-ok-soft/40">
          <p className="flex items-center gap-2 font-semibold text-ok">
            <PackageCheck className="size-5" aria-hidden />
            {nuevo.estado === "pendiente_pago" ? "Recibimos tu pedido. En cuanto Mercado Pago confirme el pago lo preparamos." : "¡Gracias por tu compra! Ya estamos preparando tu pedido."}
          </p>
        </Card>
      )}

      <SeccionTitulo cuenta={pedidos.length}>Pedidos</SeccionTitulo>
      {pedidos.length === 0 ? (
        <Card className="text-sm text-muted-foreground">Aún no tienes pedidos.</Card>
      ) : (
        <div className="space-y-3">
          {pedidos.map((p) => (
            <Card key={p.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">Pedido {p.id.slice(0, 8).toUpperCase()}</p>
                  <p className="text-sm text-muted-foreground">{new Date(p.creado).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" })}</p>
                </div>
                <div className="text-right">
                  <Badge tone={TONO[p.estado]}>{ETIQUETA_PEDIDO[p.estado]}</Badge>
                  <p className="mt-1 font-semibold">{pesos(Number(p.total))}</p>
                  {p.estado === "cancelado" && p.motivo_cancelacion?.includes("reembolsa") && <p className="mt-1 max-w-64 text-xs text-muted-foreground">Te devolvimos el pago completo en Mercado Pago.</p>}
                </div>
              </div>
              <ul className="mt-4 space-y-1 text-sm">
                {p.pedido_items.map((i) => (
                  <li key={i.producto_id} className="flex justify-between gap-3">
                    <span>
                      {i.cantidad} × {i.nombre}
                    </span>
                    <span className="tabular-nums text-muted-foreground">{pesos(Number(i.precio) * i.cantidad)}</span>
                  </li>
                ))}
                <li className="flex justify-between gap-3 text-muted-foreground">
                  <span>Envío {p.envio_opcion.nombre}</span>
                  <span className="tabular-nums">{pesos(Number(p.envio))}</span>
                </li>
              </ul>
              {p.guia && (
                <p className="mt-4 text-sm">
                  Guía {p.envio_opcion.carrier.toUpperCase()}: <span className="font-mono">{p.guia}</span>
                  {p.rastreo_url && (
                    <a href={p.rastreo_url} target="_blank" rel="noopener noreferrer" className="ml-3 inline-flex items-center gap-1 font-semibold text-primary">
                      Rastrear <ArrowUpRight className="size-3.5" aria-hidden />
                    </a>
                  )}
                </p>
              )}
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
