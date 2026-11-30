"use client";

import { Plus, X } from "lucide-react";
import { visible, type Pregunta, type Seccion } from "@/data/historia-clinica";
import { cn } from "@/lib/utils";

type Valores = Record<string, unknown>;
const campo = "mt-1.5 block w-full rounded-xl border border-input bg-card px-3 py-2.5 text-sm disabled:opacity-70";
type SiNo = { respuesta?: "si" | "no"; detalle?: string };
type Region = { estado?: string; detalle?: string };

function Pastilla({ activo, children, onClick, disabled }: { activo: boolean; children: React.ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={activo}
      onClick={onClick}
      className={cn("min-h-9 rounded-full border px-3.5 py-1.5 text-left text-sm transition-colors disabled:cursor-default", activo ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted")}
    >
      {children}
    </button>
  );
}

export function CampoPregunta({ p, valor, onChange, soloLectura }: { p: Pregunta; valor: unknown; onChange: (v: unknown) => void; soloLectura?: boolean }) {
  const titulo = (
    <span className="block font-medium">
      {p.texto}
      {p.requerida && !soloLectura && <span className="text-primary"> *</span>}
      {p.ayuda && <span className="mt-0.5 block text-xs font-normal text-muted-foreground">{p.ayuda}</span>}
    </span>
  );
  switch (p.tipo) {
    case "texto":
    case "numero":
    case "fecha":
      return (
        <label className="block text-sm">
          {titulo}
          <span className="flex items-center gap-2">
            <input
              disabled={soloLectura}
              type={p.tipo === "texto" ? "text" : p.tipo === "numero" ? "number" : "date"}
              step={p.tipo === "numero" ? "any" : undefined}
              inputMode={p.tipo === "numero" ? "decimal" : undefined}
              className={cn(campo, p.tipo !== "texto" && "max-w-48")}
              value={(valor as string | number | undefined) ?? ""}
              onChange={(e) => onChange(p.tipo === "numero" ? (e.target.value === "" ? "" : Number(e.target.value)) : e.target.value)}
            />
            {p.unidad && <span className="mt-1.5 text-sm text-muted-foreground">{p.unidad}</span>}
          </span>
        </label>
      );
    case "parrafo":
      return (
        <label className="block text-sm">
          {titulo}
          <textarea disabled={soloLectura} rows={3} className={campo} value={(valor as string) ?? ""} onChange={(e) => onChange(e.target.value)} />
        </label>
      );
    case "opcion":
      return (
        <fieldset className="text-sm">
          <legend>{titulo}</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {p.opciones!.map((o) => (
              <Pastilla key={o} disabled={soloLectura} activo={valor === o} onClick={() => onChange(valor === o ? "" : o)}>
                {o}
              </Pastilla>
            ))}
          </div>
        </fieldset>
      );
    case "multiple": {
      const sel = (valor as string[]) ?? [];
      return (
        <fieldset className="text-sm">
          <legend>{titulo}</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {p.opciones!.map((o) => (
              <Pastilla
                key={o}
                disabled={soloLectura}
                activo={sel.includes(o)}
                onClick={() => {
                  if (o === "Ninguno") return onChange(sel.includes(o) ? [] : [o]);
                  const sin = sel.filter((x) => x !== "Ninguno");
                  onChange(sin.includes(o) ? sin.filter((x) => x !== o) : [...sin, o]);
                }}
              >
                {o}
              </Pastilla>
            ))}
          </div>
        </fieldset>
      );
    }
    case "si_no":
    case "region": {
      const v = (valor as SiNo & Region) ?? {};
      const opciones = p.tipo === "si_no" ? [["si", "Sí"], ["no", "No"]] : [["Normal", "Normal"], ["Anormal", "Anormal"], ["No explorado", "No explorado"]];
      const actual = p.tipo === "si_no" ? v.respuesta : v.estado;
      const conDetalle = p.tipo === "si_no" ? v.respuesta === "si" : v.estado === "Anormal";
      const poner = (x: string) => onChange(p.tipo === "si_no" ? { ...v, respuesta: x } : { ...v, estado: x });
      return (
        <fieldset className="text-sm">
          <legend>{titulo}</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {opciones.map(([id, texto]) => (
              <Pastilla key={id} disabled={soloLectura} activo={actual === id} onClick={() => poner(id)}>
                {texto}
              </Pastilla>
            ))}
          </div>
          {conDetalle && <input disabled={soloLectura} className={campo} placeholder={p.tipo === "si_no" ? "¿Cuál? Cuéntanos más" : "Hallazgos"} value={v.detalle ?? ""} onChange={(e) => onChange({ ...v, detalle: e.target.value })} />}
        </fieldset>
      );
    }
    case "matriz": {
      const m = (valor as Record<string, string[]>) ?? {};
      return (
        <fieldset className="text-sm">
          <legend>{titulo}</legend>
          <div className="mt-2 divide-y rounded-xl border">
            {p.filas!.map((f) => (
              <div key={f} className="flex flex-col gap-2 px-3 py-2.5 md:flex-row md:items-center">
                <span className="md:w-64 md:shrink-0">{f}</span>
                <div className="flex flex-wrap gap-1.5">
                  {p.opciones!.map((o) => {
                    const sel = m[f] ?? [];
                    return (
                      <Pastilla key={o} disabled={soloLectura} activo={sel.includes(o)} onClick={() => onChange({ ...m, [f]: sel.includes(o) ? sel.filter((x) => x !== o) : [...sel, o] })}>
                        {o}
                      </Pastilla>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </fieldset>
      );
    }
    case "lista": {
      const filas = (valor as Record<string, string | number>[]) ?? [];
      const vacia = Object.fromEntries(p.campos!.map((c) => [c.id, ""]));
      const lista = filas.length ? filas : soloLectura ? [] : [vacia];
      return (
        <fieldset className="text-sm">
          <legend>{titulo}</legend>
          {soloLectura && !filas.length && <p className="mt-1 text-muted-foreground">—</p>}
          <div className="mt-1 space-y-2">
            {lista.map((fila, i) => (
              <div key={i} className="flex flex-wrap items-end gap-2">
                {p.campos!.map((c) => (
                  <label key={c.id} className={cn("text-xs text-muted-foreground", c.tipo === "numero" ? "w-24" : "min-w-36 flex-1")}>
                    {c.texto}
                    <input
                      disabled={soloLectura}
                      type={c.tipo === "numero" ? "number" : "text"}
                      className={cn(campo, "mt-1 text-foreground")}
                      value={fila[c.id] ?? ""}
                      onChange={(e) => onChange(lista.map((x, j) => (j === i ? { ...x, [c.id]: c.tipo === "numero" && e.target.value !== "" ? Number(e.target.value) : e.target.value } : x)))}
                    />
                  </label>
                ))}
                {!soloLectura && (
                  <button type="button" aria-label="Quitar" className="mb-2.5 text-muted-foreground hover:text-risk" onClick={() => onChange(lista.filter((_, j) => j !== i))}>
                    <X className="size-4" aria-hidden />
                  </button>
                )}
              </div>
            ))}
          </div>
          {!soloLectura && (
            <button type="button" className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-primary" onClick={() => onChange([...lista, vacia])}>
              <Plus className="size-3.5" aria-hidden /> Agregar otro
            </button>
          )}
        </fieldset>
      );
    }
  }
}

/** Todas las preguntas visibles de una sección. */
export function SeccionHistoria({ seccion, valores, onChange, soloLectura }: { seccion: Seccion; valores: Valores; onChange: (v: Valores) => void; soloLectura?: boolean }) {
  return (
    <div className="space-y-6">
      {seccion.preguntas
        .filter((p) => visible(p, valores))
        .map((p) => (
          <CampoPregunta key={p.id} p={p} valor={valores[p.id]} soloLectura={soloLectura} onChange={(v) => onChange({ ...valores, [p.id]: v })} />
        ))}
    </div>
  );
}

/** Texto plano de una respuesta (para la versión impresa y resúmenes). */
export function textoRespuesta(p: Pregunta, v: unknown): string {
  if (v === undefined || v === null || v === "") return "—";
  if (p.tipo === "multiple") return (v as string[]).join(", ") || "—";
  if (p.tipo === "si_no") {
    const x = v as SiNo;
    return x.respuesta === "si" ? `Sí${x.detalle ? `: ${x.detalle}` : ""}` : x.respuesta === "no" ? "No" : "—";
  }
  if (p.tipo === "region") {
    const x = v as Region;
    return x.estado ? `${x.estado}${x.detalle ? `: ${x.detalle}` : ""}` : "—";
  }
  if (p.tipo === "matriz") {
    const m = v as Record<string, string[]>;
    const filas = Object.entries(m).filter(([, x]) => x.length);
    return filas.length ? filas.map(([f, x]) => `${f} (${x.join(", ")})`).join("; ") : "Negados";
  }
  if (p.tipo === "lista") {
    const filas = (v as Record<string, unknown>[]).filter((f) => Object.values(f).some((x) => x !== "" && x !== undefined));
    return filas.length ? filas.map((f) => p.campos!.map((c) => f[c.id]).filter((x) => x !== "" && x !== undefined).join(" · ")).join("; ") : "—";
  }
  return `${v}${p.unidad ? ` ${p.unidad}` : ""}`;
}
