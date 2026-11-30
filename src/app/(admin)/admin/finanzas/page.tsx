"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { Barras, Indicador } from "@/components/graficas";
import { Badge, Boton, Card, Cargando, PageHeader, SeccionTitulo } from "@/components/kit";
import { CATEGORIAS_GASTO, gastos as cargarGastos, guardarGasto, marcarGastoPagado, resumenFinanzas, type Gasto, type ResumenFinanzas } from "@/lib/operacion";
import { pesos } from "@/lib/tienda";
import { cn } from "@/lib/utils";

const PERIODOS = [3, 6, 12] as const;
const mesCorto = (m: string) => new Date(`${m.slice(0, 10)}T12:00:00`).toLocaleDateString("es-MX", { month: "short", year: "2-digit" });
const fecha = (d: string | null) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString("es-MX", { dateStyle: "medium" }) : "—");
const campo = "mt-1 block h-10 w-full rounded-xl border border-input bg-card px-3";
const METODOS = { transferencia: "Transferencia", tarjeta: "Tarjeta", efectivo: "Efectivo", domiciliado: "Domiciliado" };
type Borrador = { id?: string; fecha: string; categoria: string; concepto: string; monto: string; pagado: boolean; vence: string; metodo: string; notas: string };

/** Estado de resultados por mes, ingreso recurrente, cuentas por pagar y registro de gastos (Contabilidad y Dirección). */
export default function FinanzasPage() {
  const [meses, setMeses] = useState<(typeof PERIODOS)[number]>(6);
  const [r, setR] = useState<ResumenFinanzas | null>(null);
  const [lista, setLista] = useState<Gasto[]>([]);
  const [borrador, setBorrador] = useState<Borrador | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hoy] = useState(() => new Date().toISOString().slice(0, 10));

  const cargar = useCallback(() => {
    void Promise.all([resumenFinanzas(meses), cargarGastos()]).then(([a, b]) => {
      setR(a);
      setLista(b);
    });
  }, [meses]);
  useEffect(() => {
    let vigente = true;
    void Promise.all([resumenFinanzas(meses), cargarGastos()])
      .then(([a, b]) => {
        if (!vigente) return;
        setR(a);
        setLista(b);
      })
      .catch(() => vigente && setError("Este módulo es para Contabilidad y Dirección."));
    return () => {
      vigente = false;
    };
  }, [meses]);

  if (error && !r) return <Card className="text-sm text-risk">{error}</Card>;
  if (!r) return <Cargando />;

  const filas = r.meses.map((m) => {
    const ingresos = Number(m.tienda) + Number(m.membresias);
    const egresos = Number(m.gastos) + Number(m.compras);
    return { ...m, ingresos, egresos, utilidad: ingresos - egresos };
  });
  const total = filas.reduce((s, f) => ({ ingresos: s.ingresos + f.ingresos, egresos: s.egresos + f.egresos, utilidad: s.utilidad + f.utilidad }), { ingresos: 0, egresos: 0, utilidad: 0 });
  const margen = total.ingresos ? Math.round((total.utilidad / total.ingresos) * 100) : 0;

  return (
    <>
      <PageHeader eyebrow="Finanzas" title="Estado de resultados" description="Ingresos de la tienda y de membresías (cobrados en Mercado Pago), contra compras de inventario y gastos de operación." />

      <div className="mb-6 flex gap-2" role="group" aria-label="Periodo">
        {PERIODOS.map((p) => (
          <button key={p} type="button" aria-pressed={meses === p} onClick={() => setMeses(p)} className={cn("h-9 rounded-full border px-4 text-sm font-semibold", meses === p ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted")}>
            {p} meses
          </button>
        ))}
      </div>

      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Indicador etiqueta="Ingresos del periodo" valor={pesos(total.ingresos)} nota={`Tienda ${pesos(filas.reduce((s, f) => s + Number(f.tienda), 0))} · Membresías ${pesos(filas.reduce((s, f) => s + Number(f.membresias), 0))}`} />
        <Indicador etiqueta="Utilidad del periodo" valor={pesos(total.utilidad)} nota={`Margen ${margen}% · egresos ${pesos(total.egresos)}`} />
        <Indicador etiqueta="Ingreso recurrente mensual" valor={pesos(Number(r.mrr))} nota={`${r.socios} socios · ${r.renovaciones_30} renuevan en 30 días`} />
        <Indicador etiqueta="Cuentas por pagar" valor={pesos(Number(r.por_pagar))} nota={`${pesos(Number(r.por_pagar_vencido))} vencido`} />
      </div>

      <section className="mb-10">
        <SeccionTitulo>Por mes</SeccionTitulo>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[720px] text-sm tabular-nums">
            <thead className="border-b text-left text-xs text-muted-foreground">
              <tr>
                {["Mes", "Tienda", "Membresías", "Ingresos", "Compras", "Gastos", "Utilidad"].map((h) => (
                  <th key={h} className={cn("px-4 py-3 font-medium", h !== "Mes" && "text-right")}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {filas.map((f) => (
                <tr key={f.mes}>
                  <td className="px-4 py-3 capitalize">{mesCorto(f.mes)}</td>
                  <td className="px-4 py-3 text-right">{pesos(Number(f.tienda))}</td>
                  <td className="px-4 py-3 text-right">{pesos(Number(f.membresias))}</td>
                  <td className="px-4 py-3 text-right font-semibold">{pesos(f.ingresos)}</td>
                  <td className="px-4 py-3 text-right">{pesos(Number(f.compras))}</td>
                  <td className="px-4 py-3 text-right">{pesos(Number(f.gastos))}</td>
                  <td className={cn("px-4 py-3 text-right font-semibold", f.utilidad < 0 && "text-risk")}>{pesos(f.utilidad)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </section>

      <div className="mb-10 grid gap-6 lg:grid-cols-2">
        <Barras titulo="Ingresos por mes" subtitulo="Tienda + membresías" columna="Ingresos" formato={pesos} datos={filas.map((f) => ({ etiqueta: mesCorto(f.mes), valor: f.ingresos }))} />
        <Barras titulo="Gastos por categoría" subtitulo={`Últimos ${meses} meses, sin compras de inventario`} columna="Monto" formato={pesos} datos={r.gastos_categoria.map((g) => ({ etiqueta: CATEGORIAS_GASTO[g.categoria] ?? g.categoria, valor: Number(g.monto) }))} />
        <Barras titulo="Ingreso recurrente por plan" subtitulo="Membresías vigentes" columna="Al mes" formato={pesos} datos={r.socios_plan.map((p) => ({ etiqueta: p.plan, valor: Number(p.mrr), nota: `${p.socios} socios` }))} />
        <Card className="p-5">
          <p className="font-semibold">Inventario</p>
          <p className="mt-4 text-sm text-muted-foreground">Valor a costo (lotes en almacén)</p>
          <p className="text-3xl font-semibold tracking-tight">{pesos(Number(r.inventario_costo))}</p>
          <p className="mt-4 text-sm text-muted-foreground">Valor a precio de venta</p>
          <p className="text-3xl font-semibold tracking-tight">{pesos(Number(r.inventario_venta))}</p>
        </Card>
      </div>

      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <SeccionTitulo cuenta={lista.length} className="mb-0">
            Gastos
          </SeccionTitulo>
          <Boton onClick={() => setBorrador({ fecha: hoy, categoria: "otros", concepto: "", monto: "", pagado: true, vence: "", metodo: "transferencia", notas: "" })}>
            <Plus className="size-4" aria-hidden /> Registrar gasto
          </Boton>
        </div>
        {error && r && <p className="mb-3 text-sm text-risk">{error}</p>}
        {borrador && (
          <Card className="mb-4">
            <form
              className="grid gap-3 sm:grid-cols-3"
              onSubmit={async (e) => {
                e.preventDefault();
                setError(null);
                try {
                  await guardarGasto({ ...borrador, monto: Number(borrador.monto), vence: borrador.pagado ? null : borrador.vence || null, metodo: borrador.metodo || null });
                  setBorrador(null);
                  cargar();
                } catch {
                  setError("No se pudo guardar el gasto (solo Contabilidad puede registrarlos).");
                }
              }}
            >
              <label className="text-sm">
                Fecha
                <input required type="date" className={campo} value={borrador.fecha} onChange={(e) => setBorrador({ ...borrador, fecha: e.target.value })} />
              </label>
              <label className="text-sm">
                Categoría
                <select className={campo} value={borrador.categoria} onChange={(e) => setBorrador({ ...borrador, categoria: e.target.value })}>
                  {Object.entries(CATEGORIAS_GASTO).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm">
                Monto (MXN)
                <input required type="number" min={0.01} step="0.01" className={campo} value={borrador.monto} onChange={(e) => setBorrador({ ...borrador, monto: e.target.value })} />
              </label>
              <label className="text-sm sm:col-span-2">
                Concepto
                <input required minLength={2} className={campo} value={borrador.concepto} onChange={(e) => setBorrador({ ...borrador, concepto: e.target.value })} />
              </label>
              <label className="text-sm">
                Método
                <select className={campo} value={borrador.metodo} onChange={(e) => setBorrador({ ...borrador, metodo: e.target.value })}>
                  {Object.entries(METODOS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={borrador.pagado} onChange={(e) => setBorrador({ ...borrador, pagado: e.target.checked })} /> Ya está pagado
              </label>
              {!borrador.pagado && (
                <label className="text-sm">
                  Vence
                  <input type="date" className={campo} value={borrador.vence} onChange={(e) => setBorrador({ ...borrador, vence: e.target.value })} />
                </label>
              )}
              <div className="flex gap-3 sm:col-span-3 sm:justify-end">
                <Boton type="submit">Guardar</Boton>
                <Boton variant="ghost" onClick={() => setBorrador(null)}>
                  Cancelar
                </Boton>
              </div>
            </form>
          </Card>
        )}
        <Card className="max-h-[36rem] divide-y overflow-y-auto p-0">
          {lista.length === 0 && <p className="p-5 text-sm text-muted-foreground">Sin gastos registrados.</p>}
          {lista.map((g) => {
            const vencido = !g.pagado && g.vence && g.vence < hoy;
            return (
              <div key={g.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{g.concepto}</p>
                  <p className="text-xs text-muted-foreground">
                    {fecha(g.fecha)} · {CATEGORIAS_GASTO[g.categoria] ?? g.categoria}
                    {g.metodo ? ` · ${METODOS[g.metodo as keyof typeof METODOS] ?? g.metodo}` : ""}
                  </p>
                </div>
                <p className="font-semibold tabular-nums">{pesos(g.monto)}</p>
                {g.pagado ? (
                  <Badge tone="ok">Pagado</Badge>
                ) : (
                  <>
                    <Badge tone={vencido ? "risk" : "warn"}>{vencido ? `Vencido ${fecha(g.vence)}` : `Por pagar${g.vence ? ` · ${fecha(g.vence)}` : ""}`}</Badge>
                    <button type="button" className="text-xs font-semibold text-primary" onClick={() => void marcarGastoPagado(g.id).then(cargar)}>
                      Marcar pagado
                    </button>
                  </>
                )}
              </div>
            );
          })}
        </Card>
      </section>
    </>
  );
}
