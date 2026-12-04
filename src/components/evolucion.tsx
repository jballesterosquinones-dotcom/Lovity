"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Activity, Camera, ClipboardPlus, FlaskConical, Pill, Ruler, Salad, Scale, Stethoscope, Trash2, X } from "lucide-react";
import { GraficaLinea } from "@/components/graficas";
import { PosturasGuiadas } from "@/components/fotos-guiadas";
import { Badge, Boton, Card, SeccionTitulo } from "@/components/kit";
import { BIOMARCADOR_POR_CLAVE } from "@/data/biomarcadores";
import { NOMBRE_TIPO, type Dieta } from "@/data/nutricion-clinica";
import { parseNumero } from "@/lib/calculos";
import { dietasDe, indicacionesDe, type Indicacion } from "@/lib/clinica";
import { escaneosDe, type Escaneo } from "@/lib/composicion";
import { borrarCaptura, borrarFoto, capturasDe, fotosDe, guardarCaptura, NOMBRE_VISTA, type Captura, type FotoSeguimiento, type VistaFoto } from "@/lib/evolucion";
import { cliente } from "@/lib/nube";
import type { Datos } from "@/lib/tipos";
import { cn } from "@/lib/utils";

const fechaLarga = (d: string) => new Date(`${d.slice(0, 10)}T12:00:00`).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" });
const mes = (d: string) => new Date(`${d.slice(0, 7)}-15T12:00:00`).toLocaleDateString("es-MX", { month: "long", year: "numeric" });
const hoy = () => new Date().toLocaleDateString("en-CA");
const CAMPO = "mt-1 h-10 w-full rounded-xl border border-input bg-card px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";

/** Estudios más usados en consulta para la captura rápida. */
const LABS_RAPIDOS = ["glucosa", "hba1c", "insulina", "colesterol_total", "ldl", "hdl", "trigliceridos", "alt", "ast", "pcr", "vitamina_d", "tsh", "acido_urico", "creatinina"].filter((k) => BIOMARCADOR_POR_CLAVE[k]);

type Punto = { fecha: string; valor: number };
type Evento = { fecha: string; tipo: "estudio" | "composicion" | "medida" | "foto" | "plan" | "tratamiento" | "cita"; titulo: string; detalle?: string; especialista?: boolean };

const ICONO: Record<Evento["tipo"], typeof Activity> = { estudio: FlaskConical, composicion: Activity, medida: Scale, foto: Camera, plan: Salad, tratamiento: Pill, cita: Stethoscope };

type Cita = { id: string; inicio: string; estado: string; modalidad?: string; motivo: string };

/**
 * Evolución del paciente: resumen de cambios, gráficas, fotos de seguimiento (antes y después) y línea del tiempo.
 * La usan el paciente (su app) y su especialista (portal), que además captura estudios y medidas tomados en consulta.
 */
