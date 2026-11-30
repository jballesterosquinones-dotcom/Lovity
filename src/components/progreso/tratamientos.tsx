"use client";

import { useState } from "react";
import { Plus, TriangleAlert } from "lucide-react";
import { Boton, Card, VeredictoBadge } from "@/components/kit";
import { PEPTIDOS } from "@/data/peptidos";
import { USO_PEPTIDOS } from "@/data/uso-peptidos";
import { hoyISO } from "@/lib/calculos";
import { SUPLEMENTOS, type Contexto } from "@/lib/motor";
import { dosisActual, EFECTOS, nuevoId, siguienteZona, ZONAS, type EstadoTratamiento, type Frecuencia, type Intensidad, type Tratamiento } from "@/lib/registro";
import { guardarTratamiento } from "@/lib/store";
import { cn } from "@/lib/utils";

const UNIDADES = ["mg", "mcg", "UI", "ml", "g", "cápsulas", "tabletas", "gotas", "unidades"];
const FRECUENCIAS: { id: Frecuencia; texto: string }[] = [
  { id: "diaria", texto: "Diaria" },
  { id: "semanal", texto: "Semanal" },
  { id: "personalizada", texto: "Cada cierto número de días" },
  { id: "ocasional", texto: "Ocasional" },
];
export const ESTADO: Record<EstadoTratamiento, { texto: string; tono: "ok" | "warn" | "neutral" | "primary" }> = {
  planeado: { texto: "Por empezar", tono: "primary" },
  activo: { texto: "En curso", tono: "ok" },
  pausado: { texto: "En pausa", tono: "warn" },
  terminado: { texto: "Terminado", tono: "neutral" },
};

const INPUT = "h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";

function Campo({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="font-medium">{label}</span>
      <div className="mt-1.5">{children}</div>
    </label>
  );
}

