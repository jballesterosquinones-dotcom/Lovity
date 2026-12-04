"use client";

import { useEffect, useState } from "react";
import { Droplets, Salad } from "lucide-react";
import { Badge, Card } from "@/components/kit";
import { MenusEjemplo } from "@/components/menus-ejemplo";
import { GRUPOS_SMAE, porcentajes, TIEMPOS_COMIDA, totalesEquivalentes, type Dieta } from "@/data/nutricion-clinica";
import { miDieta, misMedicos } from "@/lib/clinica";
import { cn } from "@/lib/utils";

/** Plan de alimentación tal como lo ve el paciente (y el especialista, en modo de solo lectura). */
export function VistaDieta({ d, autor, compacta = false }: { d: Dieta; autor?: string; compacta?: boolean }) {
  const t = totalesEquivalentes(d.equivalentes);
  const kcal = d.kcal ?? (t.kcal || null);
  const p = d.proteina_g ?? (t.proteina || null);
  const hc = d.carbohidratos_g ?? (t.carbohidratos || null);
  const g = d.grasa_g ?? (t.grasa || null);
  const pct = p && hc && g ? porcentajes(Number(p), Number(hc), Number(g)) : null;
  const grupos = GRUPOS_SMAE.filter((gr) => TIEMPOS_COMIDA.some((ti) => Number(d.equivalentes[ti.id]?.[gr.id] ?? 0) > 0));
  const tiempos = TIEMPOS_COMIDA.filter((ti) => GRUPOS_SMAE.some((gr) => Number(d.equivalentes[ti.id]?.[gr.id] ?? 0) > 0));

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-xs font-semibold tracking-[0.12em] text-primary uppercase">
            <Salad className="size-4" aria-hidden /> Plan de alimentación
          </p>
          <p className="mt-1 font-heading text-2xl font-medium">{d.nombre}</p>
          <p className="text-sm text-muted-foreground">
            {d.objetivo ? `${d.objetivo} · ` : ""}
            {d.comidas} comidas al día{autor ? ` · Hecho por ${autor}` : ""}
          </p>
        </div>
        {kcal && (
          <div className="text-right">
            <p className="font-heading text-3xl font-medium tabular-nums">{kcal.toLocaleString("es-MX")}</p>
            <p className="text-xs text-muted-foreground">kcal al día</p>
          </div>
        )}
      </div>

      {(p || hc || g) && (
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          {[
            ["Proteína", p, pct?.proteina],
            ["Carbohidratos", hc, pct?.carbohidratos],
            ["Grasas", g, pct?.grasa],
          ].map(([n, v, pc]) => (
            <div key={n as string} className="rounded-xl bg-muted/60 p-3">
              <p className="text-xs text-muted-foreground">{n}</p>
              <p className="font-semibold tabular-nums">{v ? `${Math.round(Number(v))} g` : "—"}</p>
              {pc !== undefined && <p className="text-[11px] text-muted-foreground">{pc}% de la energía</p>}
            </div>
          ))}
        </div>
      )}

      {(d.patron.length > 0 || d.priorizar.length > 0 || d.evitar.length > 0) && (
        <div className="mt-5 space-y-3 text-sm">
          {d.patron.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs font-semibold text-muted-foreground">Estilo:</span>
              {d.patron.map((x) => (
                <Badge key={x} tone="primary">{x}</Badge>
              ))}
            </div>
          )}
          {d.priorizar.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs font-semibold text-muted-foreground">Prioriza:</span>
              {d.priorizar.map((x) => (
                <Badge key={x} tone="ok">{x}</Badge>
              ))}
            </div>
          )}
          {d.evitar.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs font-semibold text-muted-foreground">Evita:</span>
              {d.evitar.map((x) => (
                <Badge key={x} tone="risk">{x}</Badge>
              ))}
            </div>
          )}
        </div>
      )}

      {!compacta && grupos.length > 0 && (
        <div className="mt-5 overflow-x-auto">
          <p className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Porciones (equivalentes) por comida</p>
          <table className="w-full min-w-[520px] text-sm tabular-nums">
            <thead>
              <tr className="text-left text-xs text-muted-foreground">
                <th className="py-2 pr-2 font-medium">Grupo</th>
                {tiempos.map((ti) => (
                  <th key={ti.id} className="px-2 py-2 text-center font-medium">
                    {ti.nombre}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {grupos.map((gr) => (
                <tr key={gr.id}>
                  <td className="py-2 pr-2">
                    <span className="font-medium">{gr.nombre}</span>
                    <span className="block text-[11px] text-muted-foreground">1 = {gr.ejemplo}</span>
                  </td>
                  {tiempos.map((ti) => {
                    const n = Number(d.equivalentes[ti.id]?.[gr.id] ?? 0);
                    return (
                      <td key={ti.id} className={cn("px-2 py-2 text-center", n ? "font-semibold" : "text-muted-foreground")}>
                        {n || "—"}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!compacta && (d.menus?.length ?? 0) > 0 && (
        <div className="mt-6">
          <MenusEjemplo menus={d.menus} equivalentes={d.equivalentes} comidas={d.comidas} />
        </div>
      )}

      {d.indicaciones && <Recomendaciones texto={d.indicaciones} />}
      {d.hidratacion && (
        <p className="mt-3 flex items-center gap-2 text-sm">
          <Droplets className="size-4 text-primary" aria-hidden /> {d.hidratacion}
        </p>
      )}
    </Card>
  );
}

/** Plan activo del paciente con sesión; si no tiene, no muestra nada. */
export function PlanAlimentacionPaciente({ nombreDe, compacta = false }: { nombreDe?: (id: string) => string; compacta?: boolean }) {
  const [dieta, setDieta] = useState<Dieta | null | undefined>(undefined);
  const [autor, setAutor] = useState<string | undefined>(undefined);
  useEffect(() => {
    let vigente = true;
    void miDieta()
      .then(async (d) => {
        if (!vigente) return;
        setDieta(d);
        if (d && !nombreDe) {
          const m = (await misMedicos().catch(() => [])).find((x) => x.medico_id === d.medico_id);
          if (vigente) setAutor(m?.nombre);
        }
      })
      .catch(() => vigente && setDieta(null));
    return () => {
      vigente = false;
    };
  }, [nombreDe]);
  if (!dieta) return null;
  return (
    <div className="mb-10">
      <VistaDieta d={dieta} autor={nombreDe ? nombreDe(dieta.medico_id) : autor} compacta={compacta} />
    </div>
  );
}

/** Recomendaciones del especialista: en viñetas si vienen una por renglón; si no, como texto. */
function Recomendaciones({ texto }: { texto: string }) {
  const lineas = texto.split("\n").map((l) => l.trim()).filter(Boolean);
  const vinetas = lineas.length > 1 && lineas.every((l) => /^[•\-*·]/.test(l));
  return (
    <div className="mt-6">
      <p className="mb-2 text-sm font-semibold">Recomendaciones</p>
      {vinetas ? (
        <ul className="space-y-2 rounded-2xl border bg-muted/30 p-4 text-sm leading-relaxed">
          {lineas.map((l, i) => (
            <li key={i} className="flex gap-2.5">
              <span className="mt-[7px] size-1.5 shrink-0 rounded-full bg-primary" aria-hidden />
              <span>{l.replace(/^[•\-*·]\s*/, "")}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="whitespace-pre-wrap rounded-2xl border bg-muted/30 px-4 py-3 text-sm leading-relaxed">{texto}</p>
      )}
    </div>
  );
}
