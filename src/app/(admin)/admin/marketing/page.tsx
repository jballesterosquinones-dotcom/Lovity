"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Copy, Plus, Sparkles, Users } from "lucide-react";
import { CuestionarioAudiencia } from "@/components/cuestionario-audiencia";
import { Badge, Boton, Card, Cargando, Cifra, PageHeader, SeccionTitulo } from "@/components/kit";
import { CrearConIA, VistaPlan } from "@/components/plan-campana";
import {
  audienciaVacia,
  campanas as leerCampanas,
  cambiarEstado,
  CIUDADES,
  claveNueva,
  crearCampana,
  enlaceDe,
  ESTADOS,
  guardarAudiencia,
  LINEAS,
  OBJETIVOS,
  REDES,
  resultados as leerResultados,
  resumenAudiencia,
  type Audiencia,
  type Campana,
  type EstadoCampana,
  type Linea,
  type Objetivo,
  type Red,
  type Resultado,
} from "@/lib/marketing";
import { cn } from "@/lib/utils";

const CAMPO = "mt-1 h-10 w-full rounded-xl border border-input bg-card px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";
const pesos = (n: number) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 });
const fecha = (f: string | null) => (f ? new Date(`${f}T12:00:00`).toLocaleDateString("es-MX", { day: "numeric", month: "short" }) : null);

/** Campañas de pauta digital: registro, aprobación y enlaces de seguimiento por red (Marketing y Dirección). */
export default function MarketingPage() {
  const [lista, setLista] = useState<Campana[] | null>(null);
  const [res, setRes] = useState<Record<string, Resultado>>({});
  const [abierto, setAbierto] = useState<"" | "manual" | "ia">("");
  const [filtro, setFiltro] = useState<EstadoCampana | "todas">("todas");

  const cargar = useCallback(() => void Promise.all([leerCampanas(), leerResultados()]).then(([c, r]) => (setLista(c), setRes(r))), []);
  useEffect(() => {
    let vigente = true;
    void Promise.all([leerCampanas(), leerResultados()]).then(([c, r]) => {
      if (!vigente) return;
      setLista(c);
      setRes(r);
    });
    return () => {
      vigente = false;
    };
  }, []);

  if (!lista) return <Cargando />;
  const activas = lista.filter((c) => c.estado === "activa");
  const visibles = filtro === "todas" ? lista : lista.filter((c) => c.estado === filtro);
  const suma = (k: "visitantes" | "cuentas") => lista.reduce((s, c) => s + (res[c.id]?.[k] ?? 0), 0);

  return (
    <>
      <PageHeader eyebrow="Marketing" title="Campañas" description="Todas las campañas de pauta en Meta, Google y TikTok: quién las propone, quién las aprueba y cuántas visitas y cuentas traen a EleviaMD.">
        <div className="flex flex-wrap gap-2">
          <Boton onClick={() => setAbierto(abierto === "ia" ? "" : "ia")}>
            <Sparkles className="size-4" aria-hidden /> Crear con IA
          </Boton>
          <Boton variant="secondary" onClick={() => setAbierto(abierto === "manual" ? "" : "manual")}>
            <Plus className="size-4" aria-hidden /> Nueva campaña
          </Boton>
        </div>
      </PageHeader>

      {abierto && (
        <Card className="mb-8">
          {abierto === "ia" ? (
            <CrearConIA
              alTerminar={() => {
                setAbierto("");
                cargar();
              }}
            />
          ) : (
            <Formulario
              existentes={lista.map((c) => c.clave)}
              alTerminar={() => {
                setAbierto("");
                cargar();
              }}
            />
          )}
        </Card>
      )}

      <div className="mb-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <p className="text-sm text-muted-foreground">Campañas activas</p>
          <Cifra valor={String(activas.length)} className="mt-2 text-4xl" />
        </Card>
        <Card className="p-5">
          <p className="text-sm text-muted-foreground">Presupuesto diario activo</p>
          <Cifra valor={pesos(activas.reduce((s, c) => s + c.presupuesto_diario, 0))} className="mt-2 text-4xl" />
        </Card>
        <Card className="p-5">
          <p className="text-sm text-muted-foreground">Visitantes traídos</p>
          <Cifra valor={suma("visitantes").toLocaleString("es-MX")} className="mt-2 text-4xl" />
        </Card>
        <Card className="p-5">
          <p className="text-sm text-muted-foreground">Cuentas creadas</p>
          <Cifra valor={suma("cuentas").toLocaleString("es-MX")} className="mt-2 text-4xl" />
        </Card>
      </div>

      <div className="mb-4 flex flex-wrap gap-1 rounded-xl bg-muted p-1 text-sm sm:w-fit">
        {(["todas", ...Object.keys(ESTADOS)] as (EstadoCampana | "todas")[]).map((e) => (
          <button key={e} type="button" onClick={() => setFiltro(e)} className={cn("rounded-lg px-3 py-1.5 font-medium", filtro === e ? "bg-card shadow-card" : "text-muted-foreground")}>
            {e === "todas" ? "Todas" : ESTADOS[e].etiqueta}
          </button>
        ))}
      </div>

      <SeccionTitulo cuenta={visibles.length}>Campañas</SeccionTitulo>
      {visibles.length === 0 ? (
        <Card className="text-sm text-muted-foreground">{lista.length ? "No hay campañas en este estado." : "Aún no hay campañas. Crea la primera con «Nueva campaña»."}</Card>
      ) : (
        <div className="space-y-3">
          {visibles.map((c) => (
            <Fila key={c.id} c={c} r={res[c.id]} alCambiar={cargar} />
          ))}
        </div>
      )}
    </>
  );
}

