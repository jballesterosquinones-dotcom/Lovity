"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Barras, Indicador } from "@/components/graficas";
import { Badge, Card, Cargando, PageHeader, SeccionTitulo } from "@/components/kit";
import { cliente } from "@/lib/nube";
import { suscripciones, type SocioFila } from "@/lib/operacion";
import { pesos } from "@/lib/tienda";
import { cn } from "@/lib/utils";

const PLAN: Record<string, string> = { bienestar: "Bienestar y belleza", control: "Control de peso y diabetes", integral: "Salud integral" };
const ESTADO: Record<string, string> = { pendiente_pago: "Pendiente de pago", activa: "Activa", vencida: "Vencida" };
const fecha = (d: string | null) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString("es-MX", { dateStyle: "medium" }) : "—");
const FILTROS = { vigentes: "Vigentes", renovar: "Renuevan en 30 días", pendientes: "Pendientes de pago", vencidas: "Vencidas" } as const;

/** Socios por plan, ingreso recurrente y renovaciones próximas (Ventas, Contabilidad y Dirección). */
export default function MembresiasPage() {
  const [filas, setFilas] = useState<SocioFila[] | null>(null);
  const [contactos, setContactos] = useState<Record<string, { id: string; nombre: string }>>({});
  const [filtro, setFiltro] = useState<keyof typeof FILTROS>("vigentes");
  const [hoy] = useState(() => new Date().toISOString().slice(0, 10));
  const [en30] = useState(() => new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10));

  useEffect(() => {
    let vigente = true;
    void suscripciones().then(async (s) => {
      // Los nombres salen del CRM (cada paciente con cuenta tiene su contacto); si el rol no lo ve, queda el folio.
      const ids = [...new Set(s.map((x) => x.paciente_id))];
      const { data } = ids.length ? await cliente().from("crm_contactos").select("id, nombre, user_id").in("user_id", ids) : { data: [] };
      if (!vigente) return;
      setContactos(Object.fromEntries(((data ?? []) as { id: string; nombre: string; user_id: string }[]).map((c) => [c.user_id, { id: c.id, nombre: c.nombre }])));
      setFilas(s);
    });
    return () => {
      vigente = false;
    };
  }, []);

  if (!filas) return <Cargando />;
  const vigentes = filas.filter((s) => s.estado === "activa" && s.fin && s.fin >= hoy);
  const mrr = vigentes.reduce((t, s) => t + Number(s.precio_mensual), 0);
  const socios = new Set(vigentes.map((s) => s.paciente_id)).size;
  const renovar = vigentes.filter((s) => s.fin! <= en30);
  const lista = { vigentes, renovar, pendientes: filas.filter((s) => s.estado === "pendiente_pago"), vencidas: filas.filter((s) => s.estado === "vencida" || (s.estado === "activa" && s.fin && s.fin < hoy)) }[filtro];
  const porPlan = Object.keys(PLAN).map((p) => {
    const del = vigentes.filter((s) => s.plan === p);
    return { etiqueta: PLAN[p], valor: new Set(del.map((s) => s.paciente_id)).size, nota: `${pesos(del.reduce((t, s) => t + Number(s.precio_mensual), 0))} al mes` };
  });

  return (
    <>
      <PageHeader eyebrow="Comercial" title="Membresías" description="Pacientes con plan de pago vigente, cuánto ingresa cada mes de forma recurrente y quién está por renovar." />

      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Indicador etiqueta="Socios vigentes" valor={String(socios)} />
        <Indicador etiqueta="Ingreso recurrente mensual" valor={pesos(mrr)} nota={socios ? `${pesos(mrr / socios)} promedio por socio` : undefined} />
        <Indicador etiqueta="Renuevan en 30 días" valor={String(renovar.length)} nota={pesos(renovar.reduce((t, s) => t + Number(s.precio_mensual), 0)) + " al mes en juego"} />
        <Indicador etiqueta="Pendientes de pago" valor={String(filas.filter((s) => s.estado === "pendiente_pago").length)} />
      </div>

      <div className="mb-10">
        <Barras titulo="Socios por plan" subtitulo="Membresías vigentes" columna="Socios" datos={porPlan} />
      </div>

      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filtro">
        {(Object.keys(FILTROS) as (keyof typeof FILTROS)[]).map((f) => (
          <button key={f} type="button" aria-pressed={filtro === f} onClick={() => setFiltro(f)} className={cn("h-9 rounded-full border px-4 text-sm font-semibold", filtro === f ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted")}>
            {FILTROS[f]}
          </button>
        ))}
      </div>
      <SeccionTitulo cuenta={lista.length}>{FILTROS[filtro]}</SeccionTitulo>
      <Card className="divide-y p-0">
        {lista.length === 0 && <p className="p-5 text-sm text-muted-foreground">Nada en esta vista.</p>}
        {lista.map((s) => {
          const c = contactos[s.paciente_id];
          return (
            <div key={s.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
              <div className="min-w-0 flex-1">
                {c ? (
                  <Link href={`/admin/crm/${c.id}`} className="font-semibold hover:text-primary">
                    {c.nombre}
                  </Link>
                ) : (
                  <p className="font-semibold">Paciente {s.paciente_id.slice(0, 8)}</p>
                )}
                <p className="text-xs text-muted-foreground">
                  {PLAN[s.plan] ?? s.plan} · {s.meses} meses · {fecha(s.inicio)} – {fecha(s.fin)}
                </p>
              </div>
              <p className="tabular-nums">{pesos(Number(s.precio_mensual))}/mes</p>
              <p className="font-semibold tabular-nums">{pesos(Number(s.total))}</p>
              <Badge tone={s.estado === "activa" ? (s.fin && s.fin <= en30 ? "warn" : "ok") : s.estado === "pendiente_pago" ? "warn" : "neutral"}>{ESTADO[s.estado] ?? s.estado}</Badge>
            </div>
          );
        })}
      </Card>
    </>
  );
}
