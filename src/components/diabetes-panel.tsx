"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarCheck, Droplet } from "lucide-react";
import { GraficaAgp, GraficaLecturas, TiempoEnRango } from "@/components/glucosa";
import { Badge, Boton, Card, SeccionTitulo } from "@/components/kit";
import { estadoChequeos, metricas, perfilAgp, perfilDiabetes, PLANES_DIABETES, registrosDiabetes, type EstadoChequeo, type PerfilDiabetes, type Registro, type RegistroChequeo } from "@/lib/diabetes";
import { cliente } from "@/lib/nube";
import { miPlan } from "@/lib/tienda";
import { cn } from "@/lib/utils";

const fecha = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" });

function Tile({ etiqueta, valor, unidad, nota, estado }: { etiqueta: string; valor: string; unidad?: string; nota: string; estado?: "ok" | "warn" | "risk" | null }) {
  return (
    <Card className="p-5">
      <p className="text-sm text-muted-foreground">{etiqueta}</p>
      <p className="mt-2 text-3xl font-semibold tracking-tight tabular-nums">
        {valor}
        {unidad && <span className="ml-1 text-base font-normal text-muted-foreground">{unidad}</span>}
      </p>
      <p className={cn("mt-1 text-xs", estado === "ok" ? "text-ok" : estado === "warn" ? "text-warn" : estado === "risk" ? "text-risk" : "text-muted-foreground")}>{nota}</p>
    </Card>
  );
}

/** Indicadores y gráficas de los últimos 14 días (los mismos que ve el médico). */
export function PanelGlucemico({ registros, perfil, ahora }: { registros: Registro[]; perfil: PerfilDiabetes; ahora: number }) {
  const m = metricas(registros, perfil, 14, ahora);
  const agp = perfilAgp(registros, 14, ahora);
  const bajo = Math.round((m.bandas.muy_bajo + m.bandas.bajo) * 10) / 10;
  if (m.lecturas === 0)
    return (
      <Card className="text-sm text-muted-foreground">
        Aún no hay lecturas en los últimos 14 días. Registra tu glucosa arriba o importa los datos de tu sensor para ver tus indicadores.
      </Card>
    );
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Tile etiqueta={m.sensor ? "Tiempo en rango" : "Lecturas en rango"} valor={`${m.bandas.rango}`} unidad="%" nota="Meta: más de 70%" estado={m.bandas.rango >= 70 ? "ok" : m.bandas.rango >= 50 ? "warn" : "risk"} />
        <Tile etiqueta="Debajo de rango" valor={`${bajo}`} unidad="%" nota={`${m.hipos} ${m.hipos === 1 ? "episodio" : "episodios"} bajo 70 · meta <4%`} estado={bajo < 4 ? "ok" : "risk"} />
        <Tile etiqueta="Glucosa promedio" valor={m.promedio !== null ? `${m.promedio}` : "—"} unidad="mg/dL" nota={`${m.lecturas} lecturas en 14 días`} />
        <Tile etiqueta="HbA1c estimada (GMI)" valor={m.gmi !== null ? `${m.gmi}` : "—"} unidad="%" nota={`Tu meta: menos de ${perfil.meta_hba1c}%`} estado={m.gmi === null ? null : m.gmi <= perfil.meta_hba1c ? "ok" : "warn"} />
        <Tile etiqueta="Variabilidad (CV)" valor={m.cv !== null ? `${m.cv}` : "—"} unidad="%" nota="Estable si es 36% o menos" estado={m.cv === null ? null : m.cv <= 36 ? "ok" : "warn"} />
      </div>
      {!m.sensor && (m.ayuno !== null || m.despues !== null) && (
        <div className="grid gap-4 sm:grid-cols-3">
          <Tile etiqueta="Promedio en ayunas" valor={m.ayuno !== null ? `${m.ayuno}` : "—"} unidad="mg/dL" nota={`Meta: 80–${perfil.meta_ayuno_max}`} estado={m.ayuno === null ? null : m.ayuno <= perfil.meta_ayuno_max ? "ok" : "warn"} />
          <Tile etiqueta="Ayunos en meta" valor={m.enMetaAyuno !== null ? `${m.enMetaAyuno}` : "—"} unidad="%" nota="De tus mediciones en ayunas" />
          <Tile etiqueta="2 h después de comer" valor={m.despues !== null ? `${m.despues}` : "—"} unidad="mg/dL" nota={`Meta: menos de ${perfil.meta_post_max}`} estado={m.despues === null ? null : m.despues <= perfil.meta_post_max ? "ok" : "warn"} />
        </div>
      )}
      {m.sensor && m.suficiencia !== null && m.suficiencia < 70 && (
        <p className="text-xs text-warn">El sensor registró {m.suficiencia}% del tiempo en estos 14 días; con menos de 70% los indicadores son menos confiables.</p>
      )}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
        <TiempoEnRango bandas={m.bandas} min={perfil.meta_min} max={perfil.meta_max} sensor={m.sensor} />
        {agp.length >= 6 ? <GraficaAgp puntos={agp} min={perfil.meta_min} max={perfil.meta_max} /> : <GraficaLecturas registros={registros} min={perfil.meta_min} max={perfil.meta_max} ahora={ahora} />}
      </div>
      {agp.length >= 6 && <GraficaLecturas registros={registros} min={perfil.meta_min} max={perfil.meta_max} ahora={ahora} />}
    </div>
  );
}

const ESTADO: Record<EstadoChequeo["estado"], { texto: string; tono: "ok" | "warn" | "risk" | "neutral" }> = {
  al_dia: { texto: "Al día", tono: "ok" },
  por_vencer: { texto: "Toca pronto", tono: "warn" },
  vencido: { texto: "Vencido", tono: "risk" },
  pendiente: { texto: "Sin registro", tono: "neutral" },
};

