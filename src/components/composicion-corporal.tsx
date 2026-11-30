"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, ImageUp, PersonStanding, RefreshCcw, Ruler, Scale, Trash2, TriangleAlert, X } from "lucide-react";
import { GraficaLinea } from "@/components/graficas";
import { Badge, Boton, Card, SeccionTitulo } from "@/components/kit";
import { borrarEscaneo, calibracionVigente, escaneosDe, FUENTE, guardarEscaneo, prepararImagen, type Escaneo } from "@/lib/composicion";
import { analizarEscaneo, cargarModelo, composicionDesde, riesgos, type Composicion, type Linea, type Medidas, type ResultadoEscaneo } from "@/lib/escaneo-corporal";
import { parseNumero } from "@/lib/calculos";
import { cn } from "@/lib/utils";

export type DatosBase = { talla: number | null; peso: number | null; sexo: "F" | "M"; edad: number };
const ZONAS: [keyof Medidas, string][] = [["cuello", "Cuello"], ["pecho", "Pecho"], ["cintura", "Cintura"], ["cadera", "Cadera"], ["muslo", "Muslo"], ["brazo", "Brazo"]];
const campo = "mt-1 block h-11 w-full rounded-xl border border-input bg-card px-3 tabular-nums";
const fecha = (d: string) => new Date(d).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" });
const signo = (n: number, d = 1) => `${n > 0 ? "+" : ""}${Math.round(n * 10 ** d) / 10 ** d}`;

