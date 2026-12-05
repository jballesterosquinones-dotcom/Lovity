"use client";

import { useState } from "react";
import { Calculator, LoaderCircle, Pencil, Plus, Salad, Sparkles, Square } from "lucide-react";
import { VistaDieta } from "@/components/plan-alimentacion";
import { MenusEjemplo } from "@/components/menus-ejemplo";
import { Badge, Boton, Card, Confirmar, SeccionTitulo } from "@/components/kit";
import { BIOMARCADOR_POR_CLAVE } from "@/data/biomarcadores";
import { CONDICIONES, MEDICAMENTOS } from "@/data/cuestionario";
import {
  ACTIVIDAD,
  distribuirEquivalentes,
  EVITAR,
  GRUPOS_SMAE,
  NOMBRE_AREA,
  NOMBRE_TIPO,
  OBJETIVOS_DIETA,
  PATRONES_DIETA,
  PRIORIZAR,
  porcentajes,
  requerimiento,
  TIEMPOS_COMIDA,
  tiemposPara,
  totalesEquivalentes,
  type Area,
  type Dieta,
  type Equivalentes,
  type GrupoSmae,
  type MenuOpcion,
  type NuevaDieta,
  type TiempoComida,
  type TipoIndicacion,
} from "@/data/nutricion-clinica";
import { edadEnAnios, evaluarBiomarcador, valoresActuales } from "@/lib/calculos";
import { guardarDieta, terminarDieta } from "@/lib/clinica";
import { escaneosDe } from "@/lib/composicion";
import { tokenDeSesion } from "@/lib/nube";
import type { Datos } from "@/lib/tipos";
import { cn } from "@/lib/utils";

const CAMPO = "mt-1 h-10 w-full rounded-xl border border-input bg-card px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";

// ---------------------------------------------------------------- Resumen anónimo para la IA

/** Datos clínicos del paciente sin nombre ni correo, para el asistente. */
async function resumenAnonimo(pacienteId: string, datos: Datos | null) {
  const p = datos?.perfil;
  const valores = datos ? valoresActuales(datos.mediciones, p ?? null) : {};
  const estudios = Object.values(valores).flatMap((v) => {
    const b = BIOMARCADOR_POR_CLAVE[v.clave];
    if (!b) return [];
    const t = p ? evaluarBiomarcador(b, v.valor, p.sexo) : null;
    return [{ estudio: b.nombre, valor: v.valor, unidad: b.unidad, estado: t?.etiqueta ?? "", fecha: v.fecha }];
  });
  const escaneo = (await escaneosDe(pacienteId).catch(() => []))[0];
  const c = escaneo?.composicion;
  return {
    sexo: p ? (p.sexo === "F" ? "mujer" : "hombre") : null,
    edad: p ? edadEnAnios(p.fechaNacimiento) : null,
    estatura_cm: p?.estaturaCm ?? null,
    peso_kg: escaneo?.peso_kg ?? p?.pesoKg ?? null,
    antecedentes: (p?.condiciones ?? []).map((id) => CONDICIONES.find((x) => x.id === id)?.texto ?? id),
    medicamentos: (p?.medicamentos ?? []).map((id) => MEDICAMENTOS.find((x) => x.id === id)?.texto ?? id),
    metas: p?.metas ?? [],
    alimentacion: p?.alimentacion ? { patron: p.alimentacion.patron, alergias: p.alimentacion.alergias, intolerancias: p.alimentacion.intolerancias, no_come: p.alimentacion.noCome } : null,
    habitos: datos?.habitos ?? null,
    estudios,
    composicion: c
      ? {
          fecha: escaneo.fecha.slice(0, 10),
          grasa_pct: c.grasa_pct ?? null,
          musculo_kg: c.musculo ?? null,
          grasa_visceral: c.grasa_visceral ?? null,
          cintura_cm: escaneo.medidas.cintura ?? null,
          imc: c.imc ?? null,
          ...(c.inbody ? { bioimpedancia: c.inbody.valores } : {}),
        }
      : null,
  };
}

// ---------------------------------------------------------------- Asistente clínico

type Sugerencia = { tipo: TipoIndicacion; nombre: string; dosis: string; frecuencia: string; motivo: string };
type Analisis = {
  resumen: string;
  hallazgos: { titulo: string; detalle: string; prioridad: "alta" | "media" | "baja" }[];
  sugerencias: Sugerencia[];
  estudios_sugeridos: string[];
  dieta: NuevaDieta;
};