/** Chequeos periódicos con su estado; quien tenga permiso puede registrar uno nuevo (fecha y resultado). */
export function ListaChequeos({ perfil, registros, alRegistrar, titulo = "Chequeos de tu plan de cuidado" }: { perfil: Pick<PerfilDiabetes, "tipo">; registros: RegistroChequeo[]; titulo?: string; alRegistrar?: (clave: string, fecha: string, resultado: string) => Promise<void> }) {
  const [abierto, setAbierto] = useState<string | null>(null);
  const [form, setForm] = useState({ fecha: "", resultado: "" });
  const lista = estadoChequeos(perfil.tipo, registros);
  const pendientes = lista.filter((c) => c.estado === "vencido" || c.estado === "pendiente" || c.estado === "por_vencer").length;
  return (
    <section>
      <SeccionTitulo cuenta={pendientes}>{titulo}</SeccionTitulo>
      <Card className="divide-y p-0">
        {lista.map(({ chequeo, ultimo, proximo, estado }) => (
          <div key={chequeo.clave} className="px-5 py-3">
            <div className="flex flex-wrap items-center gap-3">
              <CalendarCheck className="size-4 shrink-0 text-primary" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="font-medium">{chequeo.nombre}</p>
                <p className="text-xs text-muted-foreground">
                  {ultimo ? `Último: ${fecha(ultimo.fecha)}${ultimo.resultado ? ` · ${ultimo.resultado}` : ""}` : chequeo.porque}
                  {proximo ? ` · Próximo: ${fecha(proximo)}` : ""}
                </p>
              </div>
              <Badge tone={ESTADO[estado].tono}>{ESTADO[estado].texto}</Badge>
              {alRegistrar && (
                <button type="button" className="text-xs font-semibold text-primary" onClick={() => { setAbierto(abierto === chequeo.clave ? null : chequeo.clave); setForm({ fecha: new Date().toISOString().slice(0, 10), resultado: "" }); }}>
                  Registrar
                </button>
              )}
            </div>
            {alRegistrar && abierto === chequeo.clave && (
              <form
                className="mt-3 flex flex-wrap items-end gap-3"
                onSubmit={async (e) => {
                  e.preventDefault();
                  await alRegistrar(chequeo.clave, form.fecha, form.resultado.trim());
                  setAbierto(null);
                }}
              >
                <label className="text-xs">
                  Fecha
                  <input type="date" required max={new Date().toISOString().slice(0, 10)} value={form.fecha} onChange={(e) => setForm({ ...form, fecha: e.target.value })} className="mt-1 block h-9 rounded-lg border border-input bg-card px-2" />
                </label>
                <label className="min-w-48 flex-1 text-xs">
                  Resultado (opcional)
                  <input maxLength={200} placeholder={chequeo.clave === "hba1c" ? "Ej. 6.8%" : chequeo.clave === "presion" ? "Ej. 124/78" : "Ej. normal"} value={form.resultado} onChange={(e) => setForm({ ...form, resultado: e.target.value })} className="mt-1 block h-9 w-full rounded-lg border border-input bg-card px-2" />
                </label>
                <Boton type="submit" className="h-9">
                  Guardar
                </Boton>
              </form>
            )}
          </div>
        ))}
      </Card>
    </section>
  );
}

/** Acceso rápido en Inicio para socios con programa de diabetes: última glucosa y tiempo en rango. */
export function TarjetaGlucosaInicio() {
  const [info, setInfo] = useState<{ configurado: boolean; ultima: Registro | null; rango: number | null; hipos: number } | null>(null);
  useEffect(() => {
    let vigente = true;
    void (async () => {
      const [plan, { data }] = await Promise.all([miPlan(), cliente().auth.getUser()]);
      const uid = data.user?.id;
      if (!uid || !plan || !PLANES_DIABETES.includes(plan.plan)) return;
      const perfil = await perfilDiabetes(uid);
      if (!perfil) return vigente && setInfo({ configurado: false, ultima: null, rango: null, hipos: 0 });
      const registros = await registrosDiabetes(uid, 14);
      const m = metricas(registros, perfil);
      if (vigente) setInfo({ configurado: true, ultima: registros.find((r) => r.tipo === "glucosa") ?? null, rango: m.lecturas ? m.bandas.rango : null, hipos: m.hipos });
    })();
    return () => {
      vigente = false;
    };
  }, []);
  if (!info) return null;
  return (
    <Link href="/diabetes" className="group mt-8 block">
      <Card className="flex flex-wrap items-center gap-4 transition-all group-hover:-translate-y-0.5 group-hover:shadow-elevated">
        <span className="grid size-12 place-items-center rounded-xl bg-primary-soft text-primary">
          <Droplet className="size-6" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted-foreground">Control de diabetes</p>
          {info.configurado ? (
            <p className="font-semibold">
              {info.ultima ? `Última glucosa ${info.ultima.valor} mg/dL · ${new Date(info.ultima.fecha).toLocaleString("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}` : "Registra tu primera glucosa"}
            </p>
          ) : (
            <p className="font-semibold">Activa tu programa: metas, alertas y seguimiento de tu médico</p>
          )}
          {info.rango !== null && (
            <p className="text-sm text-muted-foreground">
              {info.rango}% en rango (14 días){info.hipos ? ` · ${info.hipos} ${info.hipos === 1 ? "baja" : "bajas"}` : ""}
            </p>
          )}
        </div>
        <span className="text-sm font-semibold text-primary">{info.configurado ? "Registrar" : "Empezar"} →</span>
      </Card>
    </Link>
  );
}
