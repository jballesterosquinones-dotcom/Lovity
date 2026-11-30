"use client";

import { useState } from "react";
import { Check, Droplets, Dumbbell, Flame, LoaderCircle, Moon, Salad, Sparkles, TriangleAlert, Zap } from "lucide-react";
import { Boton } from "@/components/kit";
import { METAS } from "@/data/cuestionario";
import { hoyISO } from "@/lib/calculos";
import { pedirCambioEntrenoIA } from "@/lib/entrenamiento-ia";
import { pedirCambioIA } from "@/lib/menu-ia";
import type { Contexto } from "@/lib/motor";
import { tokenDeSesion } from "@/lib/nube";
import { resumenSemanal, type Registro, type RevisionSemana } from "@/lib/registro";
import { guardarEntrenamiento, guardarMenu, guardarRevision } from "@/lib/store";
import type { Datos } from "@/lib/tipos";

function Dato({ icon: Icon, etiqueta, valor, nota }: { icon: typeof Salad; etiqueta: string; valor: string; nota?: string }) {
  return (
    <div className="rounded-2xl border bg-card p-4 shadow-card">
      <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <Icon className="size-4 text-primary" aria-hidden /> {etiqueta}
      </p>
      <p className="mt-2 font-heading text-3xl leading-none font-medium tabular-nums">{valor}</p>
      {nota && <p className="mt-1.5 text-xs text-muted-foreground">{nota}</p>}
    </div>
  );
}

export function TuSemana({ datos, ctx }: { datos: Datos; ctx: Contexto }) {
  const hoy = hoyISO();
  const registro: Registro = { dias: {}, medidas: [], tratamientos: [], ...(datos.registro ?? {}) };
  const r = resumenSemanal(registro, datos.menu, datos.entrenamiento, hoy);
  const revision = registro.revisiones?.[r.lunes];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        <Dato
          icon={Salad}
          etiqueta="Comidas"
          valor={r.comidas.cumplimiento === null ? "—" : `${r.comidas.cumplimiento}%`}
          nota={r.comidas.planeadas ? `registraste ${r.comidas.registradas} de ${r.comidas.planeadas}` : "sin menú esta semana"}
        />
        <Dato
          icon={Dumbbell}
          etiqueta="Ejercicio"
          valor={r.ejercicio.planeadas ? `${r.ejercicio.completas}/${r.ejercicio.planeadas}` : "—"}
          nota={r.ejercicio.planeadas ? `sesiones${r.ejercicio.parciales ? ` · ${r.ejercicio.parciales} a medias` : ""}` : "sin plan esta semana"}
        />
        <Dato icon={Flame} etiqueta="Racha" valor={`${r.racha}`} nota={r.racha === 1 ? "día seguido registrando" : "días seguidos registrando"} />
        <Dato icon={Droplets} etiqueta="Agua" valor={r.agua === null ? "—" : `${r.agua}`} nota="vasos al día, promedio" />
        <Dato icon={Moon} etiqueta="Sueño" valor={r.sueno === null ? "—" : `${r.sueno} h`} nota="promedio por noche" />
        <Dato icon={Zap} etiqueta="Energía" valor={r.energia === null ? "—" : `${r.energia}`} nota="de 5, promedio" />
      </div>
      <Revision datos={datos} ctx={ctx} registro={registro} revision={revision} />
    </div>
  );
}

