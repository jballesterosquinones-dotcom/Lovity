"use client";

import { useRef, useState } from "react";
import { ChevronDown, FileUp, LoaderCircle, ShieldCheck } from "lucide-react";
import { Badge, Boton, Card } from "@/components/kit";
import { parseNumero } from "@/lib/calculos";
import { guardarEscaneo, leerReporte, type Escaneo } from "@/lib/composicion";
import {
  claveSegmento,
  COLUMNAS_SEGMENTO,
  estadoDe,
  estadoSegmento,
  GRUPOS,
  hallazgos,
  INDICADOR,
  INDICADORES,
  rangoDe,
  SEGMENTOS,
  type DatosInBody,
  type Estado,
  type Sexo,
} from "@/lib/inbody";
import { cn } from "@/lib/utils";

type Base = { talla: number | null; peso: number | null; sexo: Sexo; edad: number };
const campo = "mt-1 block h-10 w-full rounded-xl border border-input bg-card px-3 tabular-nums";
const hoy = () => new Date().toLocaleDateString("en-CA");

/**
 * Captura completa de un análisis de bioimpedancia: se sube la foto o el PDF del reporte (lo lee la IA) o se
 * captura a mano. Siempre se revisan los valores antes de guardar.
 */
export function CapturaBioimpedancia({ pacienteId, base, alTerminar }: { pacienteId: string; base: Base; alTerminar: (peso: number, cintura: number | null) => Promise<void> }) {
  const [v, setV] = useState<Record<string, string>>({ talla: String(base.talla ?? ""), peso: String(base.peso ?? ""), fecha: hoy() });
  const [rangos, setRangos] = useState<Record<string, [number, number]>>({});
  const [leidos, setLeidos] = useState<Set<string>>(new Set());
  const [equipo, setEquipo] = useState<string | null>(null);
  const [lectura, setLectura] = useState<{ estado: "leyendo" | "listo" | "error"; mensaje: string } | null>(null);
  const [estado, setEstado] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const archivo = useRef<HTMLInputElement>(null);
  const n = (k: string) => (v[k] !== undefined && v[k] !== "" ? (parseNumero(v[k]) ?? null) : null);

  async function subir(f: File) {
    setLectura({ estado: "leyendo", mensaje: "Leyendo tu reporte… puede tardar hasta un minuto." });
    try {
      const r = await leerReporte(f);
      const nuevos: Record<string, string> = { ...v };
      const marcados = new Set<string>();
      for (const [k, x] of Object.entries(r.valores)) {
        nuevos[k] = String(x);
        marcados.add(k);
      }
      for (const [k, x] of [["peso", r.peso], ["talla", r.estatura], ["fecha", r.fecha]] as const) {
        if (!x) continue;
        nuevos[k] = String(x);
        marcados.add(k);
      }
      setV(nuevos);
      setRangos(r.rangos);
      setLeidos(marcados);
      setEquipo(r.equipo);
      const cuantos = Object.keys(r.valores).length;
      setLectura({
        estado: "listo",
        mensaje: `Leímos ${cuantos} indicadores${r.equipo ? ` de tu ${r.equipo}` : ""}${r.sexo && r.sexo !== base.sexo ? ". Ojo: el reporte dice otro sexo que tu perfil; revisa que sea tuyo" : ""}. Revisa que coincidan con tu reporte antes de guardar.`,
      });
    } catch (e) {
      setLectura({ estado: "error", mensaje: e instanceof Error ? e.message : "No se pudo leer el reporte. Puedes capturar los valores a mano." });
    }
  }

  async function guardar() {
    const talla = n("talla");
    const peso = n("peso");
    if (!talla || !peso) return setEstado("Estatura y peso son obligatorios.");
    if (talla < 120 || talla > 220 || peso < 30 || peso > 300) return setEstado("Revisa estatura (en cm, p. ej. 170) y peso (en kg).");
    const grasaPct = n("grasa_pct");
    if (grasaPct !== null && (grasaPct < 2 || grasaPct > 70)) return setEstado("Revisa el % de grasa corporal (p. ej. 25.3).");

    const valores: Record<string, number> = {};
    for (const k of [...INDICADORES.map((i) => i.clave), ...SEGMENTOS.flatMap((s) => COLUMNAS_SEGMENTO.map((c) => claveSegmento(s.id, c.id)))]) {
      const x = n(k);
      if (x !== null) valores[k] = x;
    }
    if (valores.imc === undefined) valores.imc = Math.round((peso / (talla / 100) ** 2) * 10) / 10;
    let masaGrasa = valores.masa_grasa ?? (grasaPct !== null ? Math.round(peso * grasaPct) / 100 : undefined);
    if (masaGrasa !== undefined) masaGrasa = Math.round(masaGrasa * 10) / 10;
    const grasa = grasaPct ?? (masaGrasa !== undefined ? Math.round((masaGrasa / peso) * 1000) / 10 : undefined);
    if (grasa !== undefined && valores.grasa_pct === undefined) valores.grasa_pct = grasa;
    const magra = valores.masa_libre_grasa ?? (masaGrasa !== undefined ? Math.round((peso - masaGrasa) * 10) / 10 : undefined);

    const inbody: DatosInBody = { valores, rangos, ...(equipo ? { equipo } : {}), leido: leidos.size > 0 };
    const composicion: Escaneo["composicion"] = {
      grasa_pct: grasa,
      masa_grasa: masaGrasa,
      masa_magra: magra,
      musculo: valores.musculo_esqueletico,
      agua: valores.agua_total,
      tmb: valores.tmb,
      imc: valores.imc,
      grasa_visceral: valores.grasa_visceral_nivel ?? null,
      cintura_cadera: valores.relacion_cintura_cadera ?? null,
      ...(valores.cintura ? { cintura_talla: Math.round((valores.cintura / talla) * 100) / 100 } : {}),
      inbody,
    };
    const medidas = { cintura: valores.cintura ?? null, cadera: valores.cadera ?? null };
    setGuardando(true);
    setEstado(null);
    try {
      const fecha = /^\d{4}-\d{2}-\d{2}$/.test(v.fecha ?? "") ? v.fecha : undefined;
      await guardarEscaneo({ pacienteId, fuente: "bioimpedancia", talla, peso, medidas, composicion, nota: equipo ? `Reporte ${equipo}`.slice(0, 300) : "", fecha });
      await alTerminar(peso, medidas.cintura);
    } catch {
      setEstado("No se pudo guardar. Revisa tu conexión e intenta de nuevo.");
      setGuardando(false);
    }
  }

  const etiqueta = (k: string) => leidos.has(k) && <Badge tone="primary">leído</Badge>;
  const input = (k: string) => (
    <input inputMode="decimal" className={cn(campo, leidos.has(k) && "border-primary/40 bg-primary-soft/30")} value={v[k] ?? ""} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
  );

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-dashed border-primary/40 bg-primary-soft/20 p-5">
        <p className="font-semibold">Sube tu reporte de InBody u otra báscula</p>
        <p className="mt-1 text-sm text-muted-foreground">Foto o PDF del reporte impreso. Leemos todos los indicadores y los rangos de tu reporte; tú los revisas antes de guardar.</p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Boton type="button" onClick={() => archivo.current?.click()} disabled={lectura?.estado === "leyendo"}>
            {lectura?.estado === "leyendo" ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : <FileUp className="size-4" aria-hidden />}
            {lectura?.estado === "leyendo" ? "Leyendo…" : "Subir foto o PDF"}
          </Boton>
          <input
            ref={archivo}
            type="file"
            accept="image/*,application/pdf"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) void subir(f);
            }}
          />
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheck className="size-3.5" aria-hidden /> La imagen solo se usa para leer los valores y no se guarda.
          </span>
        </div>
        {lectura && lectura.estado !== "leyendo" && (
          <p role="status" className={cn("mt-4 rounded-xl px-4 py-3 text-sm", lectura.estado === "listo" ? "bg-ok-soft text-ok" : "bg-warn-soft text-warn")}>
            {lectura.mensaje}
          </p>
        )}
        {lectura?.estado === "leyendo" && <p className="mt-3 text-sm text-muted-foreground">{lectura.mensaje}</p>}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {[
          ["fecha", "Fecha del estudio"],
          ["talla", "Estatura (cm)"],
          ["peso", "Peso (kg)"],
        ].map(([k, nombre]) => (
          <label key={k} className="text-sm">
            <span className="flex items-center gap-2">{nombre} {etiqueta(k)}</span>
            {k === "fecha" ? <input type="date" className={campo} value={v.fecha ?? ""} onChange={(e) => setV({ ...v, fecha: e.target.value })} /> : input(k)}
          </label>
        ))}
      </div>

      {GRUPOS.map((g) => (
        <details key={g.id} open={g.id !== "control"} className="group rounded-2xl border p-4">
          <summary className="flex cursor-pointer list-none items-center justify-between font-semibold">
            {g.nombre}
            <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {INDICADORES.filter((i) => i.grupo === g.id).map((i) => (
              <label key={i.clave} className="text-sm">
                <span className="flex flex-wrap items-center gap-2">
                  {i.nombre}
                  {i.unidad && <span className="text-muted-foreground">({i.unidad})</span>} {etiqueta(i.clave)}
                </span>
                {input(i.clave)}
                {rangos[i.clave] && <span className="mt-0.5 block text-[11px] text-muted-foreground">Rango del reporte: {rangos[i.clave][0]}–{rangos[i.clave][1]}</span>}
              </label>
            ))}
          </div>
        </details>
      ))}

      <details className="group rounded-2xl border p-4" open>
        <summary className="flex cursor-pointer list-none items-center justify-between font-semibold">
          Análisis segmentario (por zona del cuerpo)
          <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
        </summary>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="text-left text-xs text-muted-foreground">
                <th className="py-2 pr-2 font-medium">Zona</th>
                {COLUMNAS_SEGMENTO.map((c) => (
                  <th key={c.id} className="px-1 py-2 font-medium">
                    {c.nombre} {c.unidad && `(${c.unidad})`}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {SEGMENTOS.map((s) => (
                <tr key={s.id}>
                  <td className="py-1 pr-2 font-medium whitespace-nowrap">{s.nombre}</td>
                  {COLUMNAS_SEGMENTO.map((c) => {
                    const k = claveSegmento(s.id, c.id);
                    return (
                      <td key={k} className="px-1 py-1">
                        <input aria-label={`${s.nombre}: ${c.nombre}`} inputMode="decimal" className={cn("h-9 w-full rounded-lg border border-input bg-card px-2 tabular-nums", leidos.has(k) && "border-primary/40 bg-primary-soft/30")} value={v[k] ?? ""} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>

      <div className="flex flex-wrap items-center gap-3">
        <Boton type="button" onClick={guardar} disabled={guardando || lectura?.estado === "leyendo"}>
          {guardando ? "Guardando…" : "Guardar análisis"}
        </Boton>
        <span className="text-xs text-muted-foreground">Llena solo lo que aparezca en tu reporte. Estatura y peso son obligatorios.</span>
        {estado && <span className="w-full text-sm text-risk">{estado}</span>}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Interpretación del análisis completo

const TONO: Record<Estado, "ok" | "warn" | "risk" | "neutral"> = { normal: "ok", bajo: "warn", alto: "warn", sin_rango: "neutral" };
const TEXTO_ESTADO: Record<Estado, string> = { normal: "Normal", bajo: "Bajo", alto: "Alto", sin_rango: "Sin rango" };
const formato = (x: number) => x.toLocaleString("es-MX", { maximumFractionDigits: 3 });

function BarraRango({ valor, rango }: { valor: number; rango: [number, number] }) {
  const ancho = rango[1] - rango[0] || 1;
  const min = rango[0] - ancho * 0.6;
  const max = rango[1] + ancho * 0.6;
  const pos = (x: number) => `${Math.min(100, Math.max(0, ((x - min) / (max - min)) * 100))}%`;
  return (
    <div className="relative mt-2 h-1.5 rounded-full bg-muted" aria-hidden>
      <div className="absolute inset-y-0 rounded-full bg-ok/30" style={{ left: pos(rango[0]), right: `calc(100% - ${pos(rango[1])})` }} />
      <div className="absolute -top-1 size-3.5 -translate-x-1/2 rounded-full border-2 border-card bg-primary" style={{ left: pos(valor) }} />
    </div>
  );
}

/** Interpretación indicador por indicador, como en los análisis de sangre. */
export function AnalisisCompleto({ datos, sexo, anterior }: { datos: DatosInBody; sexo: Sexo; anterior?: DatosInBody }) {
  const v = datos.valores;
  const lista = hallazgos(datos, sexo);
  const haySegmentos = SEGMENTOS.some((s) => COLUMNAS_SEGMENTO.some((c) => v[claveSegmento(s.id, c.id)] !== undefined));
  return (
    <section className="space-y-6">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-semibold">Lo más importante de tu análisis</p>
          {datos.equipo && <Badge tone="neutral">{datos.equipo}</Badge>}
        </div>
        <ul className="mt-3 space-y-2 text-sm">
          {lista.map((h) => (
            <li key={h.texto} className={cn("rounded-xl px-4 py-3", h.tono === "ok" ? "bg-ok-soft text-ok" : h.tono === "warn" ? "bg-warn-soft text-warn" : "bg-risk-soft text-risk")}>
              {h.texto}
            </li>
          ))}
        </ul>
      </Card>

      {GRUPOS.map((g) => {
        const indicadores = INDICADORES.filter((i) => i.grupo === g.id && v[i.clave] !== undefined);
        if (!indicadores.length) return null;
        return (
          <Card key={g.id} className="p-0">
            <p className="border-b px-5 py-4 font-semibold">{g.nombre}</p>
            <ul className="divide-y">
              {indicadores.map((i) => {
                const valor = v[i.clave];
                const est = estadoDe(i.clave, valor, sexo, datos);
                const rango = rangoDe(i.clave, sexo, datos);
                const previo = anterior?.valores[i.clave];
                const consejo = est === "alto" ? i.siAlto : est === "bajo" ? i.siBajo : undefined;
                return (
                  <li key={i.clave}>
                    <details className="group px-5 py-4">
                      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-4 gap-y-1">
                        <span className="min-w-0 flex-1 text-sm font-medium">{i.nombre}</span>
                        <span className="font-semibold tabular-nums">
                          {formato(valor)} <span className="text-xs font-normal text-muted-foreground">{i.unidad}</span>
                        </span>
                        {g.id !== "control" && <Badge tone={TONO[est]}>{TEXTO_ESTADO[est]}</Badge>}
                        <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
                      </summary>
                      {rango && g.id !== "control" && (
                        <div className="mt-2 max-w-md">
                          <BarraRango valor={valor} rango={[rango[0], INDICADOR[i.clave]?.soloMinimo ? Math.max(rango[0] * 1.5, valor) : rango[1]]} />
                          <p className="mt-1 text-[11px] text-muted-foreground">
                            {INDICADOR[i.clave]?.soloMinimo ? `Saludable: ${formato(rango[0])} o más` : `Rango de referencia: ${formato(rango[0])}–${formato(rango[1])}`}
                            {datos.rangos[i.clave] ? " (de tu reporte)" : ""}
                            {previo !== undefined && previo !== valor ? ` · antes ${formato(previo)}` : ""}
                          </p>
                        </div>
                      )}
                      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{i.explica}</p>
                      {consejo && <p className="mt-2 text-sm leading-relaxed font-medium">{consejo}</p>}
                    </details>
                  </li>
                );
              })}
            </ul>
          </Card>
        );
      })}

      {haySegmentos && (
        <Card>
          <p className="font-semibold">Análisis segmentario</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Músculo y grasa de cada zona. El % compara con lo esperado para tu peso y estatura: masa magra normal 90–110 %, grasa normal 80–160 %.
          </p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm tabular-nums">
              <thead>
                <tr className="text-left text-xs text-muted-foreground">
                  <th className="py-2 pr-2 font-medium">Zona</th>
                  {COLUMNAS_SEGMENTO.map((c) => (
                    <th key={c.id} className="px-2 py-2 font-medium">
                      {c.nombre}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {SEGMENTOS.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2 pr-2 font-medium whitespace-nowrap">{s.nombre}</td>
                    {COLUMNAS_SEGMENTO.map((c) => {
                      const x = v[claveSegmento(s.id, c.id)];
                      const est = x !== undefined ? estadoSegmento(c.id, x) : "sin_rango";
                      return (
                        <td key={c.id} className={cn("px-2 py-2", est === "bajo" || est === "alto" ? "font-semibold text-warn" : "")}>
                          {x !== undefined ? `${formato(x)}${c.unidad ? ` ${c.unidad}` : ""}` : "—"}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      <p className="text-xs text-muted-foreground">
        Interpretación de apoyo con rangos de referencia habituales o los de tu reporte. No sustituye la valoración de tu médico o nutrióloga.
      </p>
    </section>
  );
}
