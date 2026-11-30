"use client";

import { useState } from "react";
import { AlertTriangle, ChevronDown, ShieldAlert, Sparkles, Users } from "lucide-react";
import { CuestionarioAudiencia } from "@/components/cuestionario-audiencia";
import { Badge, Boton } from "@/components/kit";
import { audienciaVacia, claveNueva, crearCampana, LINEAS, OBJETIVOS, planDesdePrompt, REDES, resumenAudiencia, type Audiencia, type PlanCampana } from "@/lib/marketing";
import { cn } from "@/lib/utils";

const pesos = (n: number) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 });
const EJEMPLOS = ["Campaña de control de peso en Guadalajara y Zapopan con 60 mil pesos al mes para conseguir evaluaciones", "Diabetes en Monterrey y San Pedro, 80 mil pesos al mes en Meta y Google", "Bienestar y belleza para mujeres de 28 a 45 en CDMX con 40 mil pesos, sobre todo TikTok"];

/**
 * Campaña desde un prompt: Marketing responde el cuestionario del público, describe la campaña, la IA propone el plan,
 * el código lo ajusta y se guarda como campaña en revisión (con el público, que luego usa el estudio creativo).
 */
export function CrearConIA({ alTerminar }: { alTerminar: () => void }) {
  const [audiencia, setAudiencia] = useState<Audiencia>(audienciaVacia);
  const [conPublico, setConPublico] = useState(true);
  const [verPublico, setVerPublico] = useState(true);
  const [prompt, setPrompt] = useState("");
  const [plan, setPlan] = useState<PlanCampana | null>(null);
  const [trabajo, setTrabajo] = useState<"" | "pensando" | "guardando">("");
  const [error, setError] = useState<string | null>(null);

  const proponer = async () => {
    setTrabajo("pensando");
    setError(null);
    try {
      setPlan(await planDesdePrompt(prompt.trim(), conPublico ? audiencia : null));
      setVerPublico(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo crear el plan.");
    }
    setTrabajo("");
  };
  const guardar = async () => {
    if (!plan) return;
    setTrabajo("guardando");
    setError(null);
    try {
      await crearCampana({
        nombre: plan.nombre,
        clave: claveNueva(),
        objetivo: plan.objetivo,
        linea: plan.linea,
        redes: plan.redes,
        segmento: plan.segmento.slice(0, 400),
        geografia: plan.geografia,
        presupuesto_diario: Math.round(plan.presupuesto_mensual / 30),
        inicio: null,
        fin: null,
        brief: plan.resumen.slice(0, 4000),
        plan,
        prompt: prompt.trim(),
        audiencia: conPublico ? audiencia : null,
        estado: "revision",
      });
      alTerminar();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar la campaña.");
      setTrabajo("");
    }
  };

  return (
    <div>
      <div className="mb-6 rounded-2xl border p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-3">
          <Users className="size-5 text-primary" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">¿A quién va dirigida?</p>
            <p className="text-sm text-muted-foreground">{conPublico ? resumenAudiencia(audiencia) : "Sin cuestionario: la IA deduce el público de la descripción."}</p>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={conPublico} onChange={(e) => (setConPublico(e.target.checked), setVerPublico(e.target.checked))} className="size-4 accent-[var(--primary)]" />
            Usar cuestionario
          </label>
          {conPublico && (
            <button type="button" onClick={() => setVerPublico(!verPublico)} className="inline-flex items-center gap-1 text-sm font-medium text-primary">
              {verPublico ? "Ocultar" : "Editar"} <ChevronDown className={cn("size-4 transition-transform", verPublico && "rotate-180")} aria-hidden />
            </button>
          )}
        </div>
        {conPublico && verPublico && (
          <div className="mt-5 border-t pt-5">
            <CuestionarioAudiencia valor={audiencia} alCambiar={setAudiencia} />
          </div>
        )}
      </div>

      <label className="block text-sm font-medium">
        Describe la campaña
        <textarea
          className="mt-1 h-24 w-full rounded-xl border border-input bg-card px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
          maxLength={1000}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Qué línea, en qué ciudades, con cuánto presupuesto al mes, en qué redes y qué quieres lograr."
        />
      </label>
      <div className="mt-2 flex flex-wrap gap-2">
        {EJEMPLOS.map((e) => (
          <button key={e} type="button" onClick={() => setPrompt(e)} className="rounded-full border bg-card px-3 py-1 text-left text-xs text-muted-foreground hover:bg-muted">
            {e}
          </button>
        ))}
      </div>
      {error && <p className="mt-3 text-sm text-risk">{error}</p>}
      <Boton className="mt-4" onClick={() => void proponer()} disabled={!!trabajo || prompt.trim().length < 10}>
        <Sparkles className="size-4" aria-hidden /> {trabajo === "pensando" ? "La IA está armando el plan…" : plan ? "Proponer otro plan" : "Proponer plan con IA"}
      </Boton>

      {plan && (
        <div className="mt-6 border-t pt-6">
          <VistaPlan plan={plan} />
          <Boton className="mt-6" onClick={() => void guardar()} disabled={!!trabajo}>
            {trabajo === "guardando" ? "Guardando…" : "Guardar como campaña en revisión"}
          </Boton>
        </div>
      )}
    </div>
  );
}

/** Plan completo de una campaña: reparto, estructura por red, palabras clave, calendario, avisos y supuestos. */
export function VistaPlan({ plan }: { plan: PlanCampana }) {
  return (
    <div className="space-y-6 text-sm">
      <div>
        <p className="font-heading text-2xl font-medium">{plan.nombre}</p>
        <p className="mt-1 text-muted-foreground">
          {LINEAS[plan.linea]} · {OBJETIVOS[plan.objetivo]} · {plan.geografia.join(", ") || "Sin ciudades"}
        </p>
        <p className="mt-3 leading-relaxed">{plan.resumen}</p>
      </div>

      {plan.avisos.length > 0 && (
        <div className="space-y-1.5 rounded-xl bg-warn-soft p-4">
          {plan.avisos.map((a) => (
            <p key={a} className="flex items-start gap-2 text-warn">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden /> {a}
            </p>
          ))}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <Dato etiqueta="Presupuesto mensual" valor={pesos(plan.presupuesto_mensual)} />
        <Dato etiqueta="Evento a optimizar" valor={plan.evento_optimizacion} nota={`Costo objetivo ${pesos(plan.costo_objetivo)}`} />
        <Dato etiqueta="Destino" valor={plan.destino} />
      </div>

      <div className="flex flex-wrap gap-2">
        {plan.reparto.map((r) => (
          <Badge key={r.red} tone="primary">
            {REDES[r.red]}: {r.porcentaje}% · {pesos(r.mensual)}
          </Badge>
        ))}
      </div>

      {plan.estructura.map((e) => (
        <div key={e.nombre} className="rounded-xl border p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-semibold">{e.tipo}</p>
            <p className="tabular-nums text-muted-foreground">{pesos(e.presupuesto_diario)} / día</p>
          </div>
          <p className="mt-0.5 font-mono text-xs break-all text-muted-foreground">{e.nombre}</p>
          <ul className="mt-3 space-y-1">
            {e.conjuntos.map((c) => (
              <li key={c.nombre}>
                <span className="font-medium">{c.nombre}</span> <span className="text-muted-foreground">· {pesos(c.presupuesto_diario)}/día · {c.audiencia}</span>
              </li>
            ))}
          </ul>
          {e.conceptos.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {e.conceptos.map((c) => {
                const mal = c.verificacion.some((h) => h.nivel === "bloquea");
                return (
                  <span key={c.titular} title={mal ? c.verificacion.map((h) => h.regla).join(" · ") : c.angulo} className={cn("inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs", mal ? "bg-risk-soft text-risk" : "bg-muted")}>
                    {mal && <ShieldAlert className="size-3.5" aria-hidden />}
                    {c.titular}
                  </span>
                );
              })}
            </div>
          )}
        </div>
      ))}

      {(plan.palabras_clave.length > 0 || plan.negativas.length > 0) && (
        <div className="grid gap-4 sm:grid-cols-2">
          {plan.palabras_clave.length > 0 && <Lista titulo="Palabras clave (Google)" items={plan.palabras_clave} />}
          {plan.negativas.length > 0 && <Lista titulo="Palabras negativas" items={plan.negativas} />}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        {plan.calendario.map((c) => (
          <div key={c.etapa} className="rounded-xl bg-muted p-4">
            <p className="font-semibold">{c.etapa}</p>
            <p className="mt-1 text-muted-foreground">{c.acciones}</p>
          </div>
        ))}
      </div>

      {plan.supuestos.length > 0 && (
        <div className="text-xs text-muted-foreground">
          <p className="font-semibold">Supuestos de la IA</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            {plan.supuestos.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function Dato({ etiqueta, valor, nota }: { etiqueta: string; valor: string; nota?: string }) {
  return (
    <div className="rounded-xl bg-muted p-4">
      <p className="text-xs text-muted-foreground">{etiqueta}</p>
      <p className="mt-1 font-semibold">{valor || "—"}</p>
      {nota && <p className="text-xs text-muted-foreground">{nota}</p>}
    </div>
  );
}

function Lista({ titulo, items }: { titulo: string; items: string[] }) {
  return (
    <div>
      <p className="font-semibold">{titulo}</p>
      <p className="mt-1 text-muted-foreground">{items.join(" · ")}</p>
    </div>
  );
}
