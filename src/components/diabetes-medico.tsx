"use client";

import { useEffect, useState } from "react";
import { Droplet } from "lucide-react";
import { ListaChequeos, PanelGlucemico } from "@/components/diabetes-panel";
import { Badge, Boton, Card, SeccionTitulo } from "@/components/kit";
import {
  actualizarPerfilDiabetes,
  chequeosDe,
  DISPOSITIVOS,
  perfilDiabetes,
  registrarChequeo,
  registrosDiabetes,
  TIPOS,
  TIPOS_INSULINA,
  TRATAMIENTOS,
  type PerfilDiabetes,
  type Registro,
  type RegistroChequeo,
} from "@/lib/diabetes";

const fechaHora = (iso: string) => new Date(iso).toLocaleString("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Control glucémico del paciente en el expediente del médico: indicadores, metas personalizadas y chequeos. */
export function ControlGlucemicoMedico({ pacienteId, medicoId }: { pacienteId: string; medicoId: string }) {
  const [perfil, setPerfil] = useState<PerfilDiabetes | null | undefined>(undefined);
  const [registros, setRegistros] = useState<Registro[]>([]);
  const [chequeos, setChequeos] = useState<RegistroChequeo[]>([]);
  const [ahora, setAhora] = useState(() => Date.now());

  useEffect(() => {
    let vigente = true;
    void Promise.all([perfilDiabetes(pacienteId), registrosDiabetes(pacienteId), chequeosDe(pacienteId)]).then(([p, r, c]) => {
      if (!vigente) return;
      setPerfil(p);
      setRegistros(r);
      setChequeos(c);
      setAhora(Date.now());
    });
    return () => {
      vigente = false;
    };
  }, [pacienteId]);

  if (perfil === undefined) return null;
  if (perfil === null)
    return (
      <section className="mt-10">
        <SeccionTitulo>Control glucémico</SeccionTitulo>
        <Card className="text-sm text-muted-foreground">Este paciente no ha activado el programa de diabetes (incluido en los planes Control de peso y diabetes, y Salud integral).</Card>
      </section>
    );

  const eventos = registros.filter((r) => r.tipo !== "glucosa").slice(0, 12);
  return (
    <section className="mt-10 space-y-6">
      <div>
        <SeccionTitulo>Control glucémico</SeccionTitulo>
        <Card className="flex flex-wrap items-center gap-3 text-sm">
          <Droplet className="size-5 text-primary" aria-hidden />
          <span className="font-semibold">{TIPOS[perfil.tipo]}</span>
          {perfil.diagnostico && <span className="text-muted-foreground">desde {perfil.diagnostico}</span>}
          <span className="text-muted-foreground">· {DISPOSITIVOS[perfil.dispositivo]}</span>
          <span className="flex flex-wrap gap-1.5">
            {perfil.tratamientos.map((t) => (
              <Badge key={t}>{TRATAMIENTOS[t] ?? t}</Badge>
            ))}
          </span>
        </Card>
      </div>
      <PanelGlucemico registros={registros} perfil={perfil} ahora={ahora} />
      <div className="grid gap-6 lg:grid-cols-2">
        <EditorMetas
          perfil={perfil}
          alGuardar={async (cambios) => {
            await actualizarPerfilDiabetes(pacienteId, { ...cambios, metas_por: medicoId });
            setPerfil(await perfilDiabetes(pacienteId));
          }}
        />
        <Card className="p-0">
          <p className="px-5 pt-5 font-semibold">Insulina, carbohidratos, cetonas e hipoglucemias</p>
          {eventos.length === 0 ? (
            <p className="px-5 py-4 text-sm text-muted-foreground">Sin registros en los últimos 90 días.</p>
          ) : (
            <div className="mt-2 max-h-80 divide-y overflow-y-auto">
              {eventos.map((r) => (
                <div key={r.id} className="flex items-center gap-3 px-5 py-2 text-sm">
                  <Badge tone={r.tipo === "hipoglucemia" ? "risk" : r.tipo === "cetonas" && r.valor >= 0.6 ? "warn" : "neutral"}>{r.tipo}</Badge>
                  <span className="font-semibold tabular-nums">{r.valor}</span>
                  <span className="flex-1 truncate text-muted-foreground">{r.tipo === "insulina" ? TIPOS_INSULINA[r.detalle] ?? r.detalle : r.detalle}</span>
                  <span className="text-xs text-muted-foreground">{fechaHora(r.fecha)}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
      <ListaChequeos
        titulo="Chequeos del plan de cuidado"
        perfil={perfil}
        registros={chequeos}
        alRegistrar={async (clave, fecha, resultado) => {
          await registrarChequeo(pacienteId, clave, fecha, resultado);
          setChequeos(await chequeosDe(pacienteId));
        }}
      />
    </section>
  );
}

function EditorMetas({ perfil, alGuardar }: { perfil: PerfilDiabetes; alGuardar: (c: Partial<PerfilDiabetes>) => Promise<void> }) {
  const [f, setF] = useState({ meta_min: perfil.meta_min, meta_max: perfil.meta_max, meta_ayuno_max: perfil.meta_ayuno_max, meta_post_max: perfil.meta_post_max, meta_hba1c: perfil.meta_hba1c, metas_nota: perfil.metas_nota });
  const [estado, setEstado] = useState<string | null>(null);
  const campos: [keyof typeof f, string, number, number, number][] = [
    ["meta_min", "Rango: mínimo (mg/dL)", 54, 120, 1],
    ["meta_max", "Rango: máximo (mg/dL)", 120, 250, 1],
    ["meta_ayuno_max", "Ayuno: máximo (mg/dL)", 90, 200, 1],
    ["meta_post_max", "Posprandial: máximo (mg/dL)", 120, 250, 1],
    ["meta_hba1c", "HbA1c meta (%)", 5, 9, 0.1],
  ];
  return (
    <Card>
      <p className="font-semibold">Metas del paciente</p>
      <p className="text-xs text-muted-foreground">Individualiza según edad, riesgo de hipoglucemia y comorbilidades (ADA: HbA1c &lt;7% para la mayoría; &lt;8% en adultos mayores o con hipoglucemias).</p>
      <form
        className="mt-4 grid grid-cols-2 gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setEstado(null);
          try {
            await alGuardar({ ...f, meta_hba1c: Number(f.meta_hba1c) });
            setEstado("Metas actualizadas; el paciente ya las ve.");
          } catch {
            setEstado("No se pudieron guardar (revisa los rangos).");
          }
        }}
      >
        {campos.map(([k, etiqueta, min, max, paso]) => (
          <label key={k} className="text-xs">
            {etiqueta}
            <input type="number" min={min} max={max} step={paso} required value={f[k] as number} onChange={(e) => setF({ ...f, [k]: Number(e.target.value) })} className="mt-1 block h-9 w-full rounded-lg border border-input bg-card px-2 tabular-nums" />
          </label>
        ))}
        <label className="col-span-2 text-xs">
          Nota para el paciente (opcional)
          <input maxLength={300} value={f.metas_nota} onChange={(e) => setF({ ...f, metas_nota: e.target.value })} placeholder="Ej. meta más flexible mientras ajustamos insulina" className="mt-1 block h-9 w-full rounded-lg border border-input bg-card px-2" />
        </label>
        <div className="col-span-2 flex items-center gap-3">
          <Boton type="submit" className="h-9">
            Guardar metas
          </Boton>
          {estado && <span className="text-xs text-muted-foreground">{estado}</span>}
        </div>
      </form>
    </Card>
  );
}
