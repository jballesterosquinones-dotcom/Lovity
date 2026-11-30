"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, CalendarClock, Check, Mail, MessageCircle, Phone, Trash2 } from "lucide-react";
import { Badge, Boton, Card, Cargando, Confirmar, PageHeader, SeccionTitulo } from "@/components/kit";
import {
  ACTIVIDADES,
  actividadesDe,
  borrarContacto,
  completarTarea,
  contacto as leerContacto,
  ETAPAS,
  guardarContacto,
  hace,
  INTERESES,
  ORIGENES,
  registrarActividad,
  resumen360,
  TIPOS,
  vendedores,
  type Actividad,
  type Contacto,
  type Resumen360,
  type TipoActividad,
  type Vendedor,
} from "@/lib/crm";
import { useNube } from "@/lib/nube";
import { pesos } from "@/lib/tienda";
import { cn } from "@/lib/utils";

const CAMPO = "mt-1 h-10 w-full rounded-xl border border-input bg-card px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";
const fechaHora = (iso: string) => new Date(iso).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" });

/** Ficha 360° de un contacto: datos, etapa, actividad en la plataforma, historial y tareas. */
export default function ContactoPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [c, setC] = useState<Contacto | null | undefined>(undefined);
  const [actividades, setActividades] = useState<Actividad[]>([]);
  const [equipo, setEquipo] = useState<Vendedor[]>([]);
  const [r360, setR360] = useState<Resumen360 | null>(null);
  const [guardado, setGuardado] = useState(false);

  const recargarActividades = useCallback(() => void actividadesDe(id).then(setActividades), [id]);
  useEffect(() => {
    let vigente = true;
    void Promise.all([leerContacto(id), actividadesDe(id), vendedores(), resumen360(id)]).then(([x, a, v, r]) => {
      if (!vigente) return;
      setC(x);
      setActividades(a);
      setEquipo(v);
      setR360(r);
    });
    return () => {
      vigente = false;
    };
  }, [id]);

  if (c === undefined) return <Cargando />;
  if (c === null) return <Card>Este contacto ya no existe.</Card>;
  const set = <K extends keyof Contacto>(k: K, v: Contacto[K]) => setC({ ...c, [k]: v });
  const whatsapp = c.telefono ? `https://wa.me/52${c.telefono.replace(/\D/g, "").slice(-10)}` : null;
  const guardar = async () => {
    const { nombre, tipo, correo, telefono, ciudad, empresa, origen, etapa, interes, valor_estimado, responsable, notas, motivo_perdida } = c;
    await guardarContacto(c.id, { nombre, tipo, correo: correo || null, telefono: telefono || null, ciudad: ciudad || null, empresa: empresa || null, origen, etapa, interes, valor_estimado, responsable, notas, motivo_perdida });
    setGuardado(true);
    setTimeout(() => setGuardado(false), 2000);
  };

  return (
    <>
      <Link href="/admin/crm" className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> CRM
      </Link>
      <PageHeader eyebrow={`${TIPOS[c.tipo]} · ${ORIGENES[c.origen]} · desde ${new Date(c.creado).toLocaleDateString("es-MX", { dateStyle: "medium" })}`} title={c.nombre}>
        <div className="flex flex-wrap gap-2">
          {whatsapp && (
            <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center gap-2 rounded-xl border bg-card px-4 text-sm font-semibold hover:bg-muted">
              <MessageCircle className="size-4" aria-hidden /> WhatsApp
            </a>
          )}
          {c.telefono && (
            <a href={`tel:${c.telefono}`} className="inline-flex h-10 items-center gap-2 rounded-xl border bg-card px-4 text-sm font-semibold hover:bg-muted">
              <Phone className="size-4" aria-hidden /> Llamar
            </a>
          )}
          {c.correo && (
            <a href={`mailto:${c.correo}`} className="inline-flex h-10 items-center gap-2 rounded-xl border bg-card px-4 text-sm font-semibold hover:bg-muted">
              <Mail className="size-4" aria-hidden /> Correo
            </a>
          )}
        </div>
      </PageHeader>

      {/* Etapa del embudo */}
      <div className="mb-8 flex flex-wrap gap-1 rounded-xl bg-muted p-1" role="group" aria-label="Etapa">
        {ETAPAS.map((e) => (
          <button
            key={e.id}
            type="button"
            onClick={async () => {
              set("etapa", e.id);
              await guardarContacto(c.id, { etapa: e.id });
            }}
            className={cn("flex-1 rounded-lg px-3 py-2 text-sm font-medium", c.etapa === e.id ? (e.id === "perdido" ? "bg-card text-risk shadow-card" : "bg-primary text-primary-foreground") : "text-muted-foreground hover:bg-card/60")}
          >
            {e.nombre}
          </button>
        ))}
      </div>

      <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr]">
        <div className="space-y-8">
          <section>
            <SeccionTitulo>Datos del contacto</SeccionTitulo>
            <Card>
              <form
                className="grid gap-3 sm:grid-cols-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  void guardar();
                }}
              >
                <label className="text-sm sm:col-span-2">
                  Nombre
                  <input required className={CAMPO} value={c.nombre} onChange={(e) => set("nombre", e.target.value)} />
                </label>
                <label className="text-sm">
                  Correo
                  <input type="email" className={CAMPO} value={c.correo ?? ""} onChange={(e) => set("correo", e.target.value)} />
                </label>
                <label className="text-sm">
                  Teléfono / WhatsApp
                  <input className={CAMPO} value={c.telefono ?? ""} onChange={(e) => set("telefono", e.target.value)} />
                </label>
                <label className="text-sm">
                  Ciudad
                  <input className={CAMPO} value={c.ciudad ?? ""} onChange={(e) => set("ciudad", e.target.value)} />
                </label>
                <label className="text-sm">
                  Empresa
                  <input className={CAMPO} value={c.empresa ?? ""} onChange={(e) => set("empresa", e.target.value)} />
                </label>
                <label className="text-sm">
                  Tipo
                  <select className={CAMPO} value={c.tipo} onChange={(e) => set("tipo", e.target.value as Contacto["tipo"])}>
                    {Object.entries(TIPOS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-sm">
                  Responsable
                  <select className={CAMPO} value={c.responsable ?? ""} onChange={(e) => set("responsable", e.target.value || null)}>
                    <option value="">Sin asignar</option>
                    {equipo.map((v) => (
                      <option key={v.user_id} value={v.user_id}>
                        {v.nombre}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-sm">
                  Interés
                  <input list="intereses-ficha" className={CAMPO} value={c.interes} onChange={(e) => set("interes", e.target.value)} />
                  <datalist id="intereses-ficha">
                    {INTERESES.map((i) => (
                      <option key={i} value={i} />
                    ))}
                  </datalist>
                </label>
                <label className="text-sm">
                  Valor estimado (MXN)
                  <input type="number" min={0} className={CAMPO} value={c.valor_estimado || ""} onChange={(e) => set("valor_estimado", Number(e.target.value) || 0)} />
                </label>
                {c.etapa === "perdido" && (
                  <label className="text-sm sm:col-span-2">
                    Motivo de pérdida
                    <input maxLength={300} className={CAMPO} value={c.motivo_perdida} onChange={(e) => set("motivo_perdida", e.target.value)} />
                  </label>
                )}
                <label className="text-sm sm:col-span-2">
                  Notas
                  <textarea rows={3} maxLength={4000} className={`${CAMPO} h-auto py-2`} value={c.notas} onChange={(e) => set("notas", e.target.value)} />
                </label>
                <div className="flex items-center gap-3 sm:col-span-2">
                  <Boton type="submit">{guardado ? <Check className="size-4" aria-hidden /> : null}{guardado ? "Guardado" : "Guardar cambios"}</Boton>
                  <Confirmar
                    trigger={
                      <Boton variant="ghost">
                        <Trash2 className="size-4" aria-hidden /> Eliminar
                      </Boton>
                    }
                    titulo={`¿Eliminar a ${c.nombre}?`}
                    descripcion="Se borrará el contacto y todo su historial del CRM. Su cuenta en la app (si tiene) no se toca."
                    accion="Eliminar"
                    onConfirmar={() => void borrarContacto(c.id).then(() => router.push("/admin/crm"))}
                  />
                </div>
              </form>
            </Card>
          </section>

          <section>
            <SeccionTitulo>En la plataforma</SeccionTitulo>
            {r360?.cuenta ? (
              <Card className="grid gap-4 text-sm sm:grid-cols-3">
                <Dato etiqueta="Cuenta desde" valor={r360.alta ? new Date(r360.alta).toLocaleDateString("es-MX", { dateStyle: "medium" }) : "—"} />
                <Dato etiqueta="Último acceso" valor={hace(r360.ultimo_acceso ?? null)} />
                <Dato etiqueta="Días activo (30 días)" valor={String(r360.dias_activo_30 ?? 0)} />
                <Dato etiqueta="Perfil de salud" valor={r360.perfil ? "Completo" : "Pendiente"} />
                <Dato etiqueta="Médico" valor={r360.medicos?.length ? r360.medicos.join(", ") : "Sin vincular"} />
                <Dato etiqueta="Consultas" valor={String(r360.citas ?? 0)} />
                <Dato etiqueta="Pedidos pagados" valor={String(r360.pedidos ?? 0)} />
                <Dato etiqueta="Compras totales" valor={pesos(Number(r360.compras ?? 0))} />
              </Card>
            ) : (
              <Card className="text-sm text-muted-foreground">Aún no tiene cuenta en la app. Cuando la cree con este correo, aquí verás su actividad.</Card>
            )}
          </section>
        </div>

        <Historial contactoId={c.id} actividades={actividades} equipo={equipo} alCambiar={recargarActividades} />
      </div>
    </>
  );
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <p>
      <span className="block text-xs text-muted-foreground">{etiqueta}</span>
      {valor}
    </p>
  );
}

function Historial({ contactoId, actividades, equipo, alCambiar }: { contactoId: string; actividades: Actividad[]; equipo: Vendedor[]; alCambiar: () => void }) {
  const nube = useNube();
  const [tipo, setTipo] = useState<TipoActividad>("llamada");
  const [texto, setTexto] = useState("");
  const [vence, setVence] = useState("");
  const [responsable, setResponsable] = useState(nube.usuario?.uid ?? "");
  const [guardando, setGuardando] = useState(false);
  const [ahora] = useState(() => Date.now());
  const nombreDe = (id: string | null) => equipo.find((e) => e.user_id === id)?.nombre ?? "Equipo";
  const tareas = actividades.filter((a) => a.tipo === "tarea" && !a.completada);
  const historial = actividades.filter((a) => a.tipo !== "tarea" || a.completada);

  return (
    <section className="space-y-6">
      <div>
        <SeccionTitulo>Registrar</SeccionTitulo>
        <Card>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!texto.trim()) return;
              setGuardando(true);
              await registrarActividad({ contacto_id: contactoId, tipo, descripcion: texto.trim(), vence: tipo === "tarea" && vence ? new Date(vence).toISOString() : null, responsable: tipo === "tarea" ? responsable || null : nube.usuario?.uid ?? null });
              setTexto("");
              setVence("");
              setGuardando(false);
              alCambiar();
            }}
          >
            <div className="flex flex-wrap gap-1">
              {(Object.keys(ACTIVIDADES) as TipoActividad[]).map((t) => (
                <button key={t} type="button" onClick={() => setTipo(t)} className={cn("rounded-lg px-3 py-1.5 text-sm", tipo === t ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
                  {ACTIVIDADES[t]}
                </button>
              ))}
            </div>
            <textarea
              rows={3}
              maxLength={2000}
              required
              placeholder={tipo === "tarea" ? "¿Qué hay que hacer? p. ej. Llamar para confirmar su plan" : "¿Qué pasó? p. ej. Le interesa Salud integral, pide precio a 12 meses"}
              className={`${CAMPO} h-auto py-2`}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              aria-label="Descripción"
            />
            {tipo === "tarea" && (
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                <label className="text-sm">
                  Vence
                  <input type="datetime-local" className={CAMPO} value={vence} onChange={(e) => setVence(e.target.value)} />
                </label>
                <label className="text-sm">
                  Responsable
                  <select className={CAMPO} value={responsable} onChange={(e) => setResponsable(e.target.value)}>
                    <option value="">Sin asignar</option>
                    {equipo.map((v) => (
                      <option key={v.user_id} value={v.user_id}>
                        {v.nombre}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}
            <Boton type="submit" className="mt-3" disabled={guardando}>
              {guardando ? "Guardando…" : tipo === "tarea" ? "Crear tarea" : "Registrar"}
            </Boton>
          </form>
        </Card>
      </div>

      {tareas.length > 0 && (
        <div>
          <SeccionTitulo cuenta={tareas.length}>Tareas pendientes</SeccionTitulo>
          <div className="space-y-2">
            {tareas.map((t) => {
              const vencida = t.vence && Date.parse(t.vence) < ahora;
              return (
                <Card key={t.id} className="flex items-start gap-3 p-4">
                  <button type="button" aria-label="Marcar como hecha" onClick={() => void completarTarea(t.id, true).then(alCambiar)} className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border-2 border-primary/40 hover:bg-primary-soft" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm">{t.descripcion}</p>
                    <p className={cn("mt-1 flex items-center gap-1 text-xs", vencida ? "text-risk" : "text-muted-foreground")}>
                      <CalendarClock className="size-3.5" aria-hidden />
                      {t.vence ? `${vencida ? "Venció" : "Vence"} ${fechaHora(t.vence)}` : "Sin fecha"} · {nombreDe(t.responsable)}
                    </p>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      <div>
        <SeccionTitulo cuenta={historial.length}>Historial</SeccionTitulo>
        {historial.length === 0 ? (
          <Card className="text-sm text-muted-foreground">Aún no hay interacciones registradas.</Card>
        ) : (
          <ol className="space-y-2">
            {historial.map((a) => (
              <li key={a.id}>
                <Card className="p-4">
                  <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                    <Badge tone={a.tipo === "tarea" ? "ok" : "neutral"}>{a.tipo === "tarea" ? "Tarea hecha" : ACTIVIDADES[a.tipo]}</Badge>
                    <span>
                      {fechaHora(a.creado)} · {nombreDe(a.autor)}
                    </span>
                  </div>
                  <p className="mt-2 text-sm whitespace-pre-wrap">{a.descripcion}</p>
                </Card>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