function Revision({ datos, ctx, registro, revision }: { datos: Datos; ctx: Contexto; registro: Registro; revision?: RevisionSemana }) {
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aplicando, setAplicando] = useState<number | null>(null);
  const [aplicadas, setAplicadas] = useState<number[]>([]);
  const hoy = hoyISO();
  const r = resumenSemanal(registro, datos.menu, datos.entrenamiento, hoy);

  const revisar = async () => {
    setCargando(true);
    setError(null);
    const token = await tokenDeSesion();
    if (!token) {
      setCargando(false);
      return setError("Inicia sesión para usar la revisión con IA.");
    }
    const efectos = registro.tratamientos.flatMap((t) => t.efectos.filter((e) => e.fecha >= r.lunes).flatMap((e) => e.lista.map((x) => `${x} (${e.intensidad})`)));
    try {
      const res = await fetch("/api/revision", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify({
          metas: (ctx.perfil.metas ?? []).map((id) => METAS.find((m) => m.id === id)?.texto ?? id),
          tieneMenu: !!datos.menu,
          tienePlan: !!datos.entrenamiento,
          semana: { ...r, comidas: { ...r.comidas, seSalta: r.seSalta } },
          efectos,
        }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) setError(j.error ?? "La IA no respondió.");
      else {
        guardarRevision(r.lunes, { creado: new Date().toISOString(), resumen: j.resumen, sugerencias: j.sugerencias });
        setAplicadas([]);
      }
    } catch {
      setError("Sin conexión con la IA.");
    }
    setCargando(false);
  };

  const aplicar = async (i: number) => {
    const s = revision?.sugerencias[i];
    if (!s?.pedido) return;
    setAplicando(i);
    setError(null);
    if (s.area === "menu" && datos.menu) {
      const res = await pedirCambioIA(ctx, datos.menu, s.pedido);
      if ("error" in res) setError(res.error);
      else {
        guardarMenu(res.menu);
        setAplicadas((a) => [...a, i]);
      }
    } else if (s.area === "ejercicio" && datos.entrenamiento && ctx.perfil.entrenamiento) {
      const res = await pedirCambioEntrenoIA(ctx, ctx.perfil.entrenamiento, datos.entrenamiento, s.pedido);
      if ("error" in res) setError(res.error);
      else {
        guardarEntrenamiento(res.plan);
        setAplicadas((a) => [...a, i]);
      }
    }
    setAplicando(null);
  };

  return (
    <div className="rounded-2xl bg-sidebar px-5 py-6 text-white sm:px-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-xs font-semibold tracking-[0.12em] text-sidebar-accent uppercase">
          <Sparkles className="size-4" aria-hidden /> Tu semana en revisión
        </p>
        <button
          type="button"
          onClick={revisar}
          disabled={cargando}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-sidebar-accent px-4 text-sm font-semibold text-sidebar transition hover:brightness-105 disabled:opacity-60"
        >
          {cargando ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : <Sparkles className="size-4" aria-hidden />}
          {cargando ? "Revisando…" : revision ? "Revisar de nuevo" : "Revisar mi semana con IA"}
        </button>
      </div>
      {revision ? (
        <>
          <p className="mt-4 leading-relaxed text-white/90">{revision.resumen}</p>
          {revision.sugerencias.length > 0 && (
            <ul className="mt-5 space-y-2.5">
              {revision.sugerencias.map((s, i) => (
                <li key={s.texto} className="flex flex-wrap items-center gap-3 rounded-xl bg-white/[0.06] px-4 py-3">
                  <span className="min-w-0 flex-1 text-sm leading-relaxed text-white/90">{s.texto}</span>
                  {s.pedido &&
                    (aplicadas.includes(i) ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-sidebar-accent">
                        <Check className="size-4" aria-hidden /> Aplicado a tu {s.area === "menu" ? "menú" : "plan de ejercicio"}
                      </span>
                    ) : (
                      <Boton variant="secondary" onClick={() => aplicar(i)} disabled={aplicando !== null} className="h-9 text-xs">
                        {aplicando === i ? <LoaderCircle className="size-3.5 animate-spin" aria-hidden /> : null}
                        {aplicando === i ? "Aplicando…" : `Aplicar a mi ${s.area === "menu" ? "menú" : "plan"}`}
                      </Boton>
                    ))}
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <p className="mt-4 leading-relaxed text-white/75">
          La IA lee tus números de la semana (sin tus datos personales) y te propone ajustes concretos para la siguiente, que puedes aplicar a tu menú o a tu
          plan de ejercicio con un clic.
        </p>
      )}
      {error && (
        <p className="mt-3 flex items-center gap-2 text-sm text-white/90">
          <TriangleAlert className="size-4 shrink-0 text-sidebar-accent" aria-hidden /> {error}
        </p>
      )}
    </div>
  );
}