export function AsistenteClinico({
  pacienteId,
  datos,
  area,
  alUsarDieta,
  alUsarSugerencia,
}: {
  pacienteId: string;
  datos: Datos | null;
  area: Area;
  alUsarDieta: (d: NuevaDieta) => void;
  alUsarSugerencia: (s: Sugerencia) => void;
}) {
  const [analisis, setAnalisis] = useState<Analisis | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function analizar() {
    setError(null);
    setCargando(true);
    try {
      const resumen = await resumenAnonimo(pacienteId, datos);
      const token = await tokenDeSesion();
      const r = await fetch("/api/medico/asistente", { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify({ paciente_id: pacienteId, resumen }) }).catch(() => null);
      if (!r) throw new Error("Sin conexión. Revisa tu internet e intenta de nuevo.");
      const d = (await r.json().catch(() => ({}))) as Analisis & { error?: string };
      if (!r.ok) throw new Error(d.error ?? "No se pudo analizar.");
      setAnalisis(d);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo analizar.");
    } finally {
      setCargando(false);
    }
  }

  return (
    <section>
      <SeccionTitulo>Asistente clínico · {NOMBRE_AREA[area]}</SeccionTitulo>
      <Card className="border-primary/30 bg-primary-soft/20">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="max-w-2xl text-sm text-muted-foreground">
            Interpreta los estudios, medidas e historial del paciente desde tu área y te propone hallazgos, tratamientos y un borrador de plan de
            alimentación. Es apoyo: tú decides y editas todo. A la IA no se envían nombre ni correo.
          </p>
          <Boton onClick={analizar} disabled={cargando}>
            {cargando ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : <Sparkles className="size-4" aria-hidden />}
            {cargando ? "Analizando… (hasta 1 min)" : analisis ? "Analizar de nuevo" : "Analizar con IA"}
          </Boton>
        </div>
        {error && <p className="mt-4 rounded-xl bg-warn-soft px-4 py-3 text-sm text-warn">{error}</p>}

        {analisis && (
          <div className="mt-6 space-y-6 text-sm">
            <p className="leading-relaxed">{analisis.resumen}</p>

            {analisis.hallazgos.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Hallazgos</p>
                <ul className="space-y-2">
                  {analisis.hallazgos.map((h) => (
                    <li key={h.titulo} className="rounded-xl bg-card p-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={h.prioridad === "alta" ? "risk" : h.prioridad === "media" ? "warn" : "neutral"}>{h.prioridad}</Badge>
                        <p className="font-semibold">{h.titulo}</p>
                      </div>
                      <p className="mt-1 leading-relaxed text-muted-foreground">{h.detalle}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {analisis.sugerencias.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Sugerencias de tratamiento</p>
                <ul className="space-y-2">
                  {analisis.sugerencias.map((s) => (
                    <li key={s.nombre} className="flex flex-wrap items-start justify-between gap-3 rounded-xl bg-card p-3">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold">
                          {s.nombre} <span className="font-normal text-muted-foreground">· {NOMBRE_TIPO[s.tipo]}</span>
                        </p>
                        {(s.dosis || s.frecuencia) && <p className="text-muted-foreground">{[s.dosis, s.frecuencia].filter(Boolean).join(" · ")}</p>}
                        <p className="mt-1 leading-relaxed">{s.motivo}</p>
                      </div>
                      <Boton variant="secondary" onClick={() => alUsarSugerencia(s)}>
                        <Plus className="size-4" aria-hidden /> Indicar
                      </Boton>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {analisis.estudios_sugeridos.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Estudios sugeridos</p>
                <div className="flex flex-wrap gap-2">
                  {analisis.estudios_sugeridos.map((e) => (
                    <button key={e} type="button" onClick={() => alUsarSugerencia({ tipo: "estudio", nombre: e, dosis: "", frecuencia: "", motivo: "" })} className="inline-flex items-center gap-1 rounded-full border bg-card px-3 py-1.5 text-xs font-semibold hover:border-primary/40">
                      <Plus className="size-3" aria-hidden /> {e}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-card p-3">
              <p>
                <b>Borrador de plan de alimentación:</b> {analisis.dieta.nombre}
                {analisis.dieta.kcal ? ` · ${analisis.dieta.kcal} kcal` : ""}
              </p>
              <Boton variant="secondary" onClick={() => alUsarDieta(analisis.dieta)}>
                <Salad className="size-4" aria-hidden /> Usar como borrador
              </Boton>
            </div>
          </div>
        )}
      </Card>
    </section>
  );
}

// ---------------------------------------------------------------- Plan de alimentación

const VACIA: NuevaDieta = {
  nombre: "",
  objetivo: "",
  kcal: null,
  proteina_g: null,
  carbohidratos_g: null,
  grasa_g: null,
  comidas: 5,
  patron: [],
  evitar: [],
  priorizar: [],
  equivalentes: {},
  menus: [],
  indicaciones: "",
  hidratacion: "",
};

function Chips({ opciones, elegidas, alCambiar }: { opciones: string[]; elegidas: string[]; alCambiar: (v: string[]) => void }) {
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      {opciones.map((o) => {
        const on = elegidas.includes(o);
        return (
          <button key={o} type="button" aria-pressed={on} onClick={() => alCambiar(on ? elegidas.filter((x) => x !== o) : [...elegidas, o])} className={cn("rounded-full border px-3 py-1.5 text-xs font-semibold transition", on ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary/40")}>
            {o}
          </button>
        );
      })}
    </div>
  );
}

/** Plan de alimentación del paciente: vista del plan activo y editor (desde cero o desde el borrador del asistente). */
export function PlanAlimentacionMedico({
  pacienteId,
  medicoId,
  datos,
  actual,
  borrador,
  alCambiar,
}: {
  pacienteId: string;
  medicoId: string;
  datos: Datos | null;
  actual: Dieta | null;
  borrador: NuevaDieta | null;
  alCambiar: () => Promise<void>;
}) {
  const [editando, setEditando] = useState<NuevaDieta | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [actividad, setActividad] = useState(1.375);
  // Un borrador nuevo del asistente abre el editor con esos valores.
  const [ultimoBorrador, setUltimoBorrador] = useState<NuevaDieta | null>(null);
  if (borrador && borrador !== ultimoBorrador) {
    setUltimoBorrador(borrador);
    setEditando({ ...VACIA, ...borrador });
  }

  const ajena = actual && actual.medico_id !== medicoId;
  const p = datos?.perfil;

  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <SeccionTitulo className="mb-0">Plan de alimentación</SeccionTitulo>
        {!editando && !ajena && (
          <div className="flex gap-2">
            {actual && (
              <Boton variant="secondary" onClick={() => setEditando({ ...VACIA, ...actual })}>
                <Pencil className="size-4" aria-hidden /> Editar plan
              </Boton>
            )}
            <Boton variant={actual ? "ghost" : "primary"} onClick={() => setEditando({ ...VACIA, nombre: "Plan de alimentación" })}>
              <Plus className="size-4" aria-hidden /> {actual ? "Plan nuevo desde cero" : "Crear plan de alimentación"}
            </Boton>
          </div>
        )}
      </div>

      {ajena && !editando && <p className="mb-3 text-sm text-muted-foreground">Este plan lo hizo otro especialista del paciente. Puedes verlo, pero solo quien lo hizo puede cambiarlo.</p>}
      {actual && !editando && (
        <>
          <VistaDieta d={actual} />
          {!ajena && (
            <div className="mt-3">
              <Confirmar
                trigger={
                  <Boton variant="ghost">
                    <Square className="size-4" aria-hidden /> Terminar plan
                  </Boton>
                }
                titulo="¿Terminar este plan de alimentación?"
                descripcion="El paciente dejará de verlo y sus menús con IA volverán a las recomendaciones automáticas."
                accion="Terminar plan"
                onConfirmar={() => void terminarDieta(actual.id).then(alCambiar)}
              />
            </div>
          )}
        </>
      )}
      {!actual && !editando && (
        <Card className="text-sm text-muted-foreground">
          Sin plan de alimentación. Mientras no tenga uno, la app le recomienda alimentación según su historial, estudios y medidas. Crea el plan desde
          cero o pide un borrador al asistente.
        </Card>
      )}

      {editando && (
        <EditorDieta
          pacienteId={pacienteId}
          d={editando}
          alCambiar={setEditando}
          perfil={p ? { sexo: p.sexo, edad: edadEnAnios(p.fechaNacimiento), pesoKg: p.pesoKg, estaturaCm: p.estaturaCm } : null}
          actividad={actividad}
          alCambiarActividad={setActividad}
          error={error}
          guardando={guardando}
          alCancelar={() => {
            setEditando(null);
            setError(null);
          }}
          alGuardar={async () => {
            setError(null);
            if (editando.nombre.trim().length < 3) return setError("Ponle un nombre al plan (p. ej. «Plan de reducción 1,600 kcal»).");
            setGuardando(true);
            try {
              await guardarDieta(pacienteId, medicoId, { ...editando, nombre: editando.nombre.trim() });
              setEditando(null);
              await alCambiar();
            } catch (e) {
              setError(e instanceof Error && e.message === "otra_dieta" ? "El paciente ya tiene un plan activo de otro especialista." : "No se pudo guardar el plan. Revisa los datos e intenta de nuevo.");
            } finally {
              setGuardando(false);
            }
          }}
        />
      )}
    </section>
  );
}

function EditorDieta({
  pacienteId,
  d,
  alCambiar,
  perfil,
  actividad,
  alCambiarActividad,
  error,
  guardando,
  alCancelar,
  alGuardar,
}: {
  pacienteId: string;
  d: NuevaDieta;
  alCambiar: (d: NuevaDieta) => void;
  perfil: { sexo: "F" | "M"; edad: number; pesoKg: number; estaturaCm: number } | null;
  actividad: number;
  alCambiarActividad: (n: number) => void;
  error: string | null;
  guardando: boolean;
  alCancelar: () => void;
  alGuardar: () => void;
}) {
  const t = totalesEquivalentes(d.equivalentes);
  const meta = { kcal: d.kcal ?? 0, proteina: d.proteina_g ?? 0, carbohidratos: d.carbohidratos_g ?? 0, grasa: d.grasa_g ?? 0 };
  const pct = porcentajes(meta.proteina, meta.carbohidratos, meta.grasa);
  // 3 comidas: desayuno, comida y cena; 4: más una colación; 5: dos colaciones.
  const visibles: TiempoComida[] = tiemposPara(d.comidas);
  const [armando, setArmando] = useState<null | "calculo" | "ia">(null);
  const [avisoArmado, setAvisoArmado] = useState<{ ok: boolean; texto: string } | null>(null);

  /** Metas de energía y macros: las que escribió el especialista o, si faltan, las calculadas con el perfil. */
  const metasCompletas = (): NuevaDieta | null => {
    if (d.proteina_g && d.carbohidratos_g && d.grasa_g) return d;
    if (!perfil) return null;
    const r = requerimiento({ ...perfil, actividad, objetivo: d.objetivo });
    const kcal = d.kcal ?? r.kcal;
    const prot = d.proteina_g ?? Math.round(perfil.pesoKg * 1.4);
    const grasa = d.grasa_g ?? Math.round((kcal * 0.3) / 9);
    const hc = d.carbohidratos_g ?? Math.max(0, Math.round((kcal - prot * 4 - grasa * 9) / 4));
    return { ...d, kcal, proteina_g: prot, grasa_g: grasa, carbohidratos_g: hc };
  };

  const armar = async (conIA: boolean) => {
    setAvisoArmado(null);
    const base = metasCompletas();
    if (!base) return setAvisoArmado({ ok: false, texto: "Escribe la meta de proteína, carbohidratos y grasas (o calcula el requerimiento) para armar el plan." });
    const equivalentes = distribuirEquivalentes({ proteina: base.proteina_g!, carbohidratos: base.carbohidratos_g!, grasa: base.grasa_g! }, base.comidas, base);
    const conEq = { ...base, equivalentes, menus: [] };
    alCambiar(conEq);
    if (!conIA) {
      const t = totalesEquivalentes(equivalentes);
      return setAvisoArmado({ ok: true, texto: `Equivalentes calculados: ${t.kcal} kcal · ${t.proteina} g proteína · ${t.carbohidratos} g carbohidratos · ${t.grasa} g grasas. Ajusta la tabla si lo necesitas.` });
    }
    setArmando("ia");
    try {
      const token = await tokenDeSesion();
      const r = await fetch("/api/medico/dieta", { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify({ paciente_id: pacienteId, plan: conEq }) }).catch(() => null);
      if (!r) throw new Error("Sin conexión. Revisa tu internet e intenta de nuevo.");
      const res = (await r.json().catch(() => ({}))) as { nombre?: string; menus?: NuevaDieta["menus"]; indicaciones?: string; hidratacion?: string; incompleto?: boolean; error?: string };
      if (!r.ok) throw new Error(res.error ?? "La IA no pudo generar el plan.");
      alCambiar({ ...conEq, nombre: d.nombre && d.nombre !== "Plan de alimentación" ? d.nombre : res.nombre || conEq.nombre, menus: res.menus ?? [], indicaciones: res.indicaciones || conEq.indicaciones, hidratacion: res.hidratacion || conEq.hidratacion });
      setAvisoArmado(
        res.incompleto
          ? { ok: false, texto: "Plan generado en parte: la IA no completó algunos menús o las indicaciones (puede estar saturada). Complétalo a mano o vuelve a intentarlo." }
          : { ok: true, texto: "Plan generado: equivalentes calculados, menús de ejemplo e indicaciones. Revísalo y edita lo que quieras antes de enviarlo." },
      );
    } catch (e) {
      setAvisoArmado({ ok: false, texto: `${e instanceof Error ? e.message : "La IA no pudo generar el plan."} Los equivalentes sí quedaron calculados; puedes escribir las indicaciones a mano.` });
    } finally {
      setArmando(null);
    }
  };
  const tiempos = TIEMPOS_COMIDA.filter((ti) => visibles.includes(ti.id));
  const num = (v: string) => (v === "" ? null : Number(v));
  const setEq = (ti: TiempoComida, g: GrupoSmae, v: string) => {
    const n = Math.max(0, Math.min(15, Number(v) || 0));
    const eq: Equivalentes = { ...d.equivalentes, [ti]: { ...(d.equivalentes[ti] ?? {}), [g]: n } };
    alCambiar({ ...d, equivalentes: eq });
  };
  const diferencia = (real: number, objetivo: number) => (objetivo ? Math.round(((real - objetivo) / objetivo) * 100) : null);

  return (
    <Card className="space-y-6 border-2 border-primary/30">
      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_11rem]">
        <label className="text-sm font-medium">
          Nombre del plan
          <input className={CAMPO} maxLength={120} placeholder="Plan de reducción 1,600 kcal" value={d.nombre} onChange={(e) => alCambiar({ ...d, nombre: e.target.value })} />
        </label>
        <label className="text-sm font-medium">
          Objetivo
          <select className={CAMPO} value={d.objetivo} onChange={(e) => alCambiar({ ...d, objetivo: e.target.value })}>
            <option value="">Elige…</option>
            {OBJETIVOS_DIETA.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium">
          Comidas al día
          <select
            className={CAMPO}
            value={d.comidas}
            onChange={(e) => {
              const comidas = Number(e.target.value);
              const habiaEq = Object.values(d.equivalentes).some((t) => Object.keys(t ?? {}).length);
              // Si ya había equivalentes calculados, se recalculan para el nuevo número de comidas.
              if (habiaEq && d.proteina_g && d.carbohidratos_g && d.grasa_g) {
                alCambiar({ ...d, comidas, equivalentes: distribuirEquivalentes({ proteina: d.proteina_g, carbohidratos: d.carbohidratos_g, grasa: d.grasa_g }, comidas, d), menus: [] });
                setAvisoArmado({ ok: true, texto: `Equivalentes recalculados para ${comidas} comidas al día.${d.menus.length ? " Vuelve a generar los menús de ejemplo." : ""}` });
              } else alCambiar({ ...d, comidas, menus: d.menus.filter((m) => tiemposPara(comidas).includes(m.tiempo)) });
            }}
          >
            <option value={3}>3 (sin colaciones)</option>
            <option value={4}>4 (1 colación)</option>
            <option value={5}>5 (2 colaciones)</option>
          </select>
        </label>
      </div>

      {/* Energía y macronutrientes */}
      <div>
        <p className="text-sm font-semibold">Energía y macronutrientes</p>
        {perfil && (
          <div className="mt-2 flex flex-wrap items-end gap-2 rounded-xl bg-muted/50 p-3 text-sm">
            <label>
              Actividad
              <select className={cn(CAMPO, "w-56")} value={actividad} onChange={(e) => alCambiarActividad(Number(e.target.value))}>
                {ACTIVIDAD.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.nombre}
                  </option>
                ))}
              </select>
            </label>
            <Boton
              variant="secondary"
              onClick={() => {
                const r = requerimiento({ ...perfil, actividad, objetivo: d.objetivo });
                const prot = Math.round(perfil.pesoKg * 1.4);
                const grasa = Math.round((r.kcal * 0.3) / 9);
                const hc = Math.max(0, Math.round((r.kcal - prot * 4 - grasa * 9) / 4));
                alCambiar({ ...d, kcal: r.kcal, proteina_g: prot, grasa_g: grasa, carbohidratos_g: hc });
              }}
            >
              <Calculator className="size-4" aria-hidden /> Calcular requerimiento
            </Boton>
            <span className="text-xs text-muted-foreground">Mifflin-St Jeor × actividad, ajustado al objetivo · proteína 1.4 g/kg · grasas 30 %</span>
          </div>
        )}
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(
            [
              ["kcal", "Energía (kcal/día)"],
              ["proteina_g", `Proteína (g) · ${pct.proteina}%`],
              ["carbohidratos_g", `Carbohidratos (g) · ${pct.carbohidratos}%`],
              ["grasa_g", `Grasas (g) · ${pct.grasa}%`],
            ] as const
          ).map(([k, nombre]) => (
            <label key={k} className="text-sm font-medium">
              {nombre}
              <input inputMode="decimal" className={CAMPO} value={d[k] ?? ""} onChange={(e) => alCambiar({ ...d, [k]: num(e.target.value) })} />
            </label>
          ))}
        </div>
      </div>

      {/* Selección múltiple */}
      <div className="grid gap-5 lg:grid-cols-3">
        <div>
          <p className="text-sm font-semibold">Estilo de alimentación</p>
          <Chips opciones={PATRONES_DIETA} elegidas={d.patron} alCambiar={(v) => alCambiar({ ...d, patron: v })} />
        </div>
        <div>
          <p className="text-sm font-semibold">Priorizar</p>
          <Chips opciones={PRIORIZAR} elegidas={d.priorizar} alCambiar={(v) => alCambiar({ ...d, priorizar: v })} />
        </div>
        <div>
          <p className="text-sm font-semibold">Evitar</p>
          <Chips opciones={EVITAR} elegidas={d.evitar} alCambiar={(v) => alCambiar({ ...d, evitar: v })} />
        </div>
      </div>

      {/* Cómo armar el plan: a mano, con cálculo automático o con IA */}
      <div className="rounded-2xl border border-gold/40 bg-gold/10 p-4">
        <p className="text-sm font-semibold">¿Cómo quieres armar el plan?</p>
        <p className="mt-1 text-xs text-muted-foreground">Con las variables que elegiste arriba (objetivo, energía, macronutrientes, estilo, priorizar, evitar y comidas al día). Todo queda editable.</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          <div className="rounded-xl bg-card p-3 text-sm">
            <p className="font-semibold">Manual</p>
            <p className="mt-1 text-xs text-muted-foreground">Llena la tabla de equivalentes y escribe las indicaciones tú.</p>
          </div>
          <button type="button" disabled={armando !== null} onClick={() => void armar(false)} className="rounded-xl border bg-card p-3 text-left text-sm transition hover:border-primary/40 disabled:opacity-60">
            <span className="flex items-center gap-1.5 font-semibold">
              <Calculator className="size-4 text-primary" aria-hidden /> Calcular equivalentes
            </span>
            <span className="mt-1 block text-xs text-muted-foreground">Reparte los equivalentes SMAE por comida para cuadrar con tu meta. Cálculo exacto, sin IA.</span>
          </button>
          <button type="button" disabled={armando !== null} onClick={() => void armar(true)} className="rounded-xl border border-primary/30 bg-primary p-3 text-left text-sm text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60">
            <span className="flex items-center gap-1.5 font-semibold">
              {armando === "ia" ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : <Sparkles className="size-4" aria-hidden />} {armando === "ia" ? "Generando…" : "Generar plan con IA"}
            </span>
            <span className="mt-1 block text-xs opacity-85">Calcula los equivalentes y escribe menús de ejemplo, indicaciones e hidratación.</span>
          </button>
        </div>
        {avisoArmado && <p className={cn("mt-3 rounded-xl px-3 py-2 text-sm", avisoArmado.ok ? "bg-ok-soft text-ok" : "bg-warn-soft text-warn")}>{avisoArmado.texto}</p>}
      </div>

      {/* Equivalentes */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-semibold">Distribución por equivalentes (SMAE)</p>
          <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground">{d.comidas} comidas al día</span>
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="text-left text-xs text-muted-foreground">
                <th className="py-2 pr-2 font-medium">Grupo</th>
                {tiempos.map((ti) => (
                  <th key={ti.id} className="px-1 py-2 text-center font-medium">
                    {ti.nombre}
                  </th>
                ))}
                <th className="px-2 py-2 text-center font-medium">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {GRUPOS_SMAE.map((g) => {
                const total = tiempos.reduce((s, ti) => s + Number(d.equivalentes[ti.id]?.[g.id] ?? 0), 0);
                return (
                  <tr key={g.id}>
                    <td className="py-1.5 pr-2">
                      <span className="font-medium">{g.nombre}</span>
                      <span className="block text-[11px] text-muted-foreground">{g.kcal} kcal · {g.ejemplo}</span>
                    </td>
                    {tiempos.map((ti) => (
                      <td key={ti.id} className="px-1 py-1.5">
                        <input
                          aria-label={`${g.nombre} en ${ti.nombre}`}
                          inputMode="decimal"
                          className="h-9 w-full rounded-lg border border-input bg-card px-2 text-center tabular-nums"
                          value={d.equivalentes[ti.id]?.[g.id] || ""}
                          onChange={(e) => setEq(ti.id, g.id, e.target.value)}
                        />
                      </td>
                    ))}
                    <td className={cn("px-2 py-1.5 text-center tabular-nums", total ? "font-semibold" : "text-muted-foreground")}>{total || "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
          {(
            [
              ["Energía", t.kcal, meta.kcal, "kcal"],
              ["Proteína", t.proteina, meta.proteina, "g"],
              ["Carbohidratos", t.carbohidratos, meta.carbohidratos, "g"],
              ["Grasas", t.grasa, meta.grasa, "g"],
            ] as const
          ).map(([n, real, obj, u]) => {
            const dif = diferencia(real, obj);
            return (
              <div key={n} className="rounded-xl bg-muted/60 p-3">
                <p className="text-xs text-muted-foreground">{n} de los equivalentes</p>
                <p className="font-semibold tabular-nums">
                  {real} {u}
                  {obj ? <span className="font-normal text-muted-foreground"> / {obj}</span> : null}
                </p>
                {dif !== null && <p className={cn("text-[11px]", Math.abs(dif) <= 5 ? "text-ok" : Math.abs(dif) <= 10 ? "text-warn" : "text-risk")}>{dif > 0 ? "+" : ""}{dif}% vs. meta</p>}
              </div>
            );
          })}
        </div>
      </div>

      <MenusEjemplo
        menus={d.menus}
        equivalentes={d.equivalentes}
        comidas={d.comidas}
        editable
        alCambiar={(menus) => alCambiar({ ...d, menus })}
        generarReceta={async (tiempo, base, idea) => {
          const token = await tokenDeSesion();
          const r = await fetch("/api/medico/receta", { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify({ paciente_id: pacienteId, plan: d, tiempo, base, idea }) }).catch(() => null);
          if (!r) throw new Error("Sin conexión. Revisa tu internet e intenta de nuevo.");
          const res = (await r.json().catch(() => ({}))) as MenuOpcion & { error?: string };
          if (!r.ok || !res.titulo) throw new Error(res.error ?? "La IA no pudo generar la receta.");
          return { titulo: res.titulo, alimentos: res.alimentos, receta: res.receta };
        }}
      />

      <div className="grid gap-3 sm:grid-cols-[1fr_16rem]">
        <label className="text-sm font-medium">
          Recomendaciones para el paciente
          <textarea rows={d.indicaciones.length > 300 ? 9 : 5} maxLength={4000} placeholder="Una por renglón: horarios, cómo intercambiar alimentos, qué hacer al comer fuera…" className={cn(CAMPO, "h-auto py-2")} value={d.indicaciones} onChange={(e) => alCambiar({ ...d, indicaciones: e.target.value })} />
        </label>
        <label className="text-sm font-medium">
          Hidratación
          <input maxLength={200} placeholder="2 L de agua natural al día" className={CAMPO} value={d.hidratacion} onChange={(e) => alCambiar({ ...d, hidratacion: e.target.value })} />
        </label>
      </div>

      {error && <p className="text-sm text-risk">{error}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <Boton onClick={alGuardar} disabled={guardando}>
          {guardando ? "Guardando…" : "Guardar y enviar al paciente"}
        </Boton>
        <Boton variant="ghost" onClick={alCancelar}>
          Cancelar
        </Boton>
        <span className="text-xs text-muted-foreground">El paciente lo verá en su app y sus menús con IA lo respetarán.</span>
      </div>
    </Card>
  );
}