export function EvolucionPaciente({ pacienteId, datos, esMedico = false, yo }: { pacienteId: string; datos: Datos | null; esMedico?: boolean; yo?: string | null }) {
  const [capturas, setCapturas] = useState<Captura[]>([]);
  const [escaneos, setEscaneos] = useState<Escaneo[]>([]);
  const [fotos, setFotos] = useState<FotoSeguimiento[]>([]);
  const [dietas, setDietas] = useState<Dieta[]>([]);
  const [indicaciones, setIndicaciones] = useState<Indicacion[]>([]);
  const [citas, setCitas] = useState<Cita[]>([]);
  const [cargado, setCargado] = useState(false);
  // Instante fijo de referencia (la regla de pureza de React no permite leer el reloj al dibujar).
  const [ahora] = useState(() => Date.now());

  const cargar = useCallback(async () => {
    const [c, e, f, d, i, ci] = await Promise.all([
      capturasDe(pacienteId).catch(() => []),
      escaneosDe(pacienteId).catch(() => []),
      fotosDe(pacienteId).catch(() => []),
      dietasDe(pacienteId).catch(() => []),
      indicacionesDe(pacienteId).catch(() => []),
      cliente().from("citas").select("id, inicio, estado, modalidad, motivo").eq("paciente_id", pacienteId).order("inicio").then((r) => (r.data ?? []) as Cita[]),
    ]);
    return { c, e, f, d, i, ci };
  }, [pacienteId]);

  const aplicar = useCallback((r: Awaited<ReturnType<typeof cargar>>) => {
    setCapturas(r.c);
    setEscaneos(r.e);
    setFotos(r.f);
    setDietas(r.d);
    setIndicaciones(r.i);
    setCitas(r.ci);
    setCargado(true);
  }, []);
  useEffect(() => {
    let vigente = true;
    void cargar().then((r) => vigente && aplicar(r));
    return () => {
      vigente = false;
    };
  }, [cargar, aplicar]);
  const recargar = () => void cargar().then(aplicar);

  // Estudios: los del expediente más los capturados por el especialista (sin duplicar fecha y estudio).
  const estudios = useMemo(() => {
    const lista = (datos?.mediciones ?? []).map((m) => ({ ...m, especialista: false }));
    const tengo = new Set(lista.map((m) => `${m.fecha}|${m.clave}`));
    for (const c of capturas.filter((x) => x.tipo === "laboratorio"))
      for (const [clave, valor] of Object.entries(c.datos)) if (!tengo.has(`${c.fecha}|${clave}`)) lista.push({ clave, valor, fecha: c.fecha, especialista: true });
    return lista.sort((a, b) => a.fecha.localeCompare(b.fecha));
  }, [datos, capturas]);

  const series = useMemo(() => {
    const porFecha = (pts: Punto[]) => [...new Map(pts.sort((a, b) => a.fecha.localeCompare(b.fecha)).map((p) => [p.fecha, p])).values()];
    const medidas = [...(datos?.registro?.medidas ?? []).map((m) => ({ fecha: m.fecha, peso: m.pesoKg, cintura: m.cinturaCm })), ...capturas.filter((c) => c.tipo === "medida").map((c) => ({ fecha: c.fecha, peso: c.datos.pesoKg, cintura: c.datos.cinturaCm }))];
    const esc = escaneos.map((e) => ({ fecha: e.fecha.slice(0, 10), e }));
    const lab = (k: string) => porFecha(estudios.filter((m) => m.clave === k).map((m) => ({ fecha: m.fecha, valor: m.valor })));
    return [
      { titulo: "Peso", unidad: "kg", datos: porFecha([...medidas.filter((m) => m.peso).map((m) => ({ fecha: m.fecha, valor: m.peso! })), ...esc.map((x) => ({ fecha: x.fecha, valor: x.e.peso_kg }))]) },
      { titulo: "Grasa corporal", unidad: "%", datos: porFecha(esc.filter((x) => x.e.composicion.grasa_pct != null).map((x) => ({ fecha: x.fecha, valor: Number(x.e.composicion.grasa_pct) }))) },
      { titulo: "Masa muscular", unidad: "kg", datos: porFecha(esc.filter((x) => x.e.composicion.musculo != null).map((x) => ({ fecha: x.fecha, valor: Number(x.e.composicion.musculo) }))) },
      { titulo: "Grasa visceral", unidad: "nivel", datos: porFecha(esc.filter((x) => x.e.composicion.grasa_visceral != null).map((x) => ({ fecha: x.fecha, valor: Number(x.e.composicion.grasa_visceral) }))) },
      { titulo: "Cintura", unidad: "cm", datos: porFecha([...medidas.filter((m) => m.cintura).map((m) => ({ fecha: m.fecha, valor: m.cintura! })), ...esc.filter((x) => x.e.medidas.cintura).map((x) => ({ fecha: x.fecha, valor: Number(x.e.medidas.cintura) }))]) },
      ...["glucosa", "hba1c", "trigliceridos", "ldl", "hdl", "vitamina_d"].map((k) => ({ titulo: BIOMARCADOR_POR_CLAVE[k]?.nombre ?? k, unidad: BIOMARCADOR_POR_CLAVE[k]?.unidad ?? "", datos: lab(k) })),
    ].filter((s) => s.datos.length >= 2);
  }, [datos, capturas, escaneos, estudios]);

  const eventos = useMemo(() => {
    const ev: Evento[] = [];
    const porFechaEstudio = new Map<string, { n: number; especialista: boolean }>();
    for (const m of estudios) {
      const x = porFechaEstudio.get(m.fecha) ?? { n: 0, especialista: false };
      porFechaEstudio.set(m.fecha, { n: x.n + 1, especialista: x.especialista || m.especialista });
    }
    for (const [fecha, x] of porFechaEstudio) ev.push({ fecha, tipo: "estudio", titulo: `Estudios de laboratorio (${x.n})`, especialista: x.especialista });
    for (const e of escaneos)
      ev.push({ fecha: e.fecha.slice(0, 10), tipo: "composicion", titulo: e.nota || (e.fuente === "bioimpedancia" ? "Análisis de bioimpedancia" : e.fuente === "foto" ? "Escaneo con fotos" : "Medición con cinta"), detalle: `${e.peso_kg} kg${e.composicion.grasa_pct != null ? ` · ${e.composicion.grasa_pct}% grasa` : ""}${e.composicion.musculo != null ? ` · ${e.composicion.musculo} kg músculo` : ""}`, especialista: !!e.autor && e.autor !== e.paciente_id });
    for (const m of datos?.registro?.medidas ?? []) ev.push({ fecha: m.fecha, tipo: "medida", titulo: "Peso y medidas", detalle: [m.pesoKg && `${m.pesoKg} kg`, m.cinturaCm && `cintura ${m.cinturaCm} cm`].filter(Boolean).join(" · ") });
    for (const c of capturas.filter((x) => x.tipo === "medida")) ev.push({ fecha: c.fecha, tipo: "medida", titulo: "Medidas en consulta", detalle: [c.datos.pesoKg && `${c.datos.pesoKg} kg`, c.datos.cinturaCm && `cintura ${c.datos.cinturaCm} cm`].filter(Boolean).join(" · "), especialista: true });
    const fotosPorDia = new Map<string, number>();
    for (const f of fotos) fotosPorDia.set(f.fecha, (fotosPorDia.get(f.fecha) ?? 0) + 1);
    for (const [fecha, n] of fotosPorDia) ev.push({ fecha, tipo: "foto", titulo: `Fotos de seguimiento (${n})` });
    for (const d of dietas) ev.push({ fecha: d.creado.slice(0, 10), tipo: "plan", titulo: `Plan de alimentación: ${d.nombre}`, detalle: d.estado === "terminada" ? "Terminado" : "Activo", especialista: true });
    for (const i of indicaciones) ev.push({ fecha: i.inicio, tipo: "tratamiento", titulo: `${NOMBRE_TIPO[i.tipo] ?? "Tratamiento"}: ${i.nombre}`, detalle: [i.dosis, i.estado !== "activa" ? i.estado : ""].filter(Boolean).join(" · "), especialista: true });
    for (const c of citas.filter((x) => x.estado !== "cancelada")) ev.push({ fecha: c.inicio.slice(0, 10), tipo: "cita", titulo: `Consulta ${c.modalidad === "presencial" ? "presencial" : "por telemedicina"}`, detalle: [c.motivo, c.estado === "completada" ? "Completada" : Date.parse(c.inicio) > ahora ? "Próxima" : ""].filter(Boolean).join(" · "), especialista: true });
    return ev.sort((a, b) => b.fecha.localeCompare(a.fecha));
  }, [estudios, escaneos, datos, capturas, fotos, dietas, indicaciones, citas, ahora]);

  if (!cargado) return null;

  const cambio = (s: (typeof series)[number]) => {
    const d = s.datos.at(-1)!.valor - s.datos[0].valor;
    return `${d > 0 ? "+" : ""}${Math.round(d * 10) / 10} ${s.unidad}`;
  };

  return (
    <div className="space-y-10">
      {esMedico && <CapturaConsulta pacienteId={pacienteId} capturas={capturas} yo={yo ?? null} alGuardar={recargar} />}

      <section>
        <SeccionTitulo>Avance</SeccionTitulo>
        {series.length ? (
          <>
            <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {series.slice(0, 5).map((s) => (
                <Card key={s.titulo} className="p-4">
                  <p className="text-xs text-muted-foreground">{s.titulo}</p>
                  <p className="mt-1 font-heading text-2xl font-medium tabular-nums">
                    {Math.round(s.datos.at(-1)!.valor * 10) / 10}
                    <span className="ml-1 text-sm text-muted-foreground">{s.unidad}</span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {cambio(s)} desde {fechaLarga(s.datos[0].fecha)}
                  </p>
                </Card>
              ))}
            </div>
            <div className="grid gap-6 lg:grid-cols-2">
              {series.map((s) => (
                <GraficaLinea key={s.titulo} titulo={s.titulo} subtitulo={`${s.datos.length} mediciones`} unidad={s.unidad} ajustar datos={s.datos} />
              ))}
            </div>
          </>
        ) : (
          <Card className="text-sm text-muted-foreground">Las gráficas aparecen cuando hay al menos dos mediciones del mismo indicador (peso, composición corporal o estudios).</Card>
        )}
      </section>

      <FotosSeguimiento pacienteId={pacienteId} fotos={fotos} escaneos={escaneos} datos={datos} yo={yo ?? null} alCambiar={recargar} />

      <section>
        <SeccionTitulo cuenta={eventos.length}>Línea del tiempo</SeccionTitulo>
        {eventos.length ? (
          <Card className="p-0">
            <ol className="relative">
              {eventos.map((e, i) => {
                const Icono = ICONO[e.tipo];
                const nuevoMes = i === 0 || eventos[i - 1].fecha.slice(0, 7) !== e.fecha.slice(0, 7);
                return (
                  <li key={`${e.tipo}-${e.fecha}-${i}`}>
                    {nuevoMes && <p className="border-b bg-muted/40 px-5 py-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase first-letter:uppercase">{mes(e.fecha)}</p>}
                    <div className="flex gap-4 px-5 py-3">
                      <span className={cn("mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl", e.especialista ? "bg-primary text-primary-foreground" : "bg-primary-soft text-primary")}>
                        <Icono className="size-4" aria-hidden />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold">{e.titulo}</p>
                        {e.detalle && <p className="text-sm text-muted-foreground">{e.detalle}</p>}
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-xs text-muted-foreground tabular-nums">{fechaLarga(e.fecha)}</p>
                        {e.especialista && <Badge tone="primary">Especialista</Badge>}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </Card>
        ) : (
          <Card className="text-sm text-muted-foreground">Aún no hay eventos.</Card>
        )}
      </section>
    </div>
  );
}

// ---------------------------------------------------------------- Fotos de seguimiento

type FotoVista = { id: string; fecha: string; vista: VistaFoto; url: string; nota: string; peso?: number | null; borrable?: FotoSeguimiento };
const conPeso = (f: { peso?: number | null }) => (f.peso ? ` · ${f.peso} kg` : "");

function FotosSeguimiento({ pacienteId, fotos, escaneos, datos, yo, alCambiar }: { pacienteId: string; fotos: FotoSeguimiento[]; escaneos: Escaneo[]; datos: Datos | null; yo: string | null; alCambiar: () => void }) {
  // Peso conocido en una fecha (registro, escaneo o una foto del mismo día), para sugerirlo al subir fotos.
  const pesoConocido = (fecha: string): string => {
    const p =
      datos?.registro?.medidas?.find((m) => m.fecha === fecha && m.pesoKg)?.pesoKg ??
      escaneos.find((e) => e.fecha.slice(0, 10) === fecha && e.peso_kg)?.peso_kg ??
      fotos.find((f) => f.fecha.slice(0, 10) === fecha && f.peso_kg)?.peso_kg ??
      (fecha === hoy() ? datos?.perfil?.pesoKg : undefined);
    return p ? String(p) : "";
  };
  const [subida, setSubida] = useState(() => ({ fecha: hoy(), nota: "", peso: pesoConocido(hoy()) }));
  const pesoNum = parseNumero(subida.peso);
  const pesoValido = pesoNum != null && pesoNum >= 20 && pesoNum <= 400 ? pesoNum : null;
  const [vista, setVista] = useState<VistaFoto>("frente");
  const [grande, setGrande] = useState<FotoVista | null>(null);

  // Las fotos de los escaneos corporales también cuentan para el antes y después.
  const todas: FotoVista[] = [
    ...fotos.filter((f) => f.url).map((f) => ({ id: f.id, fecha: f.fecha, vista: f.vista, url: f.url!, nota: f.nota, peso: f.peso_kg, borrable: yo && (f.autor_id === yo || f.paciente_id === yo) ? f : undefined })),
    ...escaneos.flatMap((e) => [
      ...(e.urls?.frente ? [{ id: `${e.id}-f`, fecha: e.fecha.slice(0, 10), vista: "frente" as VistaFoto, url: e.urls.frente, nota: "Escaneo corporal", peso: e.peso_kg }] : []),
      ...(e.urls?.perfil ? [{ id: `${e.id}-p`, fecha: e.fecha.slice(0, 10), vista: "perfil" as VistaFoto, url: e.urls.perfil, nota: "Escaneo corporal", peso: e.peso_kg }] : []),
    ]),
  ].sort((a, b) => a.fecha.localeCompare(b.fecha));
  // Si la vista elegida no tiene fotos, se muestra la primera que sí tenga (antes no se veía nada).
  const vistasConFotos = (Object.keys(NOMBRE_VISTA) as VistaFoto[]).filter((v) => todas.some((f) => f.vista === v));
  const vistaActiva = vistasConFotos.includes(vista) ? vista : (vistasConFotos[0] ?? vista);
  const deVista = todas.filter((f) => f.vista === vistaActiva);
  const [antesId, setAntesId] = useState<string | null>(null);
  const [despuesId, setDespuesId] = useState<string | null>(null);
  const antes = deVista.find((f) => f.id === antesId) ?? deVista[0];
  const despues = deVista.find((f) => f.id === despuesId) ?? deVista.at(-1);

  return (
    <section>
      <SeccionTitulo cuenta={todas.length}>Fotos de seguimiento</SeccionTitulo>
      <Card>
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm font-medium">
            Fecha de las fotos
            <input type="date" max={hoy()} className={cn(CAMPO, "w-44")} value={subida.fecha} onChange={(e) => setSubida({ ...subida, fecha: e.target.value, peso: pesoConocido(e.target.value) || subida.peso })} />
          </label>
          <label className="text-sm font-medium">
            Tu peso ese día (kg)
            <input inputMode="decimal" className={cn(CAMPO, "w-36")} placeholder="p. ej. 82.5" value={subida.peso} onChange={(e) => setSubida({ ...subida, peso: e.target.value })} />
          </label>
          <label className="min-w-48 flex-1 text-sm font-medium">
            Nota (opcional)
            <input maxLength={200} className={CAMPO} placeholder="p. ej. en ayunas, misma ropa que la vez anterior" value={subida.nota} onChange={(e) => setSubida({ ...subida, nota: e.target.value })} />
          </label>
        </div>
        <div className="mt-5">
          <PosturasGuiadas pacienteId={pacienteId} fecha={subida.fecha} nota={subida.nota} pesoKg={pesoValido} alSubir={(v) => {
              setVista(v);
              setAntesId(null);
              setDespuesId(null);
              alCambiar();
            }} />
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          ¿Tienes fotos de antes? Elige la fecha en que te las tomaste y escribe tu peso de ese día: así tu antes y después muestra también cuánto cambió. Las fotos son privadas: solo las ven el paciente y su especialista.
        </p>
        {subida.peso && !pesoValido && <p className="mt-1 text-xs text-risk">Revisa el peso: escribe un número entre 20 y 400 kg.</p>}

        {todas.length > 0 && (
          <>
            <div className="mt-6 flex flex-wrap items-center gap-2">
              {(Object.keys(NOMBRE_VISTA) as VistaFoto[])
                .filter((v) => todas.some((f) => f.vista === v))
                .map((v) => (
                  <button key={v} type="button" aria-pressed={vistaActiva === v} onClick={() => setVista(v)} className={cn("h-8 rounded-full border px-3 text-xs font-semibold", vistaActiva === v ? "border-primary bg-primary text-primary-foreground" : "bg-card")}>
                    {NOMBRE_VISTA[v]}
                  </button>
                ))}
            </div>

            {deVista.length >= 2 && antes && despues && (
              <div className="mt-4 rounded-2xl bg-muted/40 p-4">
                <p className="font-semibold">
                  Antes y después
                  {antes.peso && despues.peso && antes.id !== despues.id ? (
                    <span className={cn("ml-2 rounded-full px-2 py-0.5 text-xs", despues.peso <= antes.peso ? "bg-ok-soft text-ok" : "bg-warn-soft text-warn")}>
                      {despues.peso - antes.peso > 0 ? "+" : ""}
                      {Math.round((despues.peso - antes.peso) * 10) / 10} kg
                    </span>
                  ) : null}
                </p>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  {[
                    ["Antes", antes, setAntesId],
                    ["Después", despues, setDespuesId],
                  ].map(([etq, f, set]) => {
                    const foto = f as FotoVista;
                    return (
                      <figure key={etq as string}>
                        <select aria-label={`Foto ${etq as string}`} className={cn(CAMPO, "mt-0 mb-2")} value={foto.id} onChange={(e) => (set as (id: string) => void)(e.target.value)}>
                          {deVista.map((x) => (
                            <option key={x.id} value={x.id}>
                              {etq as string}: {fechaLarga(x.fecha)}{conPeso(x)}
                            </option>
                          ))}
                        </select>
                        {/* eslint-disable-next-line @next/next/no-img-element -- foto privada con URL firmada */}
                        <img src={foto.url} alt={`${etq as string}, ${fechaLarga(foto.fecha)}`} className="aspect-[3/4] w-full rounded-xl bg-card object-cover" />
                      </figure>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="mt-5 grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-6">
              {deVista.map((f) => (
                <button key={f.id} type="button" onClick={() => setGrande(f)} className="group relative overflow-hidden rounded-xl text-left">
                  {/* eslint-disable-next-line @next/next/no-img-element -- foto privada con URL firmada */}
                  <img src={f.url} alt={`${NOMBRE_VISTA[f.vista]}, ${fechaLarga(f.fecha)}`} className="aspect-[3/4] w-full object-cover transition group-hover:scale-105" />
                  <span className="absolute inset-x-0 bottom-0 bg-espresso/70 px-2 py-1 text-[11px] text-white">
                    {fechaLarga(f.fecha)}
                    {f.peso ? <b className="block">{f.peso} kg</b> : null}
                  </span>
                </button>
              ))}
            </div>
          </>
        )}
      </Card>

      {grande && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4" onClick={() => setGrande(null)}>
          <div className="relative max-h-full max-w-lg" onClick={(e) => e.stopPropagation()}>
            {/* eslint-disable-next-line @next/next/no-img-element -- foto privada con URL firmada */}
            <img src={grande.url} alt={`${NOMBRE_VISTA[grande.vista]}, ${fechaLarga(grande.fecha)}`} className="max-h-[80vh] rounded-xl object-contain" />
            <div className="mt-2 flex items-center justify-between gap-3 text-sm text-white">
              <span>
                {NOMBRE_VISTA[grande.vista]} · {fechaLarga(grande.fecha)}{conPeso(grande)}
                {grande.nota ? ` · ${grande.nota}` : ""}
              </span>
              <span className="flex gap-2">
                {grande.borrable && (
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-3 py-1.5 hover:bg-white/20"
                    onClick={async () => {
                      await borrarFoto(grande.borrable!);
                      setGrande(null);
                      alCambiar();
                    }}
                  >
                    <Trash2 className="size-4" aria-hidden /> Borrar
                  </button>
                )}
                <button type="button" aria-label="Cerrar" className="rounded-lg bg-white/10 p-1.5 hover:bg-white/20" onClick={() => setGrande(null)}>
                  <X className="size-4" aria-hidden />
                </button>
              </span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

// ---------------------------------------------------------------- Captura en consulta (especialista)

function CapturaConsulta({ pacienteId, capturas, yo, alGuardar }: { pacienteId: string; capturas: Captura[]; yo: string | null; alGuardar: () => void }) {
  const [abierto, setAbierto] = useState<"medida" | "laboratorio" | null>(null);
  const [fecha, setFecha] = useState(hoy());
  const [v, setV] = useState<Record<string, string>>({});
  const [nota, setNota] = useState("");
  const [estado, setEstado] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const propias = capturas.filter((c) => c.autor_id === yo).slice(-5).reverse();

  async function guardar() {
    const valores = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, parseNumero(x)]).filter(([, x]) => x !== null && x !== undefined)) as Record<string, number>;
    if (!Object.keys(valores).length) return setEstado("Captura al menos un valor.");
    setGuardando(true);
    setEstado(null);
    try {
      await guardarCaptura({ pacienteId, tipo: abierto!, fecha, datos: valores, nota });
      setV({});
      setNota("");
      setAbierto(null);
      alGuardar();
    } catch {
      setEstado("No se pudo guardar. Intenta de nuevo.");
    } finally {
      setGuardando(false);
    }
  }

  const campos: [string, string][] =
    abierto === "medida"
      ? [
          ["pesoKg", "Peso (kg)"],
          ["cinturaCm", "Cintura (cm)"],
        ]
      : LABS_RAPIDOS.map((k) => [k, `${BIOMARCADOR_POR_CLAVE[k].nombre} (${BIOMARCADOR_POR_CLAVE[k].unidad})`]);

  return (
    <section>
      <SeccionTitulo>Captura en consulta</SeccionTitulo>
      <Card>
        <p className="text-sm text-muted-foreground">
          Registra lo que mediste o los estudios que trajo el paciente. Se suman a su expediente y a su app, marcados como capturados por ti. La
          composición corporal (InBody, fotos o cinta) se captura en su sección.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Boton variant={abierto === "medida" ? "primary" : "secondary"} onClick={() => setAbierto(abierto === "medida" ? null : "medida")}>
            <Ruler className="size-4" aria-hidden /> Peso y medidas
          </Boton>
          <Boton variant={abierto === "laboratorio" ? "primary" : "secondary"} onClick={() => setAbierto(abierto === "laboratorio" ? null : "laboratorio")}>
            <ClipboardPlus className="size-4" aria-hidden /> Estudios de laboratorio
          </Boton>
        </div>
        {abierto && (
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            <label className="text-sm font-medium">
              Fecha
              <input type="date" max={hoy()} className={CAMPO} value={fecha} onChange={(e) => setFecha(e.target.value)} />
            </label>
            {campos.map(([k, n]) => (
              <label key={k} className="text-sm font-medium">
                {n}
                <input inputMode="decimal" className={CAMPO} value={v[k] ?? ""} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
              </label>
            ))}
            <label className="col-span-full text-sm font-medium">
              Nota (opcional)
              <input maxLength={300} className={CAMPO} value={nota} onChange={(e) => setNota(e.target.value)} />
            </label>
            <div className="col-span-full flex items-center gap-3">
              <Boton onClick={guardar} disabled={guardando}>
                {guardando ? "Guardando…" : "Guardar captura"}
              </Boton>
              {estado && <span className="text-sm text-risk">{estado}</span>}
            </div>
          </div>
        )}
        {propias.length > 0 && (
          <div className="mt-5 border-t pt-4">
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Tus últimas capturas</p>
            <ul className="mt-2 divide-y text-sm">
              {propias.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 py-2">
                  <span>
                    <b>{fechaLarga(c.fecha)}</b> · {c.tipo === "medida" ? "Medidas" : "Estudios"}:{" "}
                    {Object.entries(c.datos)
                      .map(([k, x]) => `${k === "pesoKg" ? "peso" : k === "cinturaCm" ? "cintura" : (BIOMARCADOR_POR_CLAVE[k]?.nombre ?? k)} ${x}`)
                      .join(", ")}
                  </span>
                  <button type="button" aria-label="Borrar captura" className="text-muted-foreground hover:text-risk" onClick={() => void borrarCaptura(c.id).then(alGuardar)}>
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>
    </section>
  );
}
