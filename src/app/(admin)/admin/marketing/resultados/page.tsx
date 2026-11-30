"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { Barras, GraficaLinea, Indicador, Tabla } from "@/components/graficas";
import { Boton, Card, Cargando, PageHeader, SeccionTitulo } from "@/components/kit";
import { campanas as leerCampanas, ESTADOS, registrarGasto, REDES, RESPUESTAS, tablero, type Campana, type Red, type Tablero } from "@/lib/marketing";
import { cn } from "@/lib/utils";

const PERIODOS = [7, 30, 90] as const;
const CAMPO = "mt-1 h-10 w-full rounded-xl border border-input bg-card px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";
const pesos = (n: number) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 });
const entre = (a: number, b: number) => (b > 0 ? a / b : null);
const dinero = (n: number | null) => (n === null ? "—" : pesos(n));
const veces = (n: number | null) => (n === null ? "—" : `${n.toLocaleString("es-MX", { maximumFractionDigits: 1 })}×`);
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "—");
const nombreRed = (r: Red) => (r === "meta" ? "Meta" : r === "google" ? "Google" : "TikTok");

/** Resultados de la pauta: inversión contra solicitudes, cuentas y suscripciones pagadas que registra EleviaMD. */
export default function ResultadosPage() {
  const [dias, setDias] = useState<(typeof PERIODOS)[number]>(30);
  const [datos, setDatos] = useState<{ dias: number; t: Tablero | null } | null>(null);
  const [lista, setLista] = useState<Campana[]>([]);
  const [capturando, setCapturando] = useState(false);

  const cargar = useCallback(() => void tablero(dias).then((t) => setDatos({ dias, t })), [dias]);
  useEffect(() => {
    let vigente = true;
    void Promise.all([tablero(dias), leerCampanas()]).then(([t, c]) => {
      if (!vigente) return;
      setDatos({ dias, t });
      setLista(c);
    });
    return () => {
      vigente = false;
    };
  }, [dias]);

  if (!datos || datos.dias !== dias) return <Cargando />;
  const t = datos.t;
  if (!t) return <Card className="text-sm text-muted-foreground">No se pudieron cargar los resultados. Intenta de nuevo en unos minutos.</Card>;

  const visitantesPauta = t.por_campana.reduce((s, c) => s + c.visitantes, 0);
  const cacPauta = entre(t.gasto, t.suscripciones_pauta);

  return (
    <>
      <PageHeader eyebrow="Marketing" title="Resultados" description="Cuánto invertimos en pauta y cuántas solicitudes, cuentas y suscripciones pagadas trajo, con los pagos registrados en EleviaMD (no con lo que reporta cada red).">
        <div className="flex rounded-xl bg-muted p-1 text-sm">
          {PERIODOS.map((p) => (
            <button key={p} type="button" onClick={() => setDias(p)} className={cn("rounded-lg px-3 py-1.5 font-medium", dias === p ? "bg-card shadow-card" : "text-muted-foreground")}>
              {p} días
            </button>
          ))}
        </div>
      </PageHeader>

      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Indicador etiqueta="Inversión en pauta" valor={pesos(t.gasto)} nota={t.clics ? `${t.clics.toLocaleString("es-MX")} clics` : "Registra el gasto abajo"} />
        <Indicador etiqueta="Suscripciones nuevas desde pauta" valor={String(t.suscripciones_pauta)} nota={`${pct(t.suscripciones_pauta, t.suscripciones)} de ${t.suscripciones} nuevas en total`} />
        <Indicador etiqueta="Costo por paciente que paga (CAC)" valor={dinero(cacPauta)} nota={`Combinado, contando todas las nuevas: ${dinero(entre(t.gasto, t.suscripciones))}`} />
        <Indicador etiqueta="Retorno de la inversión (MER)" valor={veces(entre(t.ingresos, t.gasto))} nota={`Ingresos cobrados ${pesos(t.ingresos)} ÷ inversión`} />
      </div>
      <div className="mb-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Indicador etiqueta="Costo por solicitud" valor={dinero(entre(t.gasto, t.solicitudes_pauta))} nota={`${t.solicitudes_pauta} de ${t.solicitudes} solicitudes llegaron por campaña`} />
        <Indicador etiqueta="Ingresos de suscriptores de pauta" valor={pesos(t.ingresos_pauta)} nota={`Retorno directo ${veces(entre(t.ingresos_pauta, t.gasto))}`} />
        <Indicador etiqueta="Cuentas nuevas desde pauta" valor={String(t.cuentas_pauta)} nota={`${t.cuentas} cuentas nuevas en total`} />
        <Indicador etiqueta="Visitantes de campañas" valor={visitantesPauta.toLocaleString("es-MX")} nota={`De visitante a suscriptor: ${pct(t.suscripciones_pauta, visitantesPauta)}`} />
      </div>

      <div className="mb-10 flex flex-wrap items-center justify-between gap-3">
        <SeccionTitulo className="mb-0">Gasto por campaña</SeccionTitulo>
        <Boton variant="secondary" onClick={() => setCapturando(!capturando)}>
          <Plus className="size-4" aria-hidden /> Registrar gasto
        </Boton>
      </div>
      {capturando && (
        <Card className="-mt-6 mb-10">
          <CapturaGasto
            campanas={lista}
            alTerminar={() => {
              setCapturando(false);
              cargar();
            }}
          />
        </Card>
      )}

      <Card className="mb-10 overflow-x-auto p-0">
        <table className="w-full min-w-[760px] text-sm">
          <thead>
            <tr className="border-b text-left text-xs tracking-wide text-muted-foreground uppercase">
              {["Campaña", "Inversión", "Visitantes", "Solicitudes", "Cuentas", "Suscripciones", "Ingresos", "CAC", "Retorno"].map((c, i) => (
                <th key={c} className={cn("px-4 py-3 font-semibold", i > 0 && "text-right")}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {t.por_campana.map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-3">
                  <p className="font-medium">{c.nombre}</p>
                  <p className="text-xs text-muted-foreground">{ESTADOS[c.estado].etiqueta}</p>
                </td>
                <td className="px-4 py-3 text-right tabular-nums">{pesos(c.gasto)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{c.visitantes.toLocaleString("es-MX")}</td>
                <td className="px-4 py-3 text-right tabular-nums">{c.solicitudes}</td>
                <td className="px-4 py-3 text-right tabular-nums">{c.cuentas}</td>
                <td className="px-4 py-3 text-right tabular-nums">{c.suscripciones}</td>
                <td className="px-4 py-3 text-right tabular-nums">{pesos(c.ingresos)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{dinero(entre(c.gasto, c.suscripciones))}</td>
                <td className="px-4 py-3 text-right tabular-nums">{veces(entre(c.ingresos, c.gasto))}</td>
              </tr>
            ))}
            {t.por_campana.length === 0 && (
              <tr>
                <td colSpan={9} className="px-4 py-6 text-center text-muted-foreground">
                  Aún no hay campañas con actividad en este periodo.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>

      <div className="mb-10 grid gap-6 lg:grid-cols-2">
        <GraficaLinea titulo="Inversión diaria" subtitulo="Pesos invertidos por día en todas las redes" unidad="MXN" datos={t.serie.map((d) => ({ fecha: d.fecha, valor: d.gasto }))} />
        <GraficaLinea titulo="Solicitudes de evaluación" subtitulo="Solicitudes de pacientes por día, de todos los orígenes" unidad="solicitudes" datos={t.serie.map((d) => ({ fecha: d.fecha, valor: d.solicitudes }))} />
      </div>

      <div className="mb-10 grid gap-6 lg:grid-cols-2">
        <Card>
          <h3 className="font-semibold">Por red</h3>
          <p className="mb-4 text-sm text-muted-foreground">Suscripciones atribuidas a la última campaña con la que la persona tuvo contacto.</p>
          <Tabla
            columnas={["Red", "Inversión", "Solicitudes", "Suscripciones", "CAC"]}
            filas={t.por_red.map((r) => [nombreRed(r.red), pesos(r.gasto), r.solicitudes, r.suscripciones, dinero(entre(r.gasto, r.suscripciones))])}
          />
        </Card>
        <Card>
          <h3 className="font-semibold">Por plan</h3>
          <p className="mb-4 text-sm text-muted-foreground">Suscripciones nuevas (primer pago) en el periodo y cuántas llegaron por pauta.</p>
          <Tabla
            columnas={["Plan", "Nuevas", "Desde pauta", "Ingresos"]}
            filas={t.por_plan.map((p) => [p.nombre, p.nuevas, `${p.pauta} (${pct(p.pauta, p.nuevas)})`, pesos(p.ingresos)])}
          />
        </Card>
      </div>

      <Barras
        titulo="¿Cómo nos conociste?"
        subtitulo="Lo que responden en la solicitud de evaluación; capta recomendaciones y WhatsApp que los enlaces no ven"
        columna="Solicitudes"
        datos={t.como_nos_conociste.map((r) => ({ etiqueta: RESPUESTAS[r.respuesta] ?? r.respuesta, valor: r.n }))}
      />
    </>
  );
}

function CapturaGasto({ campanas, alTerminar }: { campanas: Campana[]; alTerminar: () => void }) {
  const elegibles = campanas.filter((c) => c.estado !== "borrador" && c.estado !== "revision");
  const [hoy] = useState(() => new Date(Date.now() - 6 * 3600_000).toISOString().slice(0, 10));
  const [f, setF] = useState({ campana: elegibles[0]?.id ?? "", red: (elegibles[0]?.redes[0] ?? "meta") as Red, fecha: hoy, gasto: "", impresiones: "", clics: "" });
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const campana = elegibles.find((c) => c.id === f.campana);

  if (!elegibles.length) return <p className="text-sm text-muted-foreground">Primero aprueba o activa una campaña en «Campañas».</p>;

  const guardar = async () => {
    if (!campana) return setError("Elige una campaña.");
    if (!(Number(f.gasto) >= 0) || f.gasto === "") return setError("Escribe el gasto del día.");
    setGuardando(true);
    setError(null);
    try {
      await registrarGasto({ fecha: f.fecha, campana_id: campana.id, red: f.red, gasto: Number(f.gasto), impresiones: Math.round(Number(f.impresiones) || 0), clics: Math.round(Number(f.clics) || 0) });
      alTerminar();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar el gasto.");
      setGuardando(false);
    }
  };

  return (
    <div>
      <p className="mb-4 text-sm text-muted-foreground">Copia los datos del administrador de anuncios de cada red. Si ya existe un registro para ese día, campaña y red, se reemplaza. Cuando conectemos Meta, Google y TikTok esto se llenará solo cada noche.</p>
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="text-sm font-medium sm:col-span-2">
          Campaña
          <select className={CAMPO} value={f.campana} onChange={(e) => setF({ ...f, campana: e.target.value, red: elegibles.find((c) => c.id === e.target.value)?.redes[0] ?? "meta" })}>
            {elegibles.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium">
          Red
          <select className={CAMPO} value={f.red} onChange={(e) => setF({ ...f, red: e.target.value as Red })}>
            {(campana?.redes ?? []).map((r) => (
              <option key={r} value={r}>
                {REDES[r]}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium">
          Fecha
          <input className={CAMPO} type="date" max={hoy} value={f.fecha} onChange={(e) => setF({ ...f, fecha: e.target.value })} />
        </label>
        <label className="text-sm font-medium">
          Gasto (MXN)
          <input className={CAMPO} type="number" min={0} step="0.01" inputMode="decimal" value={f.gasto} onChange={(e) => setF({ ...f, gasto: e.target.value })} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm font-medium">
            Impresiones
            <input className={CAMPO} type="number" min={0} inputMode="numeric" value={f.impresiones} onChange={(e) => setF({ ...f, impresiones: e.target.value })} />
          </label>
          <label className="text-sm font-medium">
            Clics
            <input className={CAMPO} type="number" min={0} inputMode="numeric" value={f.clics} onChange={(e) => setF({ ...f, clics: e.target.value })} />
          </label>
        </div>
      </div>
      {error && <p className="mt-3 text-sm text-risk">{error}</p>}
      <Boton className="mt-4" onClick={() => void guardar()} disabled={guardando}>
        {guardando ? "Guardando…" : "Guardar gasto"}
      </Boton>
    </div>
  );
}
