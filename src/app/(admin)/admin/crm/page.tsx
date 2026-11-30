"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, LayoutGrid, List, Plus, Search } from "lucide-react";
import { Indicador } from "@/components/graficas";
import { Badge, Boton, Card, Cargando, PageHeader } from "@/components/kit";
import { contactos as cargarContactos, ETAPAS, guardarContacto, hace, INTERESES, ORIGENES, tareasPendientes, TIPOS, vendedores, type Contacto, type Etapa, type Origen, type TipoContacto, type Vendedor } from "@/lib/crm";
import { useNube } from "@/lib/nube";
import { pesos } from "@/lib/tienda";
import { cn } from "@/lib/utils";

const CAMPO = "mt-1 h-10 w-full rounded-xl border border-input bg-card px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";
const ABIERTAS: Etapa[] = ["nuevo", "contactado", "calificado", "propuesta"];

/** CRM: embudo de contactos por etapa. */
export default function CrmPage() {
  const nube = useNube();
  const router = useRouter();
  const [lista, setLista] = useState<Contacto[] | null>(null);
  const [equipo, setEquipo] = useState<Vendedor[]>([]);
  const [vencidas, setVencidas] = useState(0);
  const [vista, setVista] = useState<"tablero" | "lista">("tablero");
  const [tipo, setTipo] = useState<TipoContacto | "todos">("todos");
  const [quien, setQuien] = useState<"todos" | "mios" | "sin">("todos");
  const [texto, setTexto] = useState("");
  const [nuevo, setNuevo] = useState(false);
  const [ahora] = useState(() => Date.now());

  const cargar = useCallback(() => void cargarContactos().then(setLista), []);
  useEffect(() => {
    let vigente = true;
    void Promise.all([cargarContactos(), vendedores(), tareasPendientes()]).then(([c, v, t]) => {
      if (!vigente) return;
      setLista(c);
      setEquipo(v);
      setVencidas(t.filter((x) => x.vence && Date.parse(x.vence) < Date.now()).length);
    });
    return () => {
      vigente = false;
    };
  }, []);

  const filtrados = useMemo(() => {
    const q = texto.trim().toLowerCase();
    return (lista ?? []).filter(
      (c) =>
        (tipo === "todos" || c.tipo === tipo) &&
        (quien === "todos" || (quien === "mios" ? c.responsable === nube.usuario?.uid : !c.responsable)) &&
        (!q || [c.nombre, c.correo, c.telefono, c.empresa, c.ciudad].some((x) => x?.toLowerCase().includes(q))),
    );
  }, [lista, tipo, quien, texto, nube.usuario?.uid]);

  if (!lista) return <Cargando />;
  const abiertos = lista.filter((c) => ABIERTAS.includes(c.etapa));
  const mes = new Date(ahora);
  const inicioMes = new Date(mes.getFullYear(), mes.getMonth(), 1).getTime();
  const ganadosMes = lista.filter((c) => c.etapa === "ganado" && Date.parse(c.actualizado) >= inicioMes).length;
  const cerrados = lista.filter((c) => c.etapa === "ganado" || c.etapa === "perdido");
  const nombreDe = (id: string | null) => equipo.find((e) => e.user_id === id)?.nombre ?? null;

  const mover = async (c: Contacto, paso: 1 | -1) => {
    const i = ETAPAS.findIndex((e) => e.id === c.etapa) + paso;
    if (i < 0 || i >= ETAPAS.length) return;
    setLista((l) => l?.map((x) => (x.id === c.id ? { ...x, etapa: ETAPAS[i].id } : x)) ?? null);
    await guardarContacto(c.id, { etapa: ETAPAS[i].id });
  };

  return (
    <>
      <PageHeader eyebrow="Comercial" title="CRM" description="Todos tus prospectos y clientes en un embudo. Las solicitudes de la landing y las cuentas nuevas de la app llegan aquí solas.">
        <div className="flex gap-2">
          <Link href="/admin/crm/tareas" className="inline-flex h-10 items-center rounded-xl border bg-card px-4 text-sm font-semibold hover:bg-muted">
            Tareas{vencidas > 0 && <span className="ml-2 rounded-full bg-risk-soft px-2 text-xs text-risk">{vencidas} vencidas</span>}
          </Link>
          <Boton onClick={() => setNuevo(!nuevo)}>
            <Plus className="size-4" aria-hidden /> Nuevo contacto
          </Boton>
        </div>
      </PageHeader>

      {nuevo && (
        <Card className="mb-8">
          <NuevoContacto
            equipo={equipo}
            alCrear={(id) => router.push(`/admin/crm/${id}`)}
            alCancelar={() => setNuevo(false)}
          />
        </Card>
      )}

      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Indicador etiqueta="Prospectos abiertos" valor={String(abiertos.length)} nota={`${lista.length} contactos en total`} />
        <Indicador etiqueta="Valor en el embudo" valor={pesos(abiertos.reduce((s, c) => s + c.valor_estimado, 0))} />
        <Indicador etiqueta="Ganados este mes" valor={String(ganadosMes)} />
        <Indicador etiqueta="Tasa de cierre" valor={cerrados.length ? `${Math.round((cerrados.filter((c) => c.etapa === "ganado").length / cerrados.length) * 100)}%` : "—"} nota="Ganados entre cerrados" />
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label className="relative min-w-56 flex-1">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Buscar por nombre, correo, teléfono o empresa" aria-label="Buscar contactos" className="h-10 w-full rounded-xl border border-input bg-card pr-3 pl-9 text-sm outline-none focus:border-primary" />
        </label>
        <select aria-label="Tipo de contacto" value={tipo} onChange={(e) => setTipo(e.target.value as TipoContacto | "todos")} className="h-10 rounded-xl border border-input bg-card px-3 text-sm">
          <option value="todos">Todos los tipos</option>
          {Object.entries(TIPOS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <select aria-label="Responsable" value={quien} onChange={(e) => setQuien(e.target.value as "todos" | "mios" | "sin")} className="h-10 rounded-xl border border-input bg-card px-3 text-sm">
          <option value="todos">Todos los responsables</option>
          <option value="mios">Mis contactos</option>
          <option value="sin">Sin asignar</option>
        </select>
        <div className="flex rounded-xl bg-muted p-1">
          {(["tablero", "lista"] as const).map((v) => (
            <button key={v} type="button" aria-label={v === "tablero" ? "Vista de tablero" : "Vista de lista"} onClick={() => setVista(v)} className={cn("grid size-8 place-items-center rounded-lg", vista === v && "bg-card shadow-card")}>
              {v === "tablero" ? <LayoutGrid className="size-4" aria-hidden /> : <List className="size-4" aria-hidden />}
            </button>
          ))}
        </div>
      </div>

      {vista === "tablero" ? (
        <div className="-mx-5 overflow-x-auto px-5 pb-4 md:-mx-10 md:px-10">
          <div className="grid min-w-[1100px] grid-cols-6 gap-3">
            {ETAPAS.map((etapa, i) => {
              const columna = filtrados.filter((c) => c.etapa === etapa.id);
              return (
                <section key={etapa.id} aria-label={etapa.nombre} className="rounded-2xl bg-muted/60 p-2">
                  <div className="flex items-center justify-between px-2 py-2">
                    <h2 className="text-sm font-semibold">{etapa.nombre}</h2>
                    <span className="text-xs text-muted-foreground tabular-nums">{columna.length}</span>
                  </div>
                  <p className="px-2 pb-2 text-xs text-muted-foreground">{pesos(columna.reduce((s, c) => s + c.valor_estimado, 0))}</p>
                  <ul className="space-y-2">
                    {columna.slice(0, 60).map((c) => (
                      <li key={c.id} className="rounded-xl border bg-card p-3 shadow-card">
                        <Link href={`/admin/crm/${c.id}`} className="block">
                          <p className="truncate text-sm font-semibold">{c.nombre}</p>
                          <p className="truncate text-xs text-muted-foreground">{c.interes || c.correo || "Sin datos"}</p>
                        </Link>
                        <div className="mt-2 flex flex-wrap items-center gap-1">
                          <Badge tone={c.tipo === "medico" ? "primary" : "neutral"}>{TIPOS[c.tipo]}</Badge>
                          {c.valor_estimado > 0 && <span className="text-xs font-medium">{pesos(c.valor_estimado)}</span>}
                        </div>
                        <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                          <span className="truncate">{nombreDe(c.responsable) ?? "Sin asignar"}</span>
                          <span className="flex">
                            <button type="button" aria-label="Etapa anterior" disabled={i === 0} onClick={() => void mover(c, -1)} className="grid size-6 place-items-center rounded hover:bg-muted disabled:opacity-30">
                              <ChevronLeft className="size-3.5" aria-hidden />
                            </button>
                            <button type="button" aria-label="Siguiente etapa" disabled={i === ETAPAS.length - 1} onClick={() => void mover(c, 1)} className="grid size-6 place-items-center rounded hover:bg-muted disabled:opacity-30">
                              <ChevronRight className="size-3.5" aria-hidden />
                            </button>
                          </span>
                        </div>
                      </li>
                    ))}
                    {columna.length > 60 && <li className="px-2 text-xs text-muted-foreground">y {columna.length - 60} más: usa la búsqueda</li>}
                  </ul>
                </section>
              );
            })}
          </div>
        </div>
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="border-b text-left text-xs text-muted-foreground">
              <tr>
                {["Contacto", "Tipo", "Etapa", "Interés", "Valor", "Responsable", "Último contacto"].map((h) => (
                  <th key={h} className="px-4 py-3 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {filtrados.map((c) => (
                <tr key={c.id} className="hover:bg-muted/40">
                  <td className="px-4 py-3">
                    <Link href={`/admin/crm/${c.id}`} className="font-semibold hover:text-primary">
                      {c.nombre}
                    </Link>
                    <p className="text-xs text-muted-foreground">{c.correo ?? c.telefono}</p>
                  </td>
                  <td className="px-4 py-3">{TIPOS[c.tipo]}</td>
                  <td className="px-4 py-3">{ETAPAS.find((e) => e.id === c.etapa)?.nombre}</td>
                  <td className="px-4 py-3">{c.interes || "—"}</td>
                  <td className="px-4 py-3 tabular-nums">{c.valor_estimado ? pesos(c.valor_estimado) : "—"}</td>
                  <td className="px-4 py-3">{nombreDe(c.responsable) ?? "Sin asignar"}</td>
                  <td className="px-4 py-3">{hace(c.ultimo_contacto)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtrados.length === 0 && <p className="p-6 text-center text-sm text-muted-foreground">No hay contactos con estos filtros.</p>}
        </Card>
      )}
      <button type="button" onClick={cargar} className="mt-4 text-xs text-muted-foreground hover:text-foreground">
        Actualizar
      </button>
    </>
  );
}

function NuevoContacto({ equipo, alCrear, alCancelar }: { equipo: Vendedor[]; alCrear: (id: string) => void; alCancelar: () => void }) {
  const nube = useNube();
  const [f, setF] = useState({ nombre: "", tipo: "paciente" as TipoContacto, correo: "", telefono: "", ciudad: "", empresa: "", origen: "manual" as Origen, interes: "", valor_estimado: 0, responsable: nube.usuario?.uid ?? "" });
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF({ ...f, [k]: v });

  return (
    <form
      className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setError(null);
        setGuardando(true);
        try {
          alCrear(await guardarContacto(null, { ...f, correo: f.correo || null, telefono: f.telefono || null, ciudad: f.ciudad || null, empresa: f.empresa || null, responsable: f.responsable || null }));
        } catch (err) {
          const m = String((err as { message?: string })?.message ?? "");
          setError(m.includes("duplicate") ? "Ya existe un contacto con ese correo." : "No se pudo guardar el contacto.");
          setGuardando(false);
        }
      }}
    >
      <label className="text-sm sm:col-span-2">
        Nombre
        <input required minLength={2} className={CAMPO} value={f.nombre} onChange={(e) => set("nombre", e.target.value)} />
      </label>
      <label className="text-sm">
        Tipo
        <select className={CAMPO} value={f.tipo} onChange={(e) => set("tipo", e.target.value as TipoContacto)}>
          {Object.entries(TIPOS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm">
        Origen
        <select className={CAMPO} value={f.origen} onChange={(e) => set("origen", e.target.value as Origen)}>
          {Object.entries(ORIGENES).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm">
        Correo
        <input type="email" className={CAMPO} value={f.correo} onChange={(e) => set("correo", e.target.value)} />
      </label>
      <label className="text-sm">
        Teléfono / WhatsApp
        <input inputMode="tel" className={CAMPO} value={f.telefono} onChange={(e) => set("telefono", e.target.value)} />
      </label>
      <label className="text-sm">
        Ciudad
        <input className={CAMPO} value={f.ciudad} onChange={(e) => set("ciudad", e.target.value)} />
      </label>
      <label className="text-sm">
        Empresa (opcional)
        <input className={CAMPO} value={f.empresa} onChange={(e) => set("empresa", e.target.value)} />
      </label>
      <label className="text-sm">
        Interés
        <input list="intereses" className={CAMPO} value={f.interes} onChange={(e) => set("interes", e.target.value)} />
        <datalist id="intereses">
          {INTERESES.map((i) => (
            <option key={i} value={i} />
          ))}
        </datalist>
      </label>
      <label className="text-sm">
        Valor estimado (MXN)
        <input type="number" min={0} step="1" className={CAMPO} value={f.valor_estimado || ""} onChange={(e) => set("valor_estimado", Number(e.target.value) || 0)} />
      </label>
      <label className="text-sm">
        Responsable
        <select className={CAMPO} value={f.responsable} onChange={(e) => set("responsable", e.target.value)}>
          <option value="">Sin asignar</option>
          {equipo.map((v) => (
            <option key={v.user_id} value={v.user_id}>
              {v.nombre}
            </option>
          ))}
        </select>
      </label>
      {error && <p className="text-sm text-risk sm:col-span-2 lg:col-span-4">{error}</p>}
      <div className="flex gap-3 sm:col-span-2 lg:col-span-4">
        <Boton type="submit" disabled={guardando}>
          {guardando ? "Guardando…" : "Crear contacto"}
        </Boton>
        <Boton variant="ghost" onClick={alCancelar}>
          Cancelar
        </Boton>
      </div>
    </form>
  );
}
