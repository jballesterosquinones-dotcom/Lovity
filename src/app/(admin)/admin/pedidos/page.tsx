"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge, Boton, Card, Cargando, PageHeader, SeccionTitulo } from "@/components/kit";
import { actualizarPedido, cancelarPedido, ETIQUETA_PEDIDO, pedidosAdmin, pesos, type EstadoPedido, type Pedido } from "@/lib/tienda";
import { cn } from "@/lib/utils";

const FILTROS: (EstadoPedido | "todos")[] = ["pagado", "preparando", "enviado", "entregado", "pendiente_pago", "cancelado", "todos"];
const CAMPO = "h-9 rounded-lg border border-input bg-card px-2 text-sm outline-none focus:border-primary";
// Página de rastreo de cada paquetería (la guía se agrega al final).
const RASTREO: Record<string, string> = {
  fedex: "https://www.fedex.com/fedextrack/?trknbr=",
  dhl: "https://www.dhl.com/mx-es/home/rastreo.html?tracking-id=",
  estafeta: "https://www.estafeta.com/rastrear-envio?guias=",
};

/** Pedidos de la tienda: preparar, enviar con guía y marcar como entregados. */
export default function PedidosAdminPage() {
  const [lista, setLista] = useState<Pedido[] | null>(null);
  const [filtro, setFiltro] = useState<EstadoPedido | "todos">("pagado");
  const cargar = useCallback(() => void pedidosAdmin().then(setLista), []);

  useEffect(() => {
    let vigente = true;
    void pedidosAdmin().then((l) => vigente && setLista(l));
    return () => {
      vigente = false;
    };
  }, []);

  if (!lista) return <Cargando />;
  const visibles = filtro === "todos" ? lista : lista.filter((p) => p.estado === filtro);
  const ventas = lista.filter((p) => !["pendiente_pago", "cancelado"].includes(p.estado)).reduce((s, p) => s + Number(p.total), 0);

  return (
    <>
      <PageHeader eyebrow="Tienda" title="Pedidos" description={`Ventas pagadas: ${pesos(ventas)}. Los pedidos pasan a “Pagado” solos cuando Mercado Pago confirma el cobro.`} />
      <div className="mb-4 flex flex-wrap gap-1 rounded-xl bg-muted p-1 text-sm">
        {FILTROS.map((f) => (
          <button key={f} type="button" onClick={() => setFiltro(f)} className={cn("rounded-lg px-3 py-1.5 font-medium", filtro === f ? "bg-card shadow-card" : "text-muted-foreground")}>
            {f === "todos" ? "Todos" : ETIQUETA_PEDIDO[f]} ({f === "todos" ? lista.length : lista.filter((p) => p.estado === f).length})
          </button>
        ))}
      </div>
      <SeccionTitulo cuenta={visibles.length}>Pedidos</SeccionTitulo>
      {visibles.length === 0 ? (
        <Card className="text-sm text-muted-foreground">No hay pedidos en este estado.</Card>
      ) : (
        <div className="space-y-3">
          {visibles.map((p) => (
            <TarjetaPedido key={p.id} pedido={p} alCambiar={cargar} />
          ))}
        </div>
      )}
    </>
  );
}

function TarjetaPedido({ pedido: p, alCambiar }: { pedido: Pedido; alCambiar: () => void }) {
  const [guia, setGuia] = useState(p.guia ?? "");
  const [error, setError] = useState<string | null>(null);
  const d = p.direccion;
  // Cancelar va por el servidor para cerrar también la liga de pago.
  const cambiarEstado = (estado: EstadoPedido) => {
    setError(null);
    void (estado === "cancelado" ? cancelarPedido(p.id) : actualizarPedido(p.id, { estado })).then(alCambiar, (e: Error) => setError(e.message || "No se pudo cambiar el estado."));
  };
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-semibold">Pedido {p.id.slice(0, 8).toUpperCase()}</p>
          <p className="text-sm text-muted-foreground">{new Date(p.creado).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" })}</p>
        </div>
        <div className="text-right">
          <Badge tone={p.estado === "entregado" ? "ok" : p.estado === "cancelado" || p.estado === "pendiente_pago" ? "neutral" : "primary"}>{ETIQUETA_PEDIDO[p.estado]}</Badge>
          <p className="mt-1 font-semibold">{pesos(Number(p.total))}</p>
          {p.estado === "cancelado" && p.motivo_cancelacion && <p className="mt-1 max-w-64 text-xs text-muted-foreground">{p.motivo_cancelacion}</p>}
        </div>
      </div>
      <div className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
        <ul className="space-y-1">
          {p.pedido_items.map((i) => (
            <li key={i.producto_id}>
              {i.cantidad} × {i.nombre}
            </li>
          ))}
          <li className="text-muted-foreground">
            Envío: {p.envio_opcion.nombre} ({pesos(Number(p.envio))}, {p.envio_opcion.estimado})
          </li>
        </ul>
        <p className="text-muted-foreground">
          <span className="font-medium text-foreground">{d.nombre}</span> · {d.telefono}
          <br />
          {d.calle} {d.numero}, {d.colonia}
          <br />
          {d.ciudad}, {d.estado}, C.P. {d.cp}
          {d.referencias && (
            <>
              <br />
              {d.referencias}
            </>
          )}
        </p>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t pt-4">
        <select aria-label="Estado del pedido" className={CAMPO} value={p.estado} onChange={(e) => cambiarEstado(e.target.value as EstadoPedido)}>
          {(Object.keys(ETIQUETA_PEDIDO) as EstadoPedido[]).map((e) => (
            <option key={e} value={e}>
              {ETIQUETA_PEDIDO[e]}
            </option>
          ))}
        </select>
        <input aria-label="Número de guía" placeholder={`Guía ${p.envio_opcion.carrier.toUpperCase()}`} className={`${CAMPO} w-56 font-mono`} value={guia} onChange={(e) => setGuia(e.target.value)} />
        <Boton
          variant="secondary"
          disabled={!guia.trim()}
          onClick={() =>
            void actualizarPedido(p.id, {
              guia: guia.trim(),
              rastreo_url: RASTREO[p.envio_opcion.carrier] ? RASTREO[p.envio_opcion.carrier] + encodeURIComponent(guia.trim()) : null,
              estado: p.estado === "pagado" || p.estado === "preparando" ? "enviado" : p.estado,
            }).then(alCambiar)
          }
        >
          Guardar guía y marcar enviado
        </Boton>
      </div>
      {error && <p className="mt-2 text-sm text-risk">{error}</p>}
    </Card>
  );
}
