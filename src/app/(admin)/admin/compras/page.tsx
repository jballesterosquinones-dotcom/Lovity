"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Indicador } from "@/components/graficas";
import { Badge, Boton, Card, Cargando, PageHeader, SeccionTitulo } from "@/components/kit";
import { actualizarOrden, crearOrden, guardarProveedor, inventario, ordenes as cargarOrdenes, proveedores as cargarProveedores, recibirOrden, type Orden, type ProductoInventario, type Proveedor } from "@/lib/operacion";
import { pesos } from "@/lib/tienda";

const ESTADO: Record<Orden["estado"], { texto: string; tono: "neutral" | "warn" | "ok" | "primary" }> = {
  borrador: { texto: "Borrador", tono: "neutral" },
  enviada: { texto: "Enviada", tono: "primary" },
  recibida: { texto: "Recibida", tono: "ok" },
  cancelada: { texto: "Cancelada", tono: "neutral" },
};
const fecha = (d: string | null) => (d ? new Date(d.length === 10 ? `${d}T12:00:00` : d).toLocaleDateString("es-MX", { dateStyle: "medium" }) : "—");
const campo = "mt-1 block h-10 w-full rounded-xl border border-input bg-card px-3";
type Partida = { producto_id: string; cantidad: string; costo_unitario: string };

