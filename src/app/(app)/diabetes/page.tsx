"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BookOpen, Droplet, FileUp, Lock, Printer, Target, Trash2, TriangleAlert, CircleAlert, Info } from "lucide-react";
import { ListaChequeos, PanelGlucemico } from "@/components/diabetes-panel";
import { Badge, Boton, BotonLink, Card, Cargando, PageHeader, SeccionTitulo } from "@/components/kit";
import { LECCIONES } from "@/data/educacion-diabetes";
import {
  agregarRegistro,
  avisos,
  borrarRegistro,
  chequeosDe,
  DISPOSITIVOS,
  esDiabetes,
  guardarPerfilDiabetes,
  importarLecturas,
  leerCsvSensor,
  METAS_INICIALES,
  metricas,
  MOMENTOS,
  PLANES_DIABETES,
  perfilDiabetes,
  registrarChequeo,
  registrosDiabetes,
  TIPOS,
  TIPOS_INSULINA,
  TRATAMIENTOS,
  usaInsulina,
  type Dispositivo,
  type PerfilDiabetes,
  type Registro,
  type RegistroChequeo,
  type TipoDiabetes,
  type TipoRegistro,
} from "@/lib/diabetes";
import { cliente } from "@/lib/nube";
import { useDatos } from "@/lib/store";
import { miPlan, type MiPlan } from "@/lib/tienda";
import { cn } from "@/lib/utils";