function Segmentos<T extends string>({ opciones, valor, onCambiar, etiqueta }: { opciones: { id: T; texto: string }[]; valor: T; onCambiar: (v: T) => void; etiqueta: string }) {
  return (
    <div role="group" aria-label={etiqueta} className="flex flex-wrap gap-1.5">
      {opciones.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={valor === o.id}
          onClick={() => onCambiar(o.id)}
          className={cn("rounded-lg border px-3 py-2 text-sm font-medium", valor === o.id ? "border-primary bg-primary-soft text-primary" : "bg-surface text-muted-foreground")}
        >
          {o.texto}
        </button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- Agregar

export function AgregarTratamiento({ ctx, inicial, onListo }: { ctx: Contexto; inicial?: { tipo: "peptido" | "suplemento"; ref: string }; onListo: () => void }) {
  const [tipo, setTipo] = useState<"peptido" | "suplemento">(inicial?.tipo ?? "peptido");
  const [ref, setRef] = useState(inicial?.ref ?? "");
  const [estado, setEstado] = useState<"activo" | "planeado">("activo");
  const [inicio, setInicio] = useState(hoyISO());
  const [cantidad, setCantidad] = useState("");
  const [unidad, setUnidad] = useState("mg");
  const [frecuencia, setFrecuencia] = useState<Frecuencia>(inicial?.tipo === "suplemento" ? "diaria" : "semanal");
  const [cadaDias, setCadaDias] = useState("3");
  const [objetivo, setObjetivo] = useState("");
  const [medico, setMedico] = useState<"si" | "no">("si");

  const catalogo = tipo === "peptido" ? PEPTIDOS.map((p) => ({ id: p.id, nombre: p.nombre })) : SUPLEMENTOS.map((s) => ({ id: s.id, nombre: s.nombre }));
  const peptido = tipo === "peptido" ? PEPTIDOS.find((p) => p.id === ref) : undefined;
  const veredicto = peptido?.evaluar(ctx);
  const esquema = peptido ? USO_PEPTIDOS[peptido.id]?.dosis : undefined;
  const nombre = catalogo.find((c) => c.id === ref)?.nombre;
  const pesoActual = ctx.perfil.pesoKg;

  const fechaValida = (f: string) => /^\d{4}-\d{2}-\d{2}$/.test(f);
  const guardar = () => {
    if (!ref || !nombre || !fechaValida(inicio)) return;
    guardarTratamiento({
      id: nuevoId(),
      tipo,
      ref,
      nombre,
      estado,
      inicio,
      frecuencia,
      ...(frecuencia === "personalizada" ? { cadaDias: Math.max(1, Math.round(Number(cadaDias) || 1)) } : {}),
      ...(objetivo.trim() ? { objetivo: objetivo.trim().slice(0, 120) } : {}),
      indicadoPorMedico: medico === "si",
      dosis: cantidad.trim() ? [{ desde: inicio, cantidad: `${cantidad.trim()} ${unidad}` }] : [],
      aplicaciones: [],
      efectos: [],
      pesoInicio: pesoActual,
      creado: new Date().toISOString(),
    });
    onListo();
  };

  return (
    <Card className="space-y-5">
      <h3 className="font-semibold">Registrar un tratamiento</h3>
      <Segmentos
        etiqueta="Tipo"
        opciones={[
          { id: "peptido", texto: "Péptido" },
          { id: "suplemento", texto: "Suplemento" },
        ]}
        valor={tipo}
        onCambiar={(v) => {
          setTipo(v);
          setRef("");
          setFrecuencia(v === "suplemento" ? "diaria" : "semanal");
        }}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo label={tipo === "peptido" ? "¿Cuál péptido?" : "¿Cuál suplemento?"}>
          <select value={ref} onChange={(e) => setRef(e.target.value)} className={INPUT}>
            <option value="">Elige uno</option>
            {catalogo.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
        </Campo>
        <Campo label="¿Ya lo usas?">
          <Segmentos
            etiqueta="Estado"
            opciones={[
              { id: "activo", texto: "Ya lo uso" },
              { id: "planeado", texto: "Voy a empezar" },
            ]}
            valor={estado}
            onCambiar={setEstado}
          />
        </Campo>
      </div>

      {veredicto && veredicto.veredicto !== "recomendado" && (
        <div className="flex gap-3 rounded-xl border border-warn/25 bg-warn-soft px-4 py-3 text-sm text-warn">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <div>
            <p className="flex flex-wrap items-center gap-2 font-semibold">
              Para ti: <VeredictoBadge veredicto={veredicto.veredicto} />
            </p>
            <p className="mt-1 leading-relaxed">{veredicto.motivo} Registrarlo aquí no significa que lo recomendemos: te ayuda a darle seguimiento con tu médico.</p>
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <Campo label={estado === "activo" ? "¿Desde cuándo?" : "¿Cuándo empiezas?"}>
          <input type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} className={INPUT} />
        </Campo>
        <Campo label={estado === "activo" ? "Dosis actual" : "Dosis inicial"}>
          <div className="flex gap-2">
            <input inputMode="decimal" value={cantidad} onChange={(e) => setCantidad(e.target.value)} placeholder="0.25" className={INPUT} />
            <select value={unidad} onChange={(e) => setUnidad(e.target.value)} className={cn(INPUT, "w-28")} aria-label="Unidad">
              {UNIDADES.map((u) => (
                <option key={u}>{u}</option>
              ))}
            </select>
          </div>
        </Campo>
        <Campo label="Frecuencia">
          <select value={frecuencia} onChange={(e) => setFrecuencia(e.target.value as Frecuencia)} className={INPUT}>
            {FRECUENCIAS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.texto}
              </option>
            ))}
          </select>
        </Campo>
      </div>
      {frecuencia === "personalizada" && (
        <Campo label="¿Cada cuántos días?">
          <input inputMode="numeric" value={cadaDias} onChange={(e) => setCadaDias(e.target.value)} className={cn(INPUT, "max-w-32")} />
        </Campo>
      )}
      <Campo label="¿Qué esperas mejorar? (opcional)">
        <input value={objetivo} maxLength={120} onChange={(e) => setObjetivo(e.target.value)} placeholder="Bajar de peso, dolor de rodilla, dormir mejor…" className={INPUT} />
      </Campo>

      {esquema && esquema.length > 0 && (
        <p className="rounded-xl bg-muted/60 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
          Esquema de la etiqueta oficial: {esquema.map((e) => `${e.etapa}: ${e.detalle}`).join(" · ")}. La dosis siempre la define tu médico.
        </p>
      )}

      <Campo label="¿Te lo indicó un médico?">
        <Segmentos
          etiqueta="Indicado por médico"
          opciones={[
            { id: "si", texto: "Sí" },
            { id: "no", texto: "No" },
          ]}
          valor={medico}
          onCambiar={setMedico}
        />
      </Campo>
      {medico === "no" && (
        <p className="text-sm text-warn">Te recomendamos usarlo solo con supervisión médica: tu médico puede ajustar la dosis y vigilar efectos.</p>
      )}

      <div className="flex justify-end gap-2">
        <Boton variant="secondary" onClick={onListo}>
          Cancelar
        </Boton>
        <Boton onClick={guardar} disabled={!ref}>
          Guardar
        </Boton>
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------- Formularios (los usa la tarjeta y la página de seguimiento)

export function FormAplicacion({ t, onListo }: { t: Tratamiento; onListo: () => void }) {
  const [fecha, setFecha] = useState(hoyISO());
  const [cantidad, setCantidad] = useState(dosisActual(t));
  const [zona, setZona] = useState(siguienteZona(t));
  return (
    <div className="grid gap-4 rounded-xl border p-4 sm:grid-cols-4 sm:items-end">
      <Campo label="Fecha">
        <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className={INPUT} />
      </Campo>
      <Campo label="Dosis">
        <input value={cantidad} onChange={(e) => setCantidad(e.target.value)} className={INPUT} />
      </Campo>
      {t.tipo === "peptido" ? (
        <Campo label="Zona">
          <select value={zona} onChange={(e) => setZona(e.target.value)} className={INPUT}>
            {ZONAS.map((z) => (
              <option key={z}>{z}</option>
            ))}
          </select>
        </Campo>
      ) : (
        <span />
      )}
      <Boton
        disabled={!/^\d{4}-\d{2}-\d{2}$/.test(fecha)}
        onClick={() => {
          guardarTratamiento({ ...t, aplicaciones: [...t.aplicaciones, { fecha, cantidad, zona: t.tipo === "peptido" ? zona : undefined }].sort((a, b) => a.fecha.localeCompare(b.fecha)) });
          onListo();
        }}
      >
        <Plus className="size-4" aria-hidden /> Guardar
      </Boton>
    </div>
  );
}

export function FormDosis({ t, onListo }: { t: Tratamiento; onListo: () => void }) {
  const [desde, setDesde] = useState(hoyISO());
  const [cantidad, setCantidad] = useState("");
  return (
    <div className="grid gap-4 rounded-xl border p-4 sm:grid-cols-3 sm:items-end">
      <Campo label="Nueva dosis (con unidad)">
        <input value={cantidad} onChange={(e) => setCantidad(e.target.value)} placeholder="0.5 mg" className={INPUT} />
      </Campo>
      <Campo label="Desde">
        <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} className={INPUT} />
      </Campo>
      <Boton
        disabled={!cantidad.trim()}
        onClick={() => {
          guardarTratamiento({ ...t, dosis: [...t.dosis, { desde, cantidad: cantidad.trim() }].sort((a, b) => a.desde.localeCompare(b.desde)) });
          onListo();
        }}
      >
        Guardar
      </Boton>
    </div>
  );
}

export function FormEfectos({ t, onListo }: { t: Tratamiento; onListo: () => void }) {
  const [lista, setLista] = useState<string[]>([]);
  const [intensidad, setIntensidad] = useState<Intensidad>("leve");
  const [nota, setNota] = useState("");
  return (
    <div className="space-y-4 rounded-xl border p-4">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Efectos">
        {EFECTOS.map((e) => {
          const activo = lista.includes(e);
          return (
            <button
              key={e}
              type="button"
              aria-pressed={activo}
              onClick={() => setLista(activo ? lista.filter((x) => x !== e) : [...lista, e])}
              className={cn("rounded-full border px-3 py-1.5 text-xs font-medium", activo ? "border-primary bg-primary-soft text-primary" : "bg-surface text-muted-foreground")}
            >
              {e}
            </button>
          );
        })}
      </div>
      <Segmentos
        etiqueta="Intensidad"
        opciones={[
          { id: "leve", texto: "Leve" },
          { id: "moderado", texto: "Moderado" },
          { id: "fuerte", texto: "Fuerte" },
        ]}
        valor={intensidad}
        onCambiar={setIntensidad}
      />
      <Campo label="Nota (opcional)">
        <input value={nota} maxLength={200} onChange={(e) => setNota(e.target.value)} className={INPUT} />
      </Campo>
      <div className="flex justify-end">
        <Boton
          disabled={!lista.length}
          onClick={() => {
            guardarTratamiento({ ...t, efectos: [...t.efectos, { fecha: hoyISO(), lista, intensidad, nota: nota.trim() || undefined }] });
            onListo();
          }}
        >
          Guardar
        </Boton>
      </div>
    </div>
  );
}

const PUNTAJES = ["Peor", "Igual o poco", "Algo mejor", "Mejor", "Mucho mejor"];

/** Registro de avance: cómo va lo que la persona esperaba mejorar, de 1 a 5, con nota. */
export function FormAvance({ t, onListo }: { t: Tratamiento; onListo: () => void }) {
  const [puntaje, setPuntaje] = useState(0);
  const [nota, setNota] = useState("");
  return (
    <div className="space-y-4 rounded-xl border p-4">
      <p className="text-sm font-medium">{t.objetivo ? `¿Cómo va "${t.objetivo}"?` : "¿Cómo va lo que esperabas mejorar?"}</p>
      <div role="group" aria-label="Avance" className="grid grid-cols-5 gap-1.5">
        {PUNTAJES.map((texto, i) => (
          <button
            key={texto}
            type="button"
            aria-pressed={puntaje === i + 1}
            onClick={() => setPuntaje(i + 1)}
            className={cn("rounded-lg border px-1 py-2 text-xs font-medium", puntaje === i + 1 ? "border-primary bg-primary text-primary-foreground" : "bg-surface text-muted-foreground")}
          >
            {i + 1}
            <span className="mt-0.5 block text-[10px] leading-tight font-normal">{texto}</span>
          </button>
        ))}
      </div>
      <Campo label="Nota (opcional)">
        <input value={nota} maxLength={200} onChange={(e) => setNota(e.target.value)} placeholder="Menos dolor al subir escaleras, menos antojos…" className={INPUT} />
      </Campo>
      <div className="flex justify-end">
        <Boton
          disabled={!puntaje}
          onClick={() => {
            guardarTratamiento({ ...t, avances: [...(t.avances ?? []), { fecha: hoyISO(), puntaje, nota: nota.trim() || undefined }] });
            onListo();
          }}
        >
          Guardar
        </Boton>
      </div>
    </div>
  );
}
