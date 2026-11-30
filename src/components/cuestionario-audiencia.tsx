"use client";

import { ShieldCheck } from "lucide-react";
import { OPCIONES_AUDIENCIA, TIPOS_PIEZA, type Audiencia, type TipoPieza } from "@/lib/marketing-datos";
import { cn } from "@/lib/utils";

const CAMPO = "mt-1 h-10 w-full rounded-xl border border-input bg-card px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";
const alternar = <T,>(lista: T[], x: T) => (lista.includes(x) ? lista.filter((y) => y !== x) : [...lista, x]);

/**
 * Cuestionario del público de una campaña: demografía, nivel socioeconómico, estilo de vida, intereses, motivaciones
 * de salud, barreras, zonas y tono. La IA lo usa para el plan, los textos y las imágenes.
 */
export function CuestionarioAudiencia({ valor: a, alCambiar }: { valor: Audiencia; alCambiar: (a: Audiencia) => void }) {
  const poner = <K extends keyof Audiencia>(k: K, v: Audiencia[K]) => alCambiar({ ...a, [k]: v });

  return (
    <div className="space-y-6 text-sm">
      <Bloque titulo="1. ¿Quiénes son?">
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="font-medium">
            Edad desde
            <input className={CAMPO} type="number" min={18} max={80} value={a.edad[0]} onChange={(e) => poner("edad", [Number(e.target.value), a.edad[1]])} onBlur={() => poner("edad", [Math.min(80, Math.max(18, a.edad[0] || 18)), Math.max(a.edad[1], Math.max(18, a.edad[0] || 18))])} />
          </label>
          <label className="font-medium">
            Hasta
            <input className={CAMPO} type="number" min={18} max={80} value={a.edad[1]} onChange={(e) => poner("edad", [a.edad[0], Number(e.target.value)])} onBlur={() => poner("edad", [a.edad[0], Math.min(80, Math.max(a.edad[0], a.edad[1] || 65))])} />
          </label>
          <label className="font-medium">
            Género
            <select className={CAMPO} value={a.genero} onChange={(e) => poner("genero", e.target.value as Audiencia["genero"])}>
              <option value="todos">Mujeres y hombres</option>
              <option value="mujeres">Mujeres</option>
              <option value="hombres">Hombres</option>
            </select>
          </label>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">Solo mayores de 18 años: la publicidad de servicios de salud no puede dirigirse a menores.</p>
      </Bloque>

      <Bloque titulo="2. Nivel socioeconómico y estilo de vida">
        <Opciones etiqueta="Nivel socioeconómico (AMAI)" opciones={OPCIONES_AUDIENCIA.nse} elegidas={a.nse} alElegir={(x) => poner("nse", alternar(a.nse, x))} />
        <Opciones etiqueta="Ocupación y estilo de vida" opciones={OPCIONES_AUDIENCIA.estilo} elegidas={a.estilo} alElegir={(x) => poner("estilo", alternar(a.estilo, x))} />
        <Opciones etiqueta="Intereses" opciones={OPCIONES_AUDIENCIA.intereses} elegidas={a.intereses} alElegir={(x) => poner("intereses", alternar(a.intereses, x))} />
      </Bloque>

      <Bloque titulo="3. Salud y motivación">
        <Opciones etiqueta="¿Qué buscan?" opciones={OPCIONES_AUDIENCIA.motivacion} elegidas={a.motivacion} alElegir={(x) => poner("motivacion", alternar(a.motivacion, x))} />
        <Opciones etiqueta="¿En qué momento están?" opciones={OPCIONES_AUDIENCIA.etapa} elegidas={a.etapa ? [a.etapa] : []} alElegir={(x) => poner("etapa", a.etapa === x ? "" : x)} />
        <Opciones etiqueta="¿Qué les frena?" opciones={OPCIONES_AUDIENCIA.barreras} elegidas={a.barreras} alElegir={(x) => poner("barreras", alternar(a.barreras, x))} />
        <p className="flex items-start gap-2 rounded-xl bg-muted p-3 text-xs text-muted-foreground">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          Estas respuestas solo orientan el mensaje y la imagen. Nunca se usan para segmentar en Meta, Google o TikTok: las redes lo prohíben y la ley protege los datos de salud.
        </p>
      </Bloque>

      <Bloque titulo="4. Ubicación">
        <label className="block font-medium">
          Colonias, municipios o zonas (además de las ciudades de la campaña)
          <input className={CAMPO} maxLength={200} value={a.zonas} onChange={(e) => poner("zonas", e.target.value)} placeholder="Ej. Polanco, Lomas, Santa Fe, Interlomas" />
        </label>
      </Bloque>

      <Bloque titulo="5. Mensaje y formatos">
        <Opciones etiqueta="Tono" opciones={OPCIONES_AUDIENCIA.tono} elegidas={[a.tono]} alElegir={(x) => poner("tono", x)} />
        <Opciones etiqueta="Formatos que quieres" opciones={Object.values(TIPOS_PIEZA)} elegidas={a.formatos.map((f) => TIPOS_PIEZA[f])} alElegir={(x) => poner("formatos", alternar(a.formatos, (Object.keys(TIPOS_PIEZA) as TipoPieza[]).find((k) => TIPOS_PIEZA[k] === x)!))} />
        <label className="block font-medium">
          Algo más que deba saber la IA (opcional)
          <textarea className={cn(CAMPO, "h-20 py-2")} maxLength={500} value={a.notas} onChange={(e) => poner("notas", e.target.value)} placeholder="Ej. lanzamiento antes de diciembre; destacar consultas por video sin salir de la oficina" />
        </label>
      </Bloque>
    </div>
  );
}

function Bloque({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-4">
      <legend className="mb-3 font-heading text-lg font-medium">{titulo}</legend>
      {children}
    </fieldset>
  );
}

function Opciones({ etiqueta, opciones, elegidas, alElegir }: { etiqueta: string; opciones: readonly string[]; elegidas: string[]; alElegir: (x: string) => void }) {
  return (
    <div>
      <p className="font-medium">{etiqueta}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {opciones.map((o) => (
          <button key={o} type="button" aria-pressed={elegidas.includes(o)} onClick={() => alElegir(o)} className={cn("rounded-full border px-3 py-1.5 text-sm", elegidas.includes(o) ? "border-primary bg-primary-soft text-primary" : "bg-card hover:bg-muted")}>
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}