/** Sección completa de composición corporal (la usan el paciente y su médico). */
export function ComposicionCorporal({ pacienteId, base, esMedico, alGuardar }: { pacienteId: string; base: DatosBase; esMedico?: boolean; alGuardar?: (peso: number, cintura: number | null) => void }) {
  const [lista, setLista] = useState<Escaneo[] | null>(null);
  const [modo, setModo] = useState<"foto" | "manual" | null>(null);
  const recargar = () => escaneosDe(pacienteId).then(setLista);
  useEffect(() => {
    let vigente = true;
    void escaneosDe(pacienteId).then((l) => vigente && setLista(l));
    return () => {
      vigente = false;
    };
  }, [pacienteId]);
  if (!lista) return null;
  const ultimo = lista[0];
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap gap-3">
        <Boton onClick={() => setModo("foto")}>
          <Camera className="size-4" aria-hidden /> Nuevo escaneo con foto
        </Boton>
        <Boton variant="secondary" onClick={() => setModo("manual")}>
          <Scale className="size-4" aria-hidden /> Capturar báscula o cinta
        </Boton>
      </div>
      {modo === "foto" && (
        <Asistente
          pacienteId={pacienteId}
          base={{ ...base, peso: ultimo?.peso_kg ?? base.peso }}
          calibracion={calibracionVigente(lista)}
          esMedico={esMedico}
          alTerminar={async (peso, cintura) => {
            setModo(null);
            alGuardar?.(peso, cintura);
            await recargar();
          }}
          alCancelar={() => setModo(null)}
        />
      )}
      {modo === "manual" && (
        <Manual
          pacienteId={pacienteId}
          base={base}
          alTerminar={async (peso, cintura) => {
            setModo(null);
            alGuardar?.(peso, cintura);
            await recargar();
          }}
          alCancelar={() => setModo(null)}
        />
      )}
      {ultimo ? (
        <Resultado escaneo={ultimo} anterior={lista[1]} primero={lista.at(-1)} sexo={base.sexo} />
      ) : (
        !modo && (
          <Card className="text-sm text-muted-foreground">
            Aún no hay mediciones. Con dos fotos (de frente y de perfil) obtienes cintura, cadera, pecho, muslo, brazo y una estimación de grasa corporal, músculo y agua, como en una báscula de bioimpedancia.
          </Card>
        )
      )}
      {lista.length > 1 && <Historial lista={lista} />}
      {lista.length > 0 && (
        <section>
          <SeccionTitulo cuenta={lista.length}>Mediciones</SeccionTitulo>
          <Card className="divide-y p-0">
            {lista.map((e) => (
              <div key={e.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
                <Badge tone={e.fuente === "foto" ? "primary" : "neutral"}>{FUENTE[e.fuente]}</Badge>
                <span className="font-medium">{fecha(e.fecha)}</span>
                <span className="flex-1 text-muted-foreground tabular-nums">
                  {e.peso_kg} kg · {e.composicion.grasa_pct ?? "—"}% grasa · cintura {e.medidas.cintura ?? "—"} cm
                </span>
                {e.calidad && e.calidad.puntaje < 70 && <Badge tone="warn">Calidad {e.calidad.puntaje}</Badge>}
                <button type="button" aria-label="Borrar medición" className="text-muted-foreground hover:text-risk" onClick={async () => { await borrarEscaneo(e); await recargar(); }}>
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </div>
            ))}
          </Card>
        </section>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Resultado (estilo reporte de bioimpedancia)

function Barra({ valor, min, max, rango }: { valor: number; min: number; max: number; rango: [number, number] }) {
  const pos = (v: number) => `${Math.min(100, Math.max(0, ((v - min) / (max - min)) * 100))}%`;
  return (
    <div className="relative mt-2 h-2 rounded-full bg-muted" aria-hidden>
      <div className="absolute inset-y-0 rounded-full bg-ok/25" style={{ left: pos(rango[0]), right: `calc(100% - ${pos(rango[1])})` }} />
      <div className="absolute -top-1 size-4 -translate-x-1/2 rounded-full border-2 border-card bg-primary" style={{ left: pos(valor) }} />
    </div>
  );
}

function Resultado({ escaneo: e, anterior, primero, sexo }: { escaneo: Escaneo; anterior?: Escaneo; primero?: Escaneo; sexo: "F" | "M" }) {
  const c = e.composicion as Composicion;
  const r = riesgos(c, e.medidas.cintura ?? null, sexo);
  const grasaRango: [number, number] = sexo === "M" ? [8, 20] : [21, 33];
  const delta = (k: keyof Composicion) => (anterior?.composicion[k] !== undefined && c[k] !== undefined && c[k] !== null ? Number(c[k]) - Number(anterior.composicion[k]) : null);
  const tiles: [string, string, string, number | null][] = [
    ["Peso", `${e.peso_kg}`, "kg", anterior ? e.peso_kg - anterior.peso_kg : null],
    ["Masa grasa", `${c.masa_grasa ?? "—"}`, "kg", delta("masa_grasa")],
    ["Masa libre de grasa", `${c.masa_magra ?? "—"}`, "kg", delta("masa_magra")],
    ["Músculo esquelético (est.)", `${c.musculo ?? "—"}`, "kg", delta("musculo")],
    ["Agua corporal (est.)", `${c.agua ?? "—"}`, "L", delta("agua")],
    ["Metabolismo basal", `${c.tmb ?? "—"}`, "kcal/día", delta("tmb")],
  ];
  return (
    <section>
      <SeccionTitulo>Última medición · {fecha(e.fecha)}</SeccionTitulo>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <Card>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm text-muted-foreground">Grasa corporal</p>
              <p className="font-heading text-5xl font-medium tabular-nums">
                {c.grasa_pct ?? "—"}
                <span className="ml-1 text-xl text-muted-foreground">%</span>
              </p>
            </div>
            {r.grasa && (
              <Badge tone={r.grasa === "saludable" ? "ok" : r.grasa === "baja" ? "neutral" : r.grasa === "elevada" ? "warn" : "risk"}>
                {{ baja: "Baja", saludable: "Saludable", elevada: "Elevada", obesidad: "Obesidad" }[r.grasa]}
              </Badge>
            )}
          </div>
          {c.grasa_pct !== undefined && <Barra valor={c.grasa_pct} min={sexo === "M" ? 3 : 10} max={sexo === "M" ? 40 : 50} rango={grasaRango} />}
          <p className="mt-2 text-xs text-muted-foreground">
            Rango saludable {grasaRango[0]}–{grasaRango[1]}%
            {e.fuente === "foto" && c.grasa_rfm !== undefined ? ` · RFM ${c.grasa_rfm}%${c.grasa_navy !== null && c.grasa_navy !== undefined ? ` · Navy ${c.grasa_navy}%` : ""}` : ""}
            {anterior?.composicion.grasa_pct !== undefined && c.grasa_pct !== undefined ? ` · ${signo(c.grasa_pct - Number(anterior.composicion.grasa_pct))} pts vs anterior` : ""}
          </p>
          <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {tiles.map(([k, v, u, d]) => (
              <div key={k} className="rounded-xl bg-muted/60 p-3">
                <dt className="text-xs text-muted-foreground">{k}</dt>
                <dd className="text-lg font-semibold tabular-nums">
                  {v} <span className="text-xs font-normal text-muted-foreground">{u}</span>
                </dd>
                {d !== null && d !== 0 && <dd className="text-[11px] text-muted-foreground tabular-nums">{signo(d)} vs anterior</dd>}
              </div>
            ))}
          </dl>
          <div className="mt-5 flex flex-wrap gap-2 text-xs">
            <Badge tone={c.imc < 25 ? "ok" : c.imc < 30 ? "warn" : "risk"}>IMC {c.imc}</Badge>
            {r.cinturaTalla && <Badge tone={r.cinturaTalla === "ok" ? "ok" : r.cinturaTalla === "moderado" ? "warn" : "risk"}>Cintura/talla {c.cintura_talla}</Badge>}
            {c.cintura_cadera !== null && c.cintura_cadera !== undefined && <Badge tone={r.cinturaCadera === "ok" ? "ok" : "warn"}>Cintura/cadera {c.cintura_cadera}</Badge>}
            {r.cintura === "riesgo" && <Badge tone="warn">Cintura con riesgo cardiometabólico</Badge>}
            {e.composicion.grasa_visceral != null && <Badge tone={e.composicion.grasa_visceral > 12 ? "risk" : e.composicion.grasa_visceral > 9 ? "warn" : "ok"}>Grasa visceral {e.composicion.grasa_visceral}</Badge>}
          </div>
          {primero && primero.id !== e.id && (
            <p className="mt-4 text-sm">
              Desde el {fecha(primero.fecha)}: <b className="tabular-nums">{signo(e.peso_kg - primero.peso_kg)} kg</b>
              {primero.medidas.cintura && e.medidas.cintura ? (
                <>
                  , cintura <b className="tabular-nums">{signo(e.medidas.cintura - primero.medidas.cintura)} cm</b>
                </>
              ) : null}
              {primero.composicion.grasa_pct !== undefined && c.grasa_pct !== undefined ? (
                <>
                  , grasa <b className="tabular-nums">{signo(c.grasa_pct - Number(primero.composicion.grasa_pct))} pts</b>
                </>
              ) : null}
              .
            </p>
          )}
        </Card>
        <Card>
          <p className="flex items-center gap-2 font-semibold">
            <Ruler className="size-4 text-primary" aria-hidden /> Medidas (cm)
          </p>
          <table className="mt-3 w-full text-sm tabular-nums">
            <tbody className="divide-y">
              {ZONAS.map(([k, nombre]) => {
                const v = e.medidas[k];
                const a = anterior?.medidas[k];
                return (
                  <tr key={k}>
                    <td className="py-2 text-muted-foreground">{nombre}</td>
                    <td className="py-2 text-right font-semibold">{v ?? "—"}</td>
                    <td className="w-20 py-2 text-right text-xs text-muted-foreground">{v && a ? signo(v - a) : ""}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {e.urls?.frente && (
            <div className="mt-4 grid grid-cols-2 gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element -- foto privada con URL firmada */}
              <img src={e.urls.frente} alt="Foto de frente" className="aspect-[3/4] w-full rounded-lg object-cover" />
              {/* eslint-disable-next-line @next/next/no-img-element -- foto privada con URL firmada */}
              {e.urls.perfil && <img src={e.urls.perfil} alt="Foto de perfil" className="aspect-[3/4] w-full rounded-lg object-cover" />}
            </div>
          )}
          <p className="mt-3 text-[11px] text-muted-foreground">
            {e.fuente === "foto"
              ? `Estimación por foto${e.calibracion !== 1 ? " calibrada con cinta" : ""}. Las circunferencias pueden variar ±2–4 cm y la grasa ±4–5 puntos; úsala para ver tendencias con la misma ropa, luz y distancia.`
              : FUENTE[e.fuente]}
          </p>
        </Card>
      </div>
    </section>
  );
}

function Historial({ lista }: { lista: Escaneo[] }) {
  const orden = [...lista].reverse();
  const primero = orden.find((e) => e.urls?.frente);
  const ultimo = [...orden].reverse().find((e) => e.urls?.frente);
  const serie = (f: (e: Escaneo) => number | null | undefined) => orden.flatMap((e) => (f(e) != null ? [{ fecha: e.fecha.slice(0, 10), valor: Number(f(e)) }] : []));
  return (
    <section className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <GraficaLinea titulo="Grasa corporal" subtitulo="% en cada medición" unidad="%" ajustar datos={serie((e) => e.composicion.grasa_pct)} />
        <GraficaLinea titulo="Cintura" subtitulo="cm en cada medición" unidad="cm" ajustar datos={serie((e) => e.medidas.cintura)} />
      </div>
      {primero && ultimo && primero.id !== ultimo.id && (
        <Card>
          <p className="font-semibold">Antes y después</p>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {[primero, ultimo].map((e) => (
              <figure key={e.id}>
                {/* eslint-disable-next-line @next/next/no-img-element -- foto privada con URL firmada */}
                <img src={e.urls!.frente} alt={`Frente, ${fecha(e.fecha)}`} className="aspect-[3/4] w-full rounded-lg object-cover" />
                <figcaption className="mt-1 text-xs text-muted-foreground">
                  {fecha(e.fecha)} · {e.peso_kg} kg · cintura {e.medidas.cintura ?? "—"} cm
                </figcaption>
              </figure>
            ))}
          </div>
        </Card>
      )}
    </section>
  );
}

// ---------------------------------------------------------------- Asistente de escaneo con foto

type Toma = { lienzo: HTMLCanvasElement; blob: Blob; url: string };

function Asistente({ pacienteId, base, calibracion, esMedico, alTerminar, alCancelar }: { pacienteId: string; base: DatosBase; calibracion: number; esMedico?: boolean; alTerminar: (peso: number, cintura: number | null) => Promise<void>; alCancelar: () => void }) {
  const [paso, setPaso] = useState<"frente" | "perfil" | "datos" | "resultado">("frente");
  const [frente, setFrente] = useState<Toma | null>(null);
  const [perfil, setPerfil] = useState<Toma | null>(null);
  const [camara, setCamara] = useState(false);
  const [talla, setTalla] = useState(String(base.talla ?? ""));
  const [peso, setPeso] = useState(String(base.peso ?? ""));
  const [cinta, setCinta] = useState("");
  const [r, setR] = useState<(ResultadoEscaneo & { calibracion: number }) | null>(null);
  const [estado, setEstado] = useState<string | null>(null);
  const [trabajando, setTrabajando] = useState(false);
  const archivo = useRef<HTMLInputElement>(null);

  // Precarga el modelo mientras la persona se acomoda.
  useEffect(() => {
    void cargarModelo().catch(() => {});
  }, []);

  const tomar = async (origen: Blob | HTMLVideoElement) => {
    const t = await prepararImagen(origen);
    if (paso === "frente") {
      setFrente(t);
      setPaso("perfil");
    } else {
      setPerfil(t);
      setPaso("datos");
    }
    setCamara(false);
  };

  const analizar = async () => {
    if (!frente || !perfil) return;
    const d = { tallaCm: Number(talla), pesoKg: Number(peso), sexo: base.sexo, edad: base.edad };
    if (!(d.tallaCm >= 120 && d.tallaCm <= 220) || !(d.pesoKg >= 30 && d.pesoKg <= 300)) return setEstado("Revisa estatura (cm) y peso (kg).");
    setTrabajando(true);
    setEstado("Analizando las fotos en tu dispositivo…");
    try {
      let res = await analizarEscaneo(frente.lienzo, perfil.lienzo, d, calibracion);
      let factor = calibracion;
      // Si se midió la cintura con cinta, se calibra este escaneo y los siguientes.
      const real = Number(cinta);
      if (real >= 40 && real <= 200 && res.medidas.cintura) {
        factor = Math.min(1.3, Math.max(0.7, (real / res.medidas.cintura) * calibracion));
        res = await analizarEscaneo(frente.lienzo, perfil.lienzo, d, factor);
      }
      setR({ ...res, calibracion: factor });
      setPaso("resultado");
      setEstado(null);
    } catch (e) {
      setEstado(e instanceof Error ? e.message : "No se pudieron analizar las fotos.");
    } finally {
      setTrabajando(false);
    }
  };

  const instrucciones = paso === "frente"
    ? ["De frente a la cámara, de pies a cabeza en la foto.", "Brazos ligeramente separados del cuerpo (como letra A) y pies separados al ancho de la cadera.", "Ropa ajustada (licra o ropa interior deportiva), cabello recogido, fondo liso y buena luz.", "Cámara a la altura de la cintura, a 2–3 metros; apoya el teléfono y usa el temporizador."]
    : ["Gira 90° (tu costado hacia la cámara), mirando al frente.", "Brazos rectos, pegados al costado.", "Misma distancia y altura de cámara que la foto de frente."];

  return (
    <Card className="border-primary/30">
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-2 font-semibold">
          <PersonStanding className="size-5 text-primary" aria-hidden /> Escaneo corporal {esMedico ? "del paciente" : ""}
        </p>
        <button type="button" aria-label="Cerrar" onClick={alCancelar} className="text-muted-foreground hover:text-foreground">
          <X className="size-5" aria-hidden />
        </button>
      </div>
      <ol className="mt-3 flex gap-2 text-xs">
        {(["frente", "perfil", "datos", "resultado"] as const).map((p, i) => (
          <li key={p} className={cn("rounded-full px-3 py-1", paso === p ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
            {i + 1}. {{ frente: "Frente", perfil: "Perfil", datos: "Datos", resultado: "Resultado" }[p]}
          </li>
        ))}
      </ol>

      {(paso === "frente" || paso === "perfil") && (
        <div className="mt-5 grid gap-6 md:grid-cols-2">
          <div>
            {camara ? (
              <CamaraCuerpo vista={paso} alCapturar={(v) => void tomar(v)} alCerrar={() => setCamara(false)} />
            ) : (
              <div className="grid aspect-[3/4] place-items-center rounded-xl border-2 border-dashed bg-muted/40">
                <Silueta vista={paso} className="h-3/4 text-primary/30" />
              </div>
            )}
          </div>
          <div>
            <p className="font-semibold">Foto {paso === "frente" ? "de frente" : "de perfil"}</p>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
              {instrucciones.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
            {!camara && (
              <div className="mt-5 flex flex-wrap gap-3">
                <Boton onClick={() => setCamara(true)}>
                  <Camera className="size-4" aria-hidden /> Abrir cámara
                </Boton>
                <Boton variant="secondary" onClick={() => archivo.current?.click()}>
                  <ImageUp className="size-4" aria-hidden /> Subir foto
                </Boton>
              </div>
            )}
            {frente && paso === "perfil" && (
              <div className="mt-5 flex items-center gap-3 text-xs text-muted-foreground">
                {/* eslint-disable-next-line @next/next/no-img-element -- vista previa local */}
                <img src={frente.url} alt="Foto de frente tomada" className="h-20 w-16 rounded object-cover" /> Foto de frente lista.
                <button type="button" className="font-semibold text-primary" onClick={() => setPaso("frente")}>
                  Repetir
                </button>
              </div>
            )}
          </div>
          <input
            ref={archivo}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) void tomar(f);
            }}
          />
        </div>
      )}

      {paso === "datos" && (
        <div className="mt-5 grid gap-6 md:grid-cols-2">
          <div className="grid grid-cols-2 gap-3">
            {frente && (
              // eslint-disable-next-line @next/next/no-img-element -- vista previa local
              <img src={frente.url} alt="Frente" className="aspect-[3/4] w-full rounded-lg object-cover" />
            )}
            {perfil && (
              // eslint-disable-next-line @next/next/no-img-element -- vista previa local
              <img src={perfil.url} alt="Perfil" className="aspect-[3/4] w-full rounded-lg object-cover" />
            )}
          </div>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">La estatura real es la regla con la que se miden las fotos: escríbela con exactitud.</p>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-sm">
                Estatura (cm)
                <input inputMode="decimal" className={campo} value={talla} onChange={(e) => setTalla(e.target.value)} />
              </label>
              <label className="text-sm">
                Peso de hoy (kg)
                <input inputMode="decimal" className={campo} value={peso} onChange={(e) => setPeso(e.target.value)} />
              </label>
            </div>
            <label className="block text-sm">
              Cintura medida con cinta (opcional, a la altura del ombligo)
              <input inputMode="decimal" className={campo} value={cinta} onChange={(e) => setCinta(e.target.value)} placeholder={calibracion !== 1 ? "Ya calibrado; puedes dejarlo vacío" : "Ej. 92"} />
              <span className="mt-1 block text-xs text-muted-foreground">Con una sola medición con cinta, los siguientes escaneos quedan calibrados.</span>
            </label>
            <div className="flex flex-wrap gap-3">
              <Boton onClick={() => void analizar()} disabled={trabajando}>
                {trabajando ? "Analizando…" : "Calcular composición"}
              </Boton>
              <Boton variant="ghost" onClick={() => setPaso("frente")}>
                <RefreshCcw className="size-4" aria-hidden /> Repetir fotos
              </Boton>
            </div>
            {estado && <p className={cn("text-sm", trabajando ? "text-muted-foreground" : "text-risk")}>{estado}</p>}
          </div>
        </div>
      )}

      {paso === "resultado" && r && frente && perfil && (
        <div className="mt-5 space-y-5">
          {r.calidad.avisos.length > 0 && (
            <div className="rounded-xl border border-warn/40 bg-warn-soft/50 p-4 text-sm">
              <p className="flex items-center gap-2 font-semibold text-warn">
                <TriangleAlert className="size-4" aria-hidden /> Calidad del escaneo: {r.calidad.puntaje}/100
              </p>
              <ul className="mt-1 list-disc pl-5">
                {r.calidad.avisos.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            </div>
          )}
          <div className="grid gap-6 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
            <div className="grid grid-cols-2 gap-2">
              <FotoConLineas toma={frente} lineas={r.lineas.filter((l) => l.vista === "frente")} />
              <FotoConLineas toma={perfil} lineas={r.lineas.filter((l) => l.vista === "perfil")} />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Grasa corporal estimada</p>
              <p className="font-heading text-5xl font-medium tabular-nums">
                {r.composicion.grasa_pct}
                <span className="ml-1 text-xl text-muted-foreground">%</span>
              </p>
              <dl className="mt-4 grid grid-cols-3 gap-2 text-sm">
                {ZONAS.map(([k, n]) => (
                  <div key={k} className="rounded-lg bg-muted/60 p-2">
                    <dt className="text-xs text-muted-foreground">{n}</dt>
                    <dd className="font-semibold tabular-nums">{r.medidas[k] ?? "—"} cm</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3 text-sm text-muted-foreground tabular-nums">
                Masa grasa {r.composicion.masa_grasa} kg · libre de grasa {r.composicion.masa_magra} kg · músculo (est.) {r.composicion.musculo} kg
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <Boton
                  disabled={trabajando}
                  onClick={async () => {
                    setTrabajando(true);
                    try {
                      await guardarEscaneo({ pacienteId, fuente: "foto", talla: Number(talla), peso: Number(peso), medidas: r.medidas, composicion: r.composicion, calidad: r.calidad, fotos: { frente: frente.blob, perfil: perfil.blob }, calibracion: r.calibracion });
                      await alTerminar(Number(peso), r.medidas.cintura);
                    } catch {
                      setEstado("No se pudo guardar. Intenta de nuevo.");
                      setTrabajando(false);
                    }
                  }}
                >
                  {trabajando ? "Guardando…" : "Guardar medición"}
                </Boton>
                <Boton variant="ghost" onClick={() => setPaso("frente")}>
                  Repetir fotos
                </Boton>
              </div>
              {estado && <p className="mt-2 text-sm text-risk">{estado}</p>}
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}

function FotoConLineas({ toma, lineas }: { toma: Toma; lineas: Linea[] }) {
  return (
    <div className="relative">
      {/* eslint-disable-next-line @next/next/no-img-element -- vista previa local */}
      <img src={toma.url} alt="" className="w-full rounded-lg" />
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden>
        {lineas.map((l) => (
          <line key={l.zona} x1={l.x1 * 100} x2={l.x2 * 100} y1={l.y * 100} y2={l.y * 100} stroke="var(--color-gold)" strokeWidth={0.8} vectorEffect="non-scaling-stroke" style={{ strokeWidth: 3 }} />
        ))}
      </svg>
    </div>
  );
}

/** Contorno guía para encuadrar el cuerpo. */
function Silueta({ vista, className }: { vista: "frente" | "perfil"; className?: string }) {
  return vista === "frente" ? (
    <svg viewBox="0 0 100 220" className={className} fill="none" stroke="currentColor" strokeWidth={2.5} aria-hidden>
      <circle cx="50" cy="20" r="13" />
      <path d="M50 33v8M30 46q20-8 40 0l6 52M30 46l-6 52M34 100h32M36 100l-4 110M64 100l4 110M50 112v98M30 46q-4 30 4 54h32q8-24 4-54" />
    </svg>
  ) : (
    <svg viewBox="0 0 100 220" className={className} fill="none" stroke="currentColor" strokeWidth={2.5} aria-hidden>
      <circle cx="52" cy="20" r="13" />
      <path d="M50 33v8M42 44q-6 28 0 56M58 44q8 26 2 56M42 100l2 110M60 100l-4 110M50 50v52" />
    </svg>
  );
}

/** Cámara con temporizador de 10 s para poder apoyar el teléfono y alejarse. */
function CamaraCuerpo({ vista, alCapturar, alCerrar }: { vista: "frente" | "perfil"; alCapturar: (v: HTMLVideoElement) => void; alCerrar: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [frontal, setFrontal] = useState(false);
  const [cuenta, setCuenta] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const capturar = useRef(alCapturar);
  useEffect(() => {
    capturar.current = alCapturar;
  });
  useEffect(() => {
    let flujo: MediaStream | null = null;
    let vigente = true;
    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: frontal ? "user" : { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false })
      .then((s) => {
        if (!vigente) return s.getTracks().forEach((t) => t.stop());
        flujo = s;
        if (video.current) {
          video.current.srcObject = s;
          void video.current.play();
        }
      })
      .catch(() => setError("No pudimos abrir la cámara. Revisa el permiso o usa «Subir foto»."));
    return () => {
      vigente = false;
      flujo?.getTracks().forEach((t) => t.stop());
    };
  }, [frontal]);
  useEffect(() => {
    if (cuenta === null) return;
    if (cuenta === 0) {
      if (video.current) capturar.current(video.current);
      return;
    }
    const t = setTimeout(() => setCuenta(cuenta - 1), 1000);
    return () => clearTimeout(t);
  }, [cuenta]);
  if (error) return <p className="text-sm text-risk">{error}</p>;
  return (
    <div className="relative overflow-hidden rounded-xl bg-black">
      <video ref={video} playsInline muted className={cn("aspect-[3/4] w-full object-cover", frontal && "-scale-x-100")} />
      <Silueta vista={vista} className="pointer-events-none absolute inset-x-0 top-[6%] mx-auto h-[88%] text-white/50" />
      {cuenta !== null && cuenta > 0 && <span className="absolute inset-0 grid place-items-center font-heading text-8xl text-white drop-shadow">{cuenta}</span>}
      <div className="absolute inset-x-0 bottom-3 flex items-center justify-center gap-3">
        <button type="button" onClick={() => setCuenta(10)} disabled={cuenta !== null} className="rounded-full bg-white/90 px-4 py-2 text-sm font-semibold text-black disabled:opacity-50">
          Temporizador 10 s
        </button>
        <button type="button" onClick={() => video.current && alCapturar(video.current)} aria-label="Tomar foto ahora" className="size-14 rounded-full border-4 border-white bg-white/30" />
        <button type="button" onClick={() => setFrontal(!frontal)} aria-label="Cambiar de cámara" className="grid size-10 place-items-center rounded-full bg-black/50 text-white">
          <RefreshCcw className="size-4" aria-hidden />
        </button>
      </div>
      <button type="button" onClick={alCerrar} aria-label="Cerrar cámara" className="absolute top-3 right-3 grid size-9 place-items-center rounded-full bg-black/50 text-white">
        <X className="size-5" aria-hidden />
      </button>
    </div>
  );
}

// ---------------------------------------------------------------- Captura manual (báscula de bioimpedancia o cinta)

function Manual({ pacienteId, base, alTerminar, alCancelar }: { pacienteId: string; base: DatosBase; alTerminar: (peso: number, cintura: number | null) => Promise<void>; alCancelar: () => void }) {
  const [fuente, setFuente] = useState<"bioimpedancia" | "manual">("bioimpedancia");
  const [v, setV] = useState<Record<string, string>>({ talla: String(base.talla ?? ""), peso: String(base.peso ?? "") });
  const [estado, setEstado] = useState<string | null>(null);
  // Acepta coma decimal ("75,5"); un texto que no es número cuenta como vacío.
  const n = (k: string) => (v[k] !== undefined ? (parseNumero(v[k]) ?? null) : null);
  const campos: [string, string][] =
    fuente === "bioimpedancia"
      ? [["talla", "Estatura (cm)"], ["peso", "Peso (kg)"], ["grasa", "Grasa corporal (%)"], ["musculo", "Músculo esquelético (kg)"], ["visceral", "Nivel de grasa visceral"], ["agua", "Agua corporal (L)"], ["tmb", "Metabolismo basal (kcal)"], ["cintura", "Cintura (cm)"], ["cadera", "Cadera (cm)"]]
      : [["talla", "Estatura (cm)"], ["peso", "Peso (kg)"], ["cuello", "Cuello (cm)"], ["pecho", "Pecho (cm)"], ["cintura", "Cintura (cm)"], ["cadera", "Cadera (cm)"], ["muslo", "Muslo (cm)"], ["brazo", "Brazo (cm)"]];
  return (
    <Card className="border-primary/30">
      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          {(["bioimpedancia", "manual"] as const).map((f) => (
            <button key={f} type="button" aria-pressed={fuente === f} onClick={() => setFuente(f)} className={cn("h-9 rounded-full border px-4 text-sm font-semibold", fuente === f ? "border-primary bg-primary text-primary-foreground" : "bg-card")}>
              {f === "bioimpedancia" ? "Báscula (InBody u otra)" : "Cinta métrica"}
            </button>
          ))}
        </div>
        <button type="button" aria-label="Cerrar" onClick={alCancelar} className="text-muted-foreground">
          <X className="size-5" aria-hidden />
        </button>
      </div>
      <form
        className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3"
        onSubmit={async (e) => {
          e.preventDefault();
          const talla = n("talla");
          const peso = n("peso");
          if (!talla || !peso) return setEstado("Estatura y peso son obligatorios.");
          if (talla < 120 || talla > 220 || peso < 30 || peso > 300) return setEstado("Revisa estatura (en cm, p. ej. 170) y peso (en kg).");
          const grasaCapturada = n("grasa");
          if (fuente === "bioimpedancia" && grasaCapturada !== null && (grasaCapturada < 2 || grasaCapturada > 70)) return setEstado("Revisa la grasa corporal: va en porcentaje (p. ej. 25.3).");
          const medidas = { cuello: n("cuello"), pecho: n("pecho"), cintura: n("cintura"), cadera: n("cadera"), muslo: n("muslo"), brazo: n("brazo") };
          const d = { tallaCm: talla, pesoKg: peso, sexo: base.sexo, edad: base.edad };
          let composicion: Escaneo["composicion"];
          if (fuente === "bioimpedancia") {
            const grasa = n("grasa");
            const calc = medidas.cintura ? composicionDesde(medidas, d) : null;
            const masaGrasa = grasa !== null ? Math.round(peso * grasa) / 100 : calc?.masa_grasa;
            composicion = { ...(calc ?? {}), grasa_pct: grasa ?? calc?.grasa_pct, masa_grasa: masaGrasa, masa_magra: masaGrasa !== undefined ? Math.round((peso - masaGrasa) * 10) / 10 : undefined, musculo: n("musculo") ?? calc?.musculo, agua: n("agua") ?? calc?.agua, tmb: n("tmb") ?? calc?.tmb, imc: Math.round((peso / (talla / 100) ** 2) * 10) / 10, grasa_visceral: n("visceral") };
          } else {
            if (!medidas.cintura) return setEstado("La cintura es necesaria para estimar la composición.");
            composicion = composicionDesde(medidas, d);
          }
          try {
            await guardarEscaneo({ pacienteId, fuente, talla, peso, medidas, composicion });
            await alTerminar(peso, medidas.cintura);
          } catch {
            setEstado("No se pudo guardar.");
          }
        }}
      >
        {campos.map(([k, etiqueta]) => (
          <label key={k} className="text-sm">
            {etiqueta}
            <input inputMode="decimal" className={campo} value={v[k] ?? ""} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
          </label>
        ))}
        <div className="col-span-full flex items-center gap-3">
          <Boton type="submit">Guardar</Boton>
          {estado && <span className="text-sm text-risk">{estado}</span>}
        </div>
      </form>
    </Card>
  );
}

/** Acceso en Inicio: último escaneo o invitación a hacer el primero. */
export function TarjetaEscaneoInicio() {
  const [ultimo, setUltimo] = useState<Escaneo | null | undefined>(undefined);
  useEffect(() => {
    let vigente = true;
    void import("@/lib/nube").then(({ cliente }) =>
      cliente()
        .auth.getUser()
        .then(async ({ data }) => {
          if (!data.user) return;
          const l = await escaneosDe(data.user.id).catch(() => []);
          if (vigente) setUltimo(l[0] ?? null);
        }),
    );
    return () => {
      vigente = false;
    };
  }, []);
  if (ultimo === undefined) return null;
  return (
    <a href="/composicion" className="group mt-4 block">
      <Card className="flex flex-wrap items-center gap-4 transition-all group-hover:-translate-y-0.5 group-hover:shadow-elevated">
        <span className="grid size-12 place-items-center rounded-xl bg-primary-soft text-primary">
          <PersonStanding className="size-6" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted-foreground">Composición corporal</p>
          <p className="font-semibold">{ultimo ? `${ultimo.composicion.grasa_pct ?? "—"}% grasa · cintura ${ultimo.medidas.cintura ?? "—"} cm · ${fecha(ultimo.fecha)}` : "Escanea tu cuerpo con dos fotos, como una báscula InBody"}</p>
        </div>
        <span className="text-sm font-semibold text-primary">{ultimo ? "Nuevo escaneo" : "Empezar"} →</span>
      </Card>
    </a>
  );
}