const campo = "mt-1 block h-11 w-full rounded-xl border border-input bg-card px-3";
const ahoraLocal = () => {
  const d = new Date(Date.now() - new Date().getTimezoneOffset() * 60_000);
  return d.toISOString().slice(0, 16);
};
const fechaHora = (iso: string) => new Date(iso).toLocaleString("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default function DiabetesPage() {
  const [plan, setPlan] = useState<MiPlan | undefined>(undefined);
  const [uid, setUid] = useState<string | null>(null);
  const [perfil, setPerfil] = useState<PerfilDiabetes | null | undefined>(undefined);
  const [registros, setRegistros] = useState<Registro[]>([]);
  const [chequeos, setChequeos] = useState<RegistroChequeo[]>([]);
  const [ahora, setAhora] = useState(() => Date.now());

  const recargar = useCallback(async (id: string) => {
    const [r, c] = await Promise.all([registrosDiabetes(id), chequeosDe(id)]);
    setRegistros(r);
    setChequeos(c);
    setAhora(Date.now());
  }, []);

  useEffect(() => {
    let vigente = true;
    void (async () => {
      const [p, { data }] = await Promise.all([miPlan(), cliente().auth.getUser()]);
      if (!vigente) return;
      setPlan(p);
      const id = data.user?.id ?? null;
      setUid(id);
      if (!id || !p || !PLANES_DIABETES.includes(p.plan)) return;
      const perf = await perfilDiabetes(id);
      if (!vigente) return;
      setPerfil(perf);
      if (perf) {
        const [r, c] = await Promise.all([registrosDiabetes(id), chequeosDe(id)]);
        if (!vigente) return;
        setRegistros(r);
        setChequeos(c);
      }
    })();
    return () => {
      vigente = false;
    };
  }, []);

  if (plan === undefined) return <Cargando />;
  if (!plan || !PLANES_DIABETES.includes(plan.plan)) return <Bloqueado plan={plan} />;
  if (perfil === undefined || !uid) return <Cargando />;
  if (perfil === null)
    return (
      <Alta
        uid={uid}
        alGuardar={async (p) => {
          await guardarPerfilDiabetes(p);
          setPerfil(await perfilDiabetes(uid));
          await recargar(uid);
        }}
      />
    );

  const m = metricas(registros, perfil, 14, ahora);
  const lista = avisos(perfil, registros, m, ahora);

  return (
    <>
      <PageHeader eyebrow="Control de diabetes" title="Tu glucosa" description={`${TIPOS[perfil.tipo]} · ${DISPOSITIVOS[perfil.dispositivo]}. Tu médico ve estos mismos datos para ajustar tu tratamiento a tiempo.`} />

      {lista.length > 0 && (
        <div className="mb-6 space-y-3">
          {lista.map((a) => {
            const Icono = a.nivel === "risk" ? TriangleAlert : a.nivel === "warn" ? CircleAlert : Info;
            return (
              <Card key={a.id} className={cn("flex gap-3", a.nivel === "risk" ? "border-risk/40 bg-risk-soft/50" : a.nivel === "warn" ? "border-warn/40 bg-warn-soft/50" : "")}>
                <Icono className={cn("mt-0.5 size-5 shrink-0", a.nivel === "risk" ? "text-risk" : a.nivel === "warn" ? "text-warn" : "text-primary")} aria-hidden />
                <div>
                  <p className="font-semibold">{a.titulo}</p>
                  <p className="text-sm text-muted-foreground">{a.detalle}</p>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <RegistroRapido perfil={perfil} alGuardar={() => recargar(uid)} />

      <section className="mt-10">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <SeccionTitulo className="mb-0">Tus indicadores (14 días)</SeccionTitulo>
          <Boton variant="ghost" onClick={() => window.print()} className="print:hidden">
            <Printer className="size-4" aria-hidden /> Imprimir reporte
          </Boton>
        </div>
        <PanelGlucemico registros={registros} perfil={perfil} ahora={ahora} />
      </section>

      {perfil.tipo === "prediabetes" && <Prevencion />}

      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        <Metas perfil={perfil} />
        <Importar alImportar={() => recargar(uid)} dispositivo={perfil.dispositivo} />
      </div>

      <div className="mt-10">
        <ListaChequeos
          perfil={perfil}
          registros={chequeos}
          alRegistrar={async (clave, fecha, resultado) => {
            await registrarChequeo(uid, clave, fecha, resultado);
            setChequeos(await chequeosDe(uid));
          }}
        />
      </div>

      <Recientes registros={registros} alBorrar={async (id) => { await borrarRegistro(id); await recargar(uid); }} />

      <Educacion perfil={perfil} />
    </>
  );
}

function Bloqueado({ plan }: { plan: MiPlan }) {
  return (
    <>
      <PageHeader eyebrow="Control de diabetes" title="Tu compañero para controlar la diabetes" description="Monitoreo de glucosa, tiempo en rango, alertas, plan de chequeos y médicos especializados que ven tus datos." />
      <Card className="mx-auto max-w-2xl text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-primary-soft text-primary">
          <Lock className="size-7" aria-hidden />
        </span>
        <h2 className="mt-4 font-heading text-2xl font-medium">Incluido en Control de peso y diabetes y en Salud integral</h2>
        <ul className="mx-auto mt-4 max-w-md space-y-1.5 text-left text-sm text-muted-foreground">
          <li>• Registro de glucosa, insulina, carbohidratos y cetonas, o importación de tu sensor FreeStyle Libre o Dexcom.</li>
          <li>• Tiempo en rango, HbA1c estimada y perfil de glucosa por hora, como los reportes de los endocrinólogos.</li>
          <li>• Alertas de glucosa baja o alta con qué hacer en cada caso.</li>
          <li>• Plan de chequeos (retina, pies, riñón, HbA1c) con recordatorios.</li>
          <li>• Tu médico especialista ve todo y ajusta tus metas y tratamiento.</li>
          <li>• Programa para revertir la prediabetes.</li>
        </ul>
        <BotonLink href="/membresia" className="mt-6">
          {plan ? "Cambiar de plan" : "Ver planes"}
        </BotonLink>
      </Card>
    </>
  );
}

function Alta({ uid, alGuardar }: { uid: string; alGuardar: (p: Partial<PerfilDiabetes> & { user_id: string }) => Promise<void> }) {
  const datos = useDatos();
  const condiciones = datos?.perfil?.condiciones ?? [];
  const [tipo, setTipo] = useState<TipoDiabetes>(condiciones.includes("diabetes") ? "tipo2" : "prediabetes");
  const [diagnostico, setDiagnostico] = useState("");
  const [tratamientos, setTratamientos] = useState<string[]>([]);
  const [dispositivo, setDispositivo] = useState<Dispositivo>("glucometro");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <PageHeader eyebrow="Control de diabetes" title="Configura tu programa" description="Con esto ajustamos tus metas, alertas y chequeos. Tu médico puede afinarlas después." />
      <Card className="max-w-2xl">
        <form
          className="space-y-5"
          onSubmit={async (e) => {
            e.preventDefault();
            setGuardando(true);
            setError(null);
            // Prediabetes: metas de prevención (ayuno <100, HbA1c <5.7).
            const metas = tipo === "prediabetes" ? { ...METAS_INICIALES, meta_max: 140, meta_ayuno_max: 100, meta_post_max: 140, meta_hba1c: 5.7 } : METAS_INICIALES;
            try {
              await alGuardar({ user_id: uid, tipo, diagnostico: diagnostico ? Number(diagnostico) : null, tratamientos, dispositivo, ...metas });
            } catch {
              setError("No se pudo guardar. Intenta de nuevo.");
              setGuardando(false);
            }
          }}
        >
          <label className="block text-sm">
            ¿Qué diagnóstico tienes?
            <select className={campo} value={tipo} onChange={(e) => setTipo(e.target.value as TipoDiabetes)}>
              {Object.entries(TIPOS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            Año del diagnóstico <span className="text-muted-foreground">(opcional)</span>
            <input type="number" min={1940} max={new Date().getFullYear()} className={campo} value={diagnostico} onChange={(e) => setDiagnostico(e.target.value)} />
          </label>
          <fieldset>
            <legend className="text-sm">Tratamiento actual (marca todos los que apliquen)</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {Object.entries(TRATAMIENTOS).map(([k, v]) => (
                <label key={k} className="flex items-center gap-2 rounded-xl border px-3 py-2 text-sm">
                  <input type="checkbox" checked={tratamientos.includes(k)} onChange={(e) => setTratamientos(e.target.checked ? [...tratamientos, k] : tratamientos.filter((t) => t !== k))} /> {v}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="block text-sm">
            ¿Cómo mides tu glucosa?
            <select className={campo} value={dispositivo} onChange={(e) => setDispositivo(e.target.value as Dispositivo)}>
              {Object.entries(DISPOSITIVOS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <Boton type="submit" disabled={guardando}>
            {guardando ? "Guardando…" : "Empezar mi programa"}
          </Boton>
          {error && <p className="text-sm text-risk">{error}</p>}
        </form>
      </Card>
    </>
  );
}

const PESTANAS: { id: TipoRegistro; nombre: string; unidad: string; insulina?: boolean }[] = [
  { id: "glucosa", nombre: "Glucosa", unidad: "mg/dL" },
  { id: "insulina", nombre: "Insulina", unidad: "unidades", insulina: true },
  { id: "carbohidratos", nombre: "Carbohidratos", unidad: "g" },
  { id: "cetonas", nombre: "Cetonas", unidad: "mmol/L", insulina: true },
  { id: "hipoglucemia", nombre: "Hipoglucemia", unidad: "mg/dL" },
];

function RegistroRapido({ perfil, alGuardar }: { perfil: PerfilDiabetes; alGuardar: () => Promise<void> }) {
  const [tipo, setTipo] = useState<TipoRegistro>("glucosa");
  const [valor, setValor] = useState("");
  const [detalle, setDetalle] = useState("ayuno");
  const [fecha, setFecha] = useState(ahoraLocal);
  const [nota, setNota] = useState("");
  const [estado, setEstado] = useState<string | null>(null);
  const pestanas = PESTANAS.filter((p) => !p.insulina || usaInsulina(perfil));
  const actual = PESTANAS.find((p) => p.id === tipo)!;
  return (
    <Card>
      <p className="flex items-center gap-2 font-semibold">
        <Droplet className="size-5 text-primary" aria-hidden /> Registrar
      </p>
      <div className="mt-3 flex flex-wrap gap-2" role="tablist">
        {pestanas.map((p) => (
          <button
            key={p.id}
            type="button"
            role="tab"
            aria-selected={tipo === p.id}
            onClick={() => {
              setTipo(p.id);
              setDetalle(p.id === "glucosa" ? "ayuno" : p.id === "insulina" ? "rapida" : "");
              setEstado(null);
            }}
            className={cn("h-9 rounded-full border px-4 text-sm font-semibold", tipo === p.id ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted")}
          >
            {p.nombre}
          </button>
        ))}
      </div>
      <form
        className="mt-4 grid gap-3 sm:grid-cols-[8rem_minmax(0,1fr)_12rem_auto] sm:items-end"
        onSubmit={async (e) => {
          e.preventDefault();
          const v = Number(valor.replace(",", "."));
          if (!Number.isFinite(v) || v <= 0) return setEstado("Escribe un valor válido.");
          if (tipo === "glucosa" && (v < 20 || v > 600)) return setEstado("La glucosa debe estar entre 20 y 600 mg/dL.");
          if (!fecha || Number.isNaN(Date.parse(fecha))) return setEstado("Revisa la fecha y la hora.");
          try {
            await agregarRegistro({ tipo, valor: v, detalle: tipo === "hipoglucemia" ? nota.slice(0, 120) : detalle, nota: tipo === "hipoglucemia" ? "" : nota, fecha: new Date(fecha).toISOString() });
            setValor("");
            setNota("");
            setFecha(ahoraLocal());
            setEstado("Guardado.");
            await alGuardar();
          } catch {
            setEstado("No se pudo guardar. Revisa que tu membresía esté vigente.");
          }
        }}
      >
        <label className="text-sm">
          {actual.unidad}
          <input required inputMode="decimal" className={cn(campo, "text-lg font-semibold tabular-nums")} value={valor} onChange={(e) => setValor(e.target.value)} placeholder={tipo === "glucosa" ? "110" : tipo === "insulina" ? "8" : tipo === "carbohidratos" ? "45" : tipo === "cetonas" ? "0.3" : "62"} />
        </label>
        {tipo === "glucosa" || tipo === "insulina" ? (
          <label className="text-sm">
            {tipo === "glucosa" ? "Momento" : "Tipo de insulina"}
            <select className={campo} value={detalle} onChange={(e) => setDetalle(e.target.value)}>
              {Object.entries(tipo === "glucosa" ? MOMENTOS : TIPOS_INSULINA)
                .filter(([k]) => k !== "sensor")
                .map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
            </select>
          </label>
        ) : (
          <label className="text-sm">
            {tipo === "hipoglucemia" ? "Síntomas y qué hiciste" : "Nota (opcional)"}
            <input className={campo} maxLength={120} value={nota} onChange={(e) => setNota(e.target.value)} placeholder={tipo === "hipoglucemia" ? "Temblor y sudor; tomé jugo" : tipo === "carbohidratos" ? "Comida: arroz y tortillas" : ""} />
          </label>
        )}
        <label className="text-sm">
          Fecha y hora
          <input type="datetime-local" className={campo} value={fecha} max={ahoraLocal()} onChange={(e) => setFecha(e.target.value)} />
        </label>
        <Boton type="submit" className="h-11">
          Guardar
        </Boton>
      </form>
      {estado && <p className={cn("mt-2 text-sm", estado === "Guardado." ? "text-ok" : "text-risk")}>{estado}</p>}
    </Card>
  );
}

function Barra({ valor, meta }: { valor: number; meta: number }) {
  return (
    <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-muted">
      <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, (valor / meta) * 100)}%` }} />
    </div>
  );
}

function Prevencion() {
  const datos = useDatos();
  const [hoy] = useState(() => Date.now());
  const medidas = [...(datos?.registro?.medidas ?? [])].filter((x) => x.pesoKg).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const inicial = medidas[0]?.pesoKg ?? datos?.perfil?.pesoKg ?? null;
  const actual = medidas.at(-1)?.pesoKg ?? inicial;
  const perdido = inicial && actual ? Math.max(0, inicial - actual) : 0;
  const pct = inicial ? Math.round((perdido / inicial) * 1000) / 10 : 0;
  const minutos = Object.entries(datos?.registro?.dias ?? {})
    .filter(([f]) => hoy - Date.parse(`${f}T12:00:00`) < 7 * 86_400_000)
    .reduce((s, [, d]) => s + (d.minutosEjercicio ?? 0), 0);
  return (
    <section className="mt-10">
      <SeccionTitulo>Programa de prevención de diabetes</SeccionTitulo>
      <Card>
        <p className="text-sm text-muted-foreground">Basado en el Programa de Prevención de Diabetes (DPP), que redujo 58% los casos de diabetes: bajar 5–7% de peso y moverte 150 minutos a la semana.</p>
        <div className="mt-5 grid gap-6 sm:grid-cols-2">
          <div>
            <p className="flex justify-between text-sm">
              <span className="font-semibold">Peso perdido</span>
              <span className="tabular-nums">
                {Math.round(perdido * 10) / 10} kg · {pct}% de 7%
              </span>
            </p>
            <Barra valor={pct} meta={7} />
            <p className="mt-1 text-xs text-muted-foreground">{inicial ? `Desde ${inicial} kg. Registra tu peso cada semana en Mi progreso.` : "Registra tu peso en Mi progreso para medir tu avance."}</p>
          </div>
          <div>
            <p className="flex justify-between text-sm">
              <span className="font-semibold">Actividad esta semana</span>
              <span className="tabular-nums">{minutos} de 150 min</span>
            </p>
            <Barra valor={minutos} meta={150} />
            <p className="mt-1 text-xs text-muted-foreground">Se suma con lo que registras en tu día (Mi progreso).</p>
          </div>
        </div>
      </Card>
    </section>
  );
}

function Metas({ perfil }: { perfil: PerfilDiabetes }) {
  return (
    <Card>
      <p className="flex items-center gap-2 font-semibold">
        <Target className="size-5 text-primary" aria-hidden /> Tus metas
      </p>
      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
        {[
          ["Rango de glucosa", `${perfil.meta_min}–${perfil.meta_max} mg/dL`],
          ["En ayunas", `80–${perfil.meta_ayuno_max} mg/dL`],
          ["2 h después de comer", `menos de ${perfil.meta_post_max} mg/dL`],
          ["HbA1c", `menos de ${perfil.meta_hba1c}%`],
          ["Tiempo en rango", "más de 70%"],
          ["Debajo de 70", "menos de 4%"],
        ].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-muted/60 p-3">
            <dt className="text-xs text-muted-foreground">{k}</dt>
            <dd className="font-semibold tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-xs text-muted-foreground">
        {perfil.metas_por ? `Metas ajustadas por tu médico${perfil.metas_nota ? `: ${perfil.metas_nota}` : "."}` : "Metas estándar de la ADA; tu médico las personaliza en tu siguiente consulta."}
      </p>
    </Card>
  );
}

function Importar({ alImportar, dispositivo }: { alImportar: () => Promise<void>; dispositivo: Dispositivo }) {
  const archivo = useRef<HTMLInputElement>(null);
  const [estado, setEstado] = useState<{ ok: boolean; texto: string } | null>(null);
  const [cargando, setCargando] = useState(false);
  return (
    <Card>
      <p className="flex items-center gap-2 font-semibold">
        <FileUp className="size-5 text-primary" aria-hidden /> Importar datos de tu sensor
      </p>
      <p className="mt-2 text-sm text-muted-foreground">Sube el archivo CSV que exportas de tu sensor. Las lecturas repetidas se ignoran, así que puedes subirlo cada semana.</p>
      <ul className="mt-3 space-y-1 text-xs text-muted-foreground">
        <li className={cn(dispositivo === "libre" && "font-semibold text-foreground")}>
          <b>FreeStyle Libre:</b> libreview.com → Historial de glucosa → Descargar datos de glucosa.
        </li>
        <li className={cn(dispositivo === "dexcom" && "font-semibold text-foreground")}>
          <b>Dexcom:</b> clarity.dexcom.com → ícono de exportar (arriba a la derecha) → Exportar CSV.
        </li>
        <li>
          <b>Otro glucómetro o app:</b> cualquier CSV con columnas de fecha y glucosa.
        </li>
      </ul>
      <input
        ref={archivo}
        type="file"
        accept=".csv,text/csv,text/plain"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          setCargando(true);
          setEstado(null);
          try {
            const { fuente, lecturas } = leerCsvSensor(await f.text());
            const nuevas = await importarLecturas(fuente, lecturas);
            setEstado({ ok: true, texto: `Listo: ${lecturas.length} lecturas leídas, ${nuevas} nuevas guardadas (${fuente === "libre" ? "FreeStyle Libre" : fuente === "dexcom" ? "Dexcom" : "otro"}).` });
            await alImportar();
          } catch (err) {
            setEstado({ ok: false, texto: err instanceof Error ? err.message : "No se pudo leer el archivo." });
          } finally {
            setCargando(false);
          }
        }}
      />
      <Boton variant="secondary" className="mt-4" disabled={cargando} onClick={() => archivo.current?.click()}>
        {cargando ? "Importando…" : "Subir archivo CSV"}
      </Boton>
      {estado && <p className={cn("mt-2 text-sm", estado.ok ? "text-ok" : "text-risk")}>{estado.texto}</p>}
    </Card>
  );
}

const NOMBRE_TIPO: Record<TipoRegistro, string> = { glucosa: "Glucosa", insulina: "Insulina", carbohidratos: "Carbohidratos", cetonas: "Cetonas", hipoglucemia: "Hipoglucemia" };
const UNIDAD: Record<TipoRegistro, string> = { glucosa: "mg/dL", insulina: "u", carbohidratos: "g", cetonas: "mmol/L", hipoglucemia: "mg/dL" };

function Recientes({ registros, alBorrar }: { registros: Registro[]; alBorrar: (id: number) => Promise<void> }) {
  const manuales = registros.filter((r) => r.fuente === "manual").slice(0, 15);
  if (!manuales.length) return null;
  return (
    <section className="mt-10">
      <SeccionTitulo cuenta={manuales.length}>Tus registros recientes</SeccionTitulo>
      <Card className="divide-y p-0">
        {manuales.map((r) => (
          <div key={r.id} className="flex flex-wrap items-center gap-3 px-5 py-2.5 text-sm">
            <Badge tone={r.tipo === "hipoglucemia" ? "risk" : r.tipo === "glucosa" ? "primary" : "neutral"}>{NOMBRE_TIPO[r.tipo]}</Badge>
            <span className="font-semibold tabular-nums">
              {r.valor} {UNIDAD[r.tipo]}
            </span>
            <span className="flex-1 truncate text-muted-foreground">
              {r.tipo === "glucosa" ? MOMENTOS[r.detalle] ?? r.detalle : r.tipo === "insulina" ? TIPOS_INSULINA[r.detalle] ?? r.detalle : r.detalle}
              {r.nota ? ` · ${r.nota}` : ""}
            </span>
            <span className="text-xs text-muted-foreground">{fechaHora(r.fecha)}</span>
            <button type="button" aria-label="Borrar registro" className="text-muted-foreground hover:text-risk" onClick={() => void alBorrar(r.id)}>
              <Trash2 className="size-4" aria-hidden />
            </button>
          </div>
        ))}
      </Card>
    </section>
  );
}

function Educacion({ perfil }: { perfil: PerfilDiabetes }) {
  const aplica = LECCIONES.filter((l) => l.para === "todos" || (l.para === "diabetes" && esDiabetes(perfil.tipo)) || (l.para === "insulina" && usaInsulina(perfil)) || (l.para === "prediabetes" && perfil.tipo === "prediabetes"));
  return (
    <section className="mt-10 print:hidden">
      <SeccionTitulo cuenta={aplica.length}>Aprende a controlar tu diabetes</SeccionTitulo>
      <div className="grid gap-3 md:grid-cols-2">
        {aplica.map((l) => (
          <details key={l.id} className="group rounded-2xl border bg-card p-5 shadow-card">
            <summary className="flex cursor-pointer list-none items-start gap-3">
              <BookOpen className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
              <span>
                <span className="block font-semibold">{l.titulo}</span>
                <span className="block text-sm text-muted-foreground">{l.resumen}</span>
              </span>
            </summary>
            <ul className="mt-3 list-disc space-y-1.5 pl-9 text-sm">
              {l.puntos.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </details>
        ))}
      </div>
      <p className="mt-4 text-xs text-muted-foreground">Información educativa basada en los Estándares de Atención de la ADA y el Programa de Prevención de Diabetes. No sustituye las indicaciones de tu médico.</p>
    </section>
  );
}
