"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Indicador } from "@/components/graficas";
import { Badge, Boton, Card, Cargando, PageHeader, SeccionTitulo } from "@/components/kit";
import { ajustar, cambiarMinimo, inventario, lotes as cargarLotes, movimientos as cargarMovimientos, type Lote, type Movimiento, type ProductoInventario } from "@/lib/operacion";
import { pesos } from "@/lib/tienda";
import { cn } from "@/lib/utils";

const TIPO: Record<Movimiento["tipo"], string> = { entrada: "Entrada", venta: "Venta", ajuste: "Ajuste", merma: "Merma", devolucion: "Devolución" };
const fecha = (d: string) => new Date(d.length === 10 ? `${d}T12:00:00` : d).toLocaleDateString("es-MX", { dateStyle: "medium" });

/** Existencias por producto, lotes con caducidad, alertas de mínimo y bitácora de movimientos. */
export default function InventarioPage() {
  const [productos, setProductos] = useState<ProductoInventario[] | null>(null);
  const [lotes, setLotes] = useState<Lote[]>([]);
  const [movs, setMovs] = useState<Movimiento[]>([]);
  const [ajuste, setAjuste] = useState<{ producto: string; cantidad: string; tipo: "ajuste" | "merma" | "devolucion"; motivo: string } | null>(null);
  const [ahora] = useState(() => Date.now());
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(() => {
    void Promise.all([inventario(), cargarLotes(), cargarMovimientos()]).then(([p, l, m]) => {
      setProductos(p);
      setLotes(l);
      setMovs(m);
    });
  }, []);
  useEffect(() => {
    let vigente = true;
    void Promise.all([inventario(), cargarLotes(), cargarMovimientos()]).then(([p, l, m]) => {
      if (!vigente) return;
      setProductos(p);
      setLotes(l);
      setMovs(m);
    });
    return () => {
      vigente = false;
    };
  }, []);

  if (!productos) return <Cargando />;
  const bajos = productos.filter((p) => p.activo && p.stock <= p.stock_minimo);
  const en90 = ahora + 90 * 86_400_000;
  const porCaducar = lotes.filter((l) => l.caducidad && Date.parse(l.caducidad) <= en90);
  const valorCosto = productos.reduce((s, p) => s + p.stock * p.costo, 0);
  const valorVenta = productos.reduce((s, p) => s + p.stock * p.precio, 0);
  const nombre = (id: string) => productos.find((p) => p.id === id)?.nombre ?? "—";

  return (
    <>
      <PageHeader eyebrow="Operación" title="Inventario" description="Las existencias se actualizan solas con cada compra recibida, venta pagada, ajuste o merma. Las ventas salen primero del lote que caduca antes." />

      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Indicador etiqueta="Piezas en almacén" valor={productos.reduce((s, p) => s + p.stock, 0).toLocaleString("es-MX")} nota={`${productos.length} productos`} />
        <Indicador etiqueta="Valor a costo" valor={pesos(valorCosto)} nota={`${pesos(valorVenta)} a precio de venta`} />
        <Indicador etiqueta="Bajo el mínimo" valor={String(bajos.length)} nota="Productos por resurtir" />
        <Indicador etiqueta="Lotes por caducar (90 días)" valor={String(porCaducar.length)} />
      </div>

      {bajos.length > 0 && (
        <Card className="mb-8 border-warn/40 bg-warn-soft/40">
          <p className="flex items-center gap-2 font-semibold text-warn">
            <AlertTriangle className="size-5" aria-hidden /> Resurtir: {bajos.map((p) => `${p.nombre} (${p.stock})`).join(", ")}
          </p>
        </Card>
      )}

      <section className="mb-10">
        <SeccionTitulo cuenta={productos.length}>Existencias</SeccionTitulo>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="border-b text-left text-xs text-muted-foreground">
              <tr>
                {["Producto", "Existencia", "Mínimo", "Costo", "Valor a costo", ""].map((h) => (
                  <th key={h} className="px-4 py-3 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {productos.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{p.nombre}</p>
                    <p className="text-xs text-muted-foreground">{p.sku}</p>
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    <span className={cn("font-semibold", p.stock <= p.stock_minimo && "text-warn")}>{p.stock}</span>
                  </td>
                  <td className="px-4 py-3">
                    <input type="number" min={0} defaultValue={p.stock_minimo} aria-label={`Mínimo de ${p.nombre}`} onBlur={(e) => e.target.value !== "" && Number(e.target.value) !== p.stock_minimo && void cambiarMinimo(p.id, Number(e.target.value)).then(cargar)} className="h-8 w-20 rounded-lg border border-input bg-card px-2 tabular-nums" />
                  </td>
                  <td className="px-4 py-3 tabular-nums">{pesos(p.costo)}</td>
                  <td className="px-4 py-3 tabular-nums">{pesos(p.costo * p.stock)}</td>
                  <td className="px-4 py-3 text-right">
                    <button type="button" className="text-xs font-semibold text-primary" onClick={() => setAjuste({ producto: p.id, cantidad: "", tipo: "ajuste", motivo: "" })}>
                      Ajustar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </section>

      {ajuste && (
        <Card className="mb-10">
          <p className="mb-3 font-semibold">Ajuste de {nombre(ajuste.producto)}</p>
          <form
            className="flex flex-wrap items-end gap-3"
            onSubmit={async (e) => {
              e.preventDefault();
              const n = Math.round(Number(ajuste.cantidad));
              if (!n) return;
              setError(null);
              try {
                await ajustar(ajuste.producto, null, ajuste.tipo === "merma" ? -Math.abs(n) : n, ajuste.tipo, ajuste.motivo);
                setAjuste(null);
                cargar();
              } catch (err) {
                setError(err instanceof Error && err.message.includes("sin_permiso") ? "Solo Almacén puede registrar ajustes." : "No se pudo registrar: revisa que la existencia no quede negativa.");
              }
            }}
          >
            <label className="text-sm">
              Tipo
              <select className="mt-1 block h-10 rounded-xl border border-input bg-card px-3" value={ajuste.tipo} onChange={(e) => setAjuste({ ...ajuste, tipo: e.target.value as "ajuste" | "merma" | "devolucion" })}>
                <option value="ajuste">Ajuste (conteo físico)</option>
                <option value="merma">Merma (daño, caducidad)</option>
                <option value="devolucion">Devolución de cliente</option>
              </select>
            </label>
            <label className="text-sm">
              Piezas {ajuste.tipo === "ajuste" ? "(+ o −)" : ""}
              <input required type="number" className="mt-1 block h-10 w-28 rounded-xl border border-input bg-card px-3" value={ajuste.cantidad} onChange={(e) => setAjuste({ ...ajuste, cantidad: e.target.value })} />
            </label>
            <label className="min-w-56 flex-1 text-sm">
              Motivo
              <input required className="mt-1 block h-10 w-full rounded-xl border border-input bg-card px-3" value={ajuste.motivo} onChange={(e) => setAjuste({ ...ajuste, motivo: e.target.value })} />
            </label>
            <Boton type="submit">Registrar</Boton>
            <Boton variant="ghost" onClick={() => setAjuste(null)}>
              Cancelar
            </Boton>
          </form>
          {error && <p className="mt-3 text-sm text-risk">{error}</p>}
        </Card>
      )}

      <div className="grid gap-8 lg:grid-cols-2">
        <section>
          <SeccionTitulo cuenta={lotes.length}>Lotes con existencia</SeccionTitulo>
          <Card className="max-h-[28rem] divide-y overflow-y-auto p-0">
            {lotes.length === 0 && <p className="p-5 text-sm text-muted-foreground">Sin lotes registrados. Se crean al recibir órdenes de compra.</p>}
            {lotes.map((l) => {
              const pronto = l.caducidad && Date.parse(l.caducidad) <= en90;
              return (
                <div key={l.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                  <div>
                    <p className="font-medium">{nombre(l.producto_id)}</p>
                    <p className="text-xs text-muted-foreground">
                      Lote {l.lote} · recibido {fecha(l.recibido_en)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="tabular-nums">
                      {l.cantidad_actual} / {l.cantidad_inicial} pzas
                    </p>
                    {l.caducidad && <Badge tone={pronto ? "warn" : "neutral"}>Caduca {fecha(l.caducidad)}</Badge>}
                  </div>
                </div>
              );
            })}
          </Card>
        </section>
        <section>
          <SeccionTitulo>Últimos movimientos</SeccionTitulo>
          <Card className="max-h-[28rem] divide-y overflow-y-auto p-0">
            {movs.length === 0 && <p className="p-5 text-sm text-muted-foreground">Sin movimientos todavía.</p>}
            {movs.map((m) => (
              <div key={m.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium">{m.productos?.nombre}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {TIPO[m.tipo]} · {m.motivo || "—"} · {new Date(m.creado).toLocaleString("es-MX", { dateStyle: "short", timeStyle: "short" })}
                  </p>
                </div>
                <span className={cn("font-semibold tabular-nums", m.cantidad > 0 ? "text-ok" : "text-foreground")}>
                  {m.cantidad > 0 ? "+" : ""}
                  {m.cantidad}
                </span>
              </div>
            ))}
          </Card>
        </section>
      </div>
    </>
  );
}