function Fila({ c, r, alCambiar }: { c: Campana; r?: Resultado; alCambiar: () => void }) {
  const [copiado, setCopiado] = useState<Red | null>(null);
  const [publico, setPublico] = useState<Audiencia | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const guardar = async () => {
    if (!publico) return;
    setGuardando(true);
    setError(null);
    try {
      await guardarAudiencia(c.id, publico, resumenAudiencia(publico));
      setPublico(null);
      alCambiar();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar el público.");
    }
    setGuardando(false);
  };
  const periodo = c.inicio && c.fin ? `${fecha(c.inicio)} – ${fecha(c.fin)}` : c.inicio ? `Desde ${fecha(c.inicio)}` : c.fin ? `Hasta ${fecha(c.fin)}` : null;
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start gap-x-6 gap-y-3">
        <div className="min-w-60 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold">{c.nombre}</p>
            <Badge tone={ESTADOS[c.estado].tono}>{ESTADOS[c.estado].etiqueta}</Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {LINEAS[c.linea]} · {OBJETIVOS[c.objetivo]}
            {c.geografia.length > 0 && ` · ${c.geografia.join(", ")}`}
          </p>
          {(c.audiencia || c.segmento) && <p className="mt-1 text-sm">{c.audiencia ? resumenAudiencia(c.audiencia) : c.segmento}</p>}
        </div>
        <div className="text-right text-sm">
          <p className="font-semibold tabular-nums">{pesos(c.presupuesto_diario)} / día</p>
          {periodo && <p className="text-muted-foreground">{periodo}</p>}
        </div>
        <select aria-label={`Estado de ${c.nombre}`} value={c.estado} onChange={(e) => void cambiarEstado(c.id, e.target.value as EstadoCampana).then(alCambiar)} className="h-9 rounded-lg border border-input bg-card px-2 text-sm">
          {Object.entries(ESTADOS).map(([id, e]) => (
            <option key={id} value={id}>
              {e.etiqueta}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 border-t pt-4 text-sm">
        <span>
          <span className="font-semibold tabular-nums">{(r?.visitantes ?? 0).toLocaleString("es-MX")}</span> <span className="text-muted-foreground">visitantes</span>
        </span>
        <span>
          <span className="font-semibold tabular-nums">{(r?.cuentas ?? 0).toLocaleString("es-MX")}</span> <span className="text-muted-foreground">cuentas</span>
        </span>
        {c.aprobada_en && <span className="text-muted-foreground">Aprobada el {new Date(c.aprobada_en).toLocaleDateString("es-MX", { dateStyle: "medium" })}</span>}
        <span className="ml-auto flex flex-wrap gap-2">
          <button type="button" onClick={() => setPublico(publico ? null : (c.audiencia ?? { ...audienciaVacia(), formatos: ["imagen"] }))} className="inline-flex h-8 items-center gap-1.5 rounded-lg border bg-card px-3 text-xs font-semibold hover:bg-muted">
            <Users className="size-3.5" aria-hidden /> {c.audiencia ? "Público" : "Definir público"}
          </button>
          {c.redes.map((red) => (
            <button
              key={red}
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(enlaceDe(window.location.origin, c.clave, red));
                setCopiado(red);
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border bg-card px-3 text-xs font-semibold hover:bg-muted"
            >
              {copiado === red ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />} Enlace {red === "meta" ? "Meta" : red === "google" ? "Google" : "TikTok"}
            </button>
          ))}
        </span>
      </div>
      {publico && (
        <div className="mt-4 rounded-2xl border p-4 sm:p-5">
          <p className="mb-4 text-sm text-muted-foreground">El estudio creativo usa este público para escribir los textos y proponer las imágenes de esta campaña.</p>
          <CuestionarioAudiencia valor={publico} alCambiar={setPublico} />
          {error && <p className="mt-3 text-sm text-risk">{error}</p>}
          <div className="mt-5 flex gap-2">
            <Boton onClick={() => void guardar()} disabled={guardando}>
              {guardando ? "Guardando…" : "Guardar público"}
            </Boton>
            <Boton variant="ghost" onClick={() => setPublico(null)}>
              Cancelar
            </Boton>
          </div>
        </div>
      )}
      {c.plan ? (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer text-muted-foreground">Plan completo (propuesto con IA)</summary>
          <div className="mt-4">
            <VistaPlan plan={c.plan} />
          </div>
        </details>
      ) : (
        c.brief && (
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer text-muted-foreground">Brief</summary>
            <p className="mt-2 whitespace-pre-wrap">{c.brief}</p>
          </details>
        )
      )}
    </Card>
  );
}

function Formulario({ existentes, alTerminar }: { existentes: string[]; alTerminar: () => void }) {
  const [f, setF] = useState({ nombre: "", objetivo: "prospectos" as Objetivo, linea: "peso" as Linea, redes: ["meta"] as Red[], segmento: "", geografia: [] as string[], presupuesto: "", inicio: "", fin: "", brief: "" });
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [clave, setClave] = useState(() => claveNueva());
  const [audiencia, setAudiencia] = useState<Audiencia | null>(null);
  const alternar = <T,>(lista: T[], x: T) => (lista.includes(x) ? lista.filter((y) => y !== x) : [...lista, x]);

  const guardar = async () => {
    if (f.nombre.trim().length < 3) return setError("Ponle un nombre a la campaña.");
    if (existentes.includes(clave)) {
      setClave(claveNueva());
      return setError("Se generó otra clave de seguimiento; vuelve a guardar.");
    }
    if (!f.redes.length) return setError("Elige al menos una red.");
    if (f.inicio && f.fin && f.fin < f.inicio) return setError("La fecha de fin es anterior al inicio.");
    setGuardando(true);
    setError(null);
    try {
      await crearCampana({ nombre: f.nombre.trim(), clave, objetivo: f.objetivo, linea: f.linea, redes: f.redes, segmento: f.segmento.trim() || (audiencia ? resumenAudiencia(audiencia) : ""), geografia: f.geografia, presupuesto_diario: Number(f.presupuesto) || 0, inicio: f.inicio || null, fin: f.fin || null, brief: f.brief.trim(), audiencia });
      alTerminar();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar la campaña.");
      setGuardando(false);
    }
  };

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="text-sm font-medium sm:col-span-2">
        Nombre
        <input className={CAMPO} value={f.nombre} maxLength={120} onChange={(e) => setF({ ...f, nombre: e.target.value })} placeholder="Ej. Control de peso Guadalajara noviembre" />
        <span className="mt-1 block text-xs font-normal text-muted-foreground">Clave de seguimiento: {clave} (neutra, sin datos de salud, para los enlaces de los anuncios)</span>
      </label>
      <label className="text-sm font-medium">
        Línea
        <select className={CAMPO} value={f.linea} onChange={(e) => setF({ ...f, linea: e.target.value as Linea })}>
          {Object.entries(LINEAS).map(([id, n]) => (
            <option key={id} value={id}>
              {n}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm font-medium">
        Objetivo
        <select className={CAMPO} value={f.objetivo} onChange={(e) => setF({ ...f, objetivo: e.target.value as Objetivo })}>
          {Object.entries(OBJETIVOS).map(([id, n]) => (
            <option key={id} value={id}>
              {n}
            </option>
          ))}
        </select>
      </label>
      <fieldset className="text-sm font-medium sm:col-span-2">
        <legend>Redes</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {(Object.keys(REDES) as Red[]).map((r) => (
            <Chip key={r} activo={f.redes.includes(r)} onClick={() => setF({ ...f, redes: alternar(f.redes, r) })}>
              {REDES[r]}
            </Chip>
          ))}
        </div>
      </fieldset>
      <fieldset className="text-sm font-medium sm:col-span-2">
        <legend>Geografía</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {CIUDADES.map((c) => (
            <Chip key={c} activo={f.geografia.includes(c)} onClick={() => setF({ ...f, geografia: alternar(f.geografia, c) })}>
              {c}
            </Chip>
          ))}
        </div>
      </fieldset>
      <label className="text-sm font-medium sm:col-span-2">
        Segmento
        <input className={CAMPO} value={f.segmento} maxLength={400} onChange={(e) => setF({ ...f, segmento: e.target.value })} placeholder={audiencia ? resumenAudiencia(audiencia) : "Ej. Mujeres y hombres de 35 a 55 años, nivel socioeconómico alto"} />
      </label>
      <div className="rounded-2xl border p-4 sm:col-span-2 sm:p-5">
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" checked={!!audiencia} onChange={(e) => setAudiencia(e.target.checked ? audienciaVacia() : null)} className="size-4 accent-[var(--primary)]" />
          Responder el cuestionario del público (recomendado: la IA lo usa para los textos y las imágenes)
        </label>
        {audiencia && (
          <div className="mt-5 border-t pt-5">
            <CuestionarioAudiencia valor={audiencia} alCambiar={setAudiencia} />
          </div>
        )}
      </div>
      <label className="text-sm font-medium">
        Presupuesto diario (MXN)
        <input className={CAMPO} type="number" min={0} step={50} inputMode="numeric" value={f.presupuesto} onChange={(e) => setF({ ...f, presupuesto: e.target.value })} />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="text-sm font-medium">
          Inicio
          <input className={CAMPO} type="date" value={f.inicio} onChange={(e) => setF({ ...f, inicio: e.target.value })} />
        </label>
        <label className="text-sm font-medium">
          Fin
          <input className={CAMPO} type="date" value={f.fin} onChange={(e) => setF({ ...f, fin: e.target.value })} />
        </label>
      </div>
      <label className="text-sm font-medium sm:col-span-2">
        Brief
        <textarea className={cn(CAMPO, "h-28 py-2")} value={f.brief} maxLength={4000} onChange={(e) => setF({ ...f, brief: e.target.value })} placeholder="Qué queremos lograr, a quién le hablamos, qué mensaje y qué oferta." />
      </label>
      {error && <p className="text-sm text-risk sm:col-span-2">{error}</p>}
      <div className="sm:col-span-2">
        <Boton onClick={() => void guardar()} disabled={guardando}>
          {guardando ? "Guardando…" : "Guardar como borrador"}
        </Boton>
      </div>
    </div>
  );
}

function Chip({ activo, onClick, children }: { activo: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-pressed={activo} onClick={onClick} className={cn("rounded-full border px-3 py-1.5 text-sm font-normal", activo ? "border-primary bg-primary-soft text-primary" : "bg-card hover:bg-muted")}>
      {children}
    </button>
  );
}