/** Proveedores, órdenes de compra, recepción con lote y caducidad, y control de pago (cuentas por pagar). */
export default function ComprasPage() {
  const [ords, setOrds] = useState<Orden[] | null>(null);
  const [provs, setProvs] = useState<Proveedor[]>([]);
  const [productos, setProductos] = useState<ProductoInventario[]>([]);
  const [nueva, setNueva] = useState<{ proveedor: string; partidas: Partida[]; esperada: string; notas: string } | null>(null);
  const [proveedor, setProveedor] = useState<(Partial<Proveedor> & { nombre: string }) | null>(null);
  const [recibiendo, setRecibiendo] = useState<{ orden: Orden; lotes: Record<string, { lote: string; caducidad: string }> } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ahora] = useState(() => Date.now());

  const cargar = useCallback(() => {
    void Promise.all([cargarOrdenes(), cargarProveedores(), inventario()]).then(([o, p, i]) => {
      setOrds(o);
      setProvs(p);
      setProductos(i);
    });
  }, []);
  useEffect(() => {
    let vigente = true;
    void Promise.all([cargarOrdenes(), cargarProveedores(), inventario()]).then(([o, p, i]) => {
      if (!vigente) return;
      setOrds(o);
      setProvs(p);
      setProductos(i);
    });
    return () => {
      vigente = false;
    };
  }, []);

  const intentar = async (accion: () => Promise<void>) => {
    setError(null);
    try {
      await accion();
      cargar();
      return true;
    } catch (e) {
      setError(e instanceof Error && e.message.includes("sin_permiso") ? "Tu rol no permite esta acción." : e instanceof Error ? e.message : "No se pudo guardar.");
      return false;
    }
  };

  if (!ords) return <Cargando />;
  const abiertas = ords.filter((o) => o.estado === "enviada" || o.estado === "borrador");
  const porPagar = ords.filter((o) => o.estado === "recibida" && !o.pagada);
  const vencidas = porPagar.filter((o) => o.vence && Date.parse(`${o.vence}T23:59:59`) < ahora);

  return (
    <>
      <PageHeader eyebrow="Operación" title="Compras y proveedores" description="Crea órdenes de compra, recíbelas con número de lote y caducidad (entran solas al inventario) y controla lo que se debe a cada proveedor." />

      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Indicador etiqueta="Órdenes abiertas" valor={String(abiertas.length)} nota={pesos(abiertas.reduce((s, o) => s + Number(o.total), 0))} />
        <Indicador etiqueta="Por pagar a proveedores" valor={pesos(porPagar.reduce((s, o) => s + Number(o.total), 0))} nota={`${porPagar.length} órdenes`} />
        <Indicador etiqueta="Vencido" valor={pesos(vencidas.reduce((s, o) => s + Number(o.total), 0))} nota={`${vencidas.length} órdenes`} />
        <Indicador etiqueta="Proveedores activos" valor={String(provs.filter((p) => p.activo).length)} />
      </div>

      {error && <Card className="mb-6 border-risk/40 text-sm text-risk">{error}</Card>}

      <section className="mb-10">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <SeccionTitulo cuenta={ords.length} className="mb-0">
            Órdenes de compra
          </SeccionTitulo>
          <Boton onClick={() => setNueva({ proveedor: provs[0]?.id ?? "", partidas: [{ producto_id: "", cantidad: "", costo_unitario: "" }], esperada: "", notas: "" })} disabled={!provs.length}>
            <Plus className="size-4" aria-hidden /> Nueva orden
          </Boton>
        </div>

        {nueva && (
          <Card className="mb-4">
            <form
              className="space-y-4"
              onSubmit={async (e) => {
                e.preventDefault();
                const partidas = nueva.partidas.filter((p) => p.producto_id && Number(p.cantidad) > 0).map((p) => ({ producto_id: p.producto_id, cantidad: Math.round(Number(p.cantidad)), costo_unitario: Number(p.costo_unitario) || 0 }));
                if (!partidas.length) return setError("Agrega al menos una partida.");
                if (await intentar(() => crearOrden(nueva.proveedor, partidas, nueva.esperada || null, nueva.notas))) setNueva(null);
              }}
            >
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="text-sm">
                  Proveedor
                  <select className={campo} value={nueva.proveedor} onChange={(e) => setNueva({ ...nueva, proveedor: e.target.value })}>
                    {provs.filter((p) => p.activo).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nombre}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-sm">
                  Llegada esperada
                  <input type="date" className={campo} value={nueva.esperada} onChange={(e) => setNueva({ ...nueva, esperada: e.target.value })} />
                </label>
                <label className="text-sm">
                  Notas
                  <input className={campo} value={nueva.notas} onChange={(e) => setNueva({ ...nueva, notas: e.target.value })} />
                </label>
              </div>
              {nueva.partidas.map((p, i) => {
                const cambiar = (c: Partial<Partida>) => setNueva({ ...nueva, partidas: nueva.partidas.map((x, j) => (j === i ? { ...x, ...c } : x)) });
                return (
                  <div key={i} className="flex flex-wrap items-end gap-3">
                    <label className="min-w-56 flex-1 text-sm">
                      Producto
                      <select
                        className={campo}
                        value={p.producto_id}
                        onChange={(e) => cambiar({ producto_id: e.target.value, costo_unitario: p.costo_unitario || String(productos.find((x) => x.id === e.target.value)?.costo || "") })}
                      >
                        <option value="">Elige…</option>
                        {productos.map((x) => (
                          <option key={x.id} value={x.id}>
                            {x.nombre} (exist. {x.stock})
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="w-28 text-sm">
                      Piezas
                      <input type="number" min={1} className={campo} value={p.cantidad} onChange={(e) => cambiar({ cantidad: e.target.value })} />
                    </label>
                    <label className="w-36 text-sm">
                      Costo unitario
                      <input type="number" min={0} step="0.01" className={campo} value={p.costo_unitario} onChange={(e) => cambiar({ costo_unitario: e.target.value })} />
                    </label>
                    <button type="button" aria-label="Quitar partida" className="mb-2 text-muted-foreground hover:text-risk" onClick={() => setNueva({ ...nueva, partidas: nueva.partidas.filter((_, j) => j !== i) })}>
                      <Trash2 className="size-4" aria-hidden />
                    </button>
                  </div>
                );
              })}
              <div className="flex flex-wrap items-center gap-3">
                <Boton variant="secondary" onClick={() => setNueva({ ...nueva, partidas: [...nueva.partidas, { producto_id: "", cantidad: "", costo_unitario: "" }] })}>
                  <Plus className="size-4" aria-hidden /> Partida
                </Boton>
                <p className="flex-1 text-right text-sm text-muted-foreground">
                  Subtotal {pesos(nueva.partidas.reduce((s, p) => s + Number(p.cantidad || 0) * Number(p.costo_unitario || 0), 0))} + IVA 16%
                </p>
                <Boton type="submit">Crear y enviar</Boton>
                <Boton variant="ghost" onClick={() => setNueva(null)}>
                  Cancelar
                </Boton>
              </div>
            </form>
          </Card>
        )}

        <Card className="divide-y p-0">
          {ords.length === 0 && <p className="p-5 text-sm text-muted-foreground">Aún no hay órdenes de compra.</p>}
          {ords.map((o) => {
            const vencida = o.estado === "recibida" && !o.pagada && o.vence && Date.parse(`${o.vence}T23:59:59`) < ahora;
            return (
              <div key={o.id} className="px-5 py-4 text-sm">
                <div className="flex flex-wrap items-center gap-3">
                  <p className="font-semibold">OC-{o.folio}</p>
                  <p className="flex-1 text-muted-foreground">
                    {o.proveedores?.nombre} · {fecha(o.fecha)}
                    {o.estado === "recibida" ? ` · recibida ${fecha(o.recibida_en)}` : o.fecha_esperada ? ` · llega ${fecha(o.fecha_esperada)}` : ""}
                  </p>
                  <p className="font-semibold tabular-nums">{pesos(Number(o.total))}</p>
                  <Badge tone={ESTADO[o.estado].tono}>{ESTADO[o.estado].texto}</Badge>
                  {o.estado === "recibida" && <Badge tone={o.pagada ? "ok" : vencida ? "risk" : "warn"}>{o.pagada ? `Pagada ${fecha(o.pagada_en)}` : vencida ? `Vencida ${fecha(o.vence)}` : `Vence ${fecha(o.vence)}`}</Badge>}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{o.orden_compra_items.map((i) => `${i.productos?.nombre} × ${i.cantidad} @ ${pesos(Number(i.costo_unitario))}`).join(" · ")}</p>
                <div className="mt-2 flex flex-wrap gap-4 text-xs font-semibold text-primary">
                  {(o.estado === "enviada" || o.estado === "borrador") && (
                    <>
                      <button type="button" onClick={() => setRecibiendo({ orden: o, lotes: Object.fromEntries(o.orden_compra_items.map((i) => [i.producto_id, { lote: "", caducidad: "" }])) })}>
                        Recibir mercancía
                      </button>
                      <button type="button" className="text-muted-foreground" onClick={() => void intentar(() => actualizarOrden(o.id, { estado: "cancelada" }))}>
                        Cancelar orden
                      </button>
                    </>
                  )}
                  {o.estado === "recibida" && !o.pagada && (
                    <button type="button" onClick={() => void intentar(() => actualizarOrden(o.id, { pagada: true, pagada_en: new Date().toISOString().slice(0, 10) }))}>
                      Marcar como pagada
                    </button>
                  )}
                </div>

                {recibiendo?.orden.id === o.id && (
                  <form
                    className="mt-4 space-y-3 rounded-xl bg-muted/50 p-4"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const partidas = Object.entries(recibiendo.lotes).map(([producto_id, v]) => ({ producto_id, ...v }));
                      if (await intentar(() => recibirOrden(o.id, partidas))) setRecibiendo(null);
                    }}
                  >
                    <p className="font-semibold">Recepción: número de lote y caducidad de cada partida</p>
                    {o.orden_compra_items.map((i) => (
                      <div key={i.producto_id} className="flex flex-wrap items-end gap-3">
                        <p className="min-w-48 flex-1 pb-2">
                          {i.productos?.nombre} × {i.cantidad}
                        </p>
                        <label className="w-40 text-xs">
                          Lote
                          <input className={campo} placeholder={`OC-${o.folio}`} value={recibiendo.lotes[i.producto_id]?.lote ?? ""} onChange={(e) => setRecibiendo({ ...recibiendo, lotes: { ...recibiendo.lotes, [i.producto_id]: { ...recibiendo.lotes[i.producto_id], lote: e.target.value } } })} />
                        </label>
                        <label className="w-44 text-xs">
                          Caducidad
                          <input type="date" className={campo} value={recibiendo.lotes[i.producto_id]?.caducidad ?? ""} onChange={(e) => setRecibiendo({ ...recibiendo, lotes: { ...recibiendo.lotes, [i.producto_id]: { ...recibiendo.lotes[i.producto_id], caducidad: e.target.value } } })} />
                        </label>
                      </div>
                    ))}
                    <div className="flex gap-3">
                      <Boton type="submit">Confirmar recepción</Boton>
                      <Boton variant="ghost" onClick={() => setRecibiendo(null)}>
                        Cancelar
                      </Boton>
                    </div>
                  </form>
                )}
              </div>
            );
          })}
        </Card>
      </section>

      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <SeccionTitulo cuenta={provs.length} className="mb-0">
            Proveedores
          </SeccionTitulo>
          <Boton variant="secondary" onClick={() => setProveedor({ nombre: "", dias_credito: 30, activo: true })}>
            <Plus className="size-4" aria-hidden /> Proveedor
          </Boton>
        </div>
        {proveedor && (
          <Card className="mb-4">
            <form
              className="grid gap-3 sm:grid-cols-3"
              onSubmit={async (e) => {
                e.preventDefault();
                if (await intentar(() => guardarProveedor(proveedor))) setProveedor(null);
              }}
            >
              {(
                [
                  ["nombre", "Nombre o razón social"],
                  ["rfc", "RFC"],
                  ["contacto", "Contacto"],
                  ["telefono", "Teléfono"],
                  ["correo", "Correo"],
                ] as const
              ).map(([k, etiqueta]) => (
                <label key={k} className="text-sm">
                  {etiqueta}
                  <input required={k === "nombre"} className={campo} value={proveedor[k] ?? ""} onChange={(e) => setProveedor({ ...proveedor, [k]: e.target.value })} />
                </label>
              ))}
              <label className="text-sm">
                Días de crédito
                <input type="number" min={0} className={campo} value={proveedor.dias_credito ?? 0} onChange={(e) => setProveedor({ ...proveedor, dias_credito: Number(e.target.value) })} />
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={proveedor.activo ?? true} onChange={(e) => setProveedor({ ...proveedor, activo: e.target.checked })} /> Activo
              </label>
              <div className="flex gap-3 sm:col-span-2 sm:justify-end">
                <Boton type="submit">Guardar</Boton>
                <Boton variant="ghost" onClick={() => setProveedor(null)}>
                  Cancelar
                </Boton>
              </div>
            </form>
          </Card>
        )}
        <Card className="divide-y p-0">
          {provs.length === 0 && <p className="p-5 text-sm text-muted-foreground">Da de alta tu primer proveedor para crear órdenes.</p>}
          {provs.map((p) => (
            <div key={p.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
              <div className="flex-1">
                <p className="font-semibold">{p.nombre}</p>
                <p className="text-xs text-muted-foreground">{[p.rfc, p.contacto, p.telefono, p.correo].filter(Boolean).join(" · ") || "Sin datos de contacto"}</p>
              </div>
              <p className="text-muted-foreground">{p.dias_credito} días de crédito</p>
              {!p.activo && <Badge>Inactivo</Badge>}
              <button type="button" className="text-xs font-semibold text-primary" onClick={() => setProveedor(p)}>
                Editar
              </button>
            </div>
          ))}
        </Card>
      </section>
    </>
  );
}
