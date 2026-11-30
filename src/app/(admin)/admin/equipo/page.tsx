"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Copy, Plus } from "lucide-react";
import { Badge, Boton, Card, Cargando, Confirmar, PageHeader, SeccionTitulo } from "@/components/kit";
import { cliente, tokenDeSesion, useNube } from "@/lib/nube";
import type { RolEquipo } from "@/lib/clinica";

type Integrante = { user_id: string; nombre: string; rol: RolEquipo; activo: boolean; creado: string; correo: string; ultimo_acceso: string | null };

const ROLES: { id: RolEquipo; nombre: string; detalle: string }[] = [
  { id: "direccion", nombre: "Dirección", detalle: "Todo el sistema: indicadores, equipo, comercial, operación y finanzas." },
  { id: "ventas", nombre: "Ventas y atención", detalle: "Solicitudes de pacientes y médicos, CRM y pedidos." },
  { id: "almacen", nombre: "Almacén y logística", detalle: "Productos, inventario, pedidos y envíos." },
  { id: "contabilidad", nombre: "Contabilidad", detalle: "Pedidos, ventas y finanzas." },
  { id: "marketing", nombre: "Marketing", detalle: "Campañas de pauta digital, contenidos y sus resultados." },
];
const CAMPO = "mt-1 h-10 w-full rounded-xl border border-input bg-card px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";

/** Integrantes del equipo y su rol (solo Dirección). */
export default function EquipoPage() {
  const nube = useNube();
  const [lista, setLista] = useState<Integrante[] | null>(null);
  const [abierto, setAbierto] = useState(false);
  const cargar = useCallback(() => void cliente().rpc("resumen_equipo").then(({ data }) => setLista((data ?? []) as Integrante[])), []);

  useEffect(() => {
    let vigente = true;
    void cliente()
      .rpc("resumen_equipo")
      .then(({ data }) => vigente && setLista((data ?? []) as Integrante[]));
    return () => {
      vigente = false;
    };
  }, []);

  if (!lista) return <Cargando />;
  const cambiar = async (id: string, cambios: Partial<Pick<Integrante, "rol" | "activo">>) => {
    await cliente().from("equipo").update(cambios).eq("user_id", id);
    cargar();
  };

  return (
    <>
      <PageHeader eyebrow="Dirección" title="Equipo" description="Quién trabaja en EleviaMD y qué módulos ve cada quien según su rol.">
        <Boton onClick={() => setAbierto(!abierto)}>
          <Plus className="size-4" aria-hidden /> Agregar integrante
        </Boton>
      </PageHeader>

      {abierto && (
        <Card className="mb-8">
          <Alta
            alTerminar={() => {
              setAbierto(false);
              cargar();
            }}
          />
        </Card>
      )}

      <div className="mb-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {ROLES.map((r) => (
          <Card key={r.id} className="p-5">
            <p className="font-semibold">{r.nombre}</p>
            <p className="mt-1 text-sm text-muted-foreground">{r.detalle}</p>
          </Card>
        ))}
      </div>

      <SeccionTitulo cuenta={lista.length}>Integrantes</SeccionTitulo>
      <Card className="divide-y p-0">
        {lista.map((i) => {
          const soyYo = i.user_id === nube.usuario?.uid;
          return (
            <div key={i.user_id} className="flex flex-wrap items-center gap-x-6 gap-y-2 px-6 py-4">
              <div className="min-w-56 flex-1">
                <p className="font-semibold">
                  {i.nombre} {soyYo && <span className="text-sm font-normal text-muted-foreground">(tú)</span>}
                </p>
                <p className="text-sm text-muted-foreground">
                  {i.correo} · {i.ultimo_acceso ? `último acceso ${new Date(i.ultimo_acceso).toLocaleDateString("es-MX", { dateStyle: "medium" })}` : "aún no entra"}
                </p>
              </div>
              <select aria-label={`Rol de ${i.nombre}`} disabled={soyYo} value={i.rol} onChange={(e) => void cambiar(i.user_id, { rol: e.target.value as RolEquipo })} className="h-9 rounded-lg border border-input bg-card px-2 text-sm disabled:opacity-60">
                {ROLES.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.nombre}
                  </option>
                ))}
              </select>
              <Badge tone={i.activo ? "ok" : "neutral"}>{i.activo ? "Activo" : "Suspendido"}</Badge>
              {!soyYo &&
                (i.activo ? (
                  <Confirmar
                    trigger={<Boton variant="ghost">Suspender</Boton>}
                    titulo={`¿Suspender a ${i.nombre}?`}
                    descripcion="Perderá el acceso al sistema de gestión de inmediato. Su cuenta de la app no se borra."
                    accion="Suspender"
                    onConfirmar={() => void cambiar(i.user_id, { activo: false })}
                  />
                ) : (
                  <Boton variant="secondary" onClick={() => void cambiar(i.user_id, { activo: true })}>
                    Reactivar
                  </Boton>
                ))}
            </div>
          );
        })}
      </Card>
    </>
  );
}

function Alta({ alTerminar }: { alTerminar: () => void }) {
  const [form, setForm] = useState({ nombre: "", correo: "", rol: "ventas" as RolEquipo });
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [resultado, setResultado] = useState<{ nuevo: boolean; enlace: string | null } | null>(null);
  const [copiado, setCopiado] = useState(false);

  if (resultado) {
    const mensaje = resultado.enlace
      ? `Hola ${form.nombre}, ya tienes acceso al sistema de gestión de EleviaMD. Activa tu cuenta eligiendo tu contraseña en este enlace (de un solo uso): ${resultado.enlace}\n\nDespués entra en ${window.location.origin}/entrar?modo=entrar con tu correo ${form.correo}.`
      : `Hola ${form.nombre}, ya tienes acceso al sistema de gestión de EleviaMD. Entra en ${window.location.origin}/entrar?modo=entrar con tu cuenta de siempre (${form.correo}).`;
    return (
      <div>
        <p className="flex items-center gap-2 font-semibold text-ok">
          <Check className="size-5" aria-hidden /> {form.nombre} ya es parte del equipo
        </p>
        <p className="mt-3 max-h-40 overflow-y-auto rounded-xl bg-muted px-4 py-3 text-xs whitespace-pre-wrap">{mensaje}</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Boton
            onClick={async () => {
              await navigator.clipboard.writeText(mensaje);
              setCopiado(true);
            }}
          >
            {copiado ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />} {copiado ? "Copiado" : "Copiar mensaje"}
          </Boton>
          <a href={`https://wa.me/?text=${encodeURIComponent(mensaje)}`} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center rounded-xl border bg-card px-4 text-sm font-semibold hover:bg-muted">
            Enviar por WhatsApp
          </a>
          <Boton variant="ghost" onClick={alTerminar}>
            Listo
          </Boton>
        </div>
      </div>
    );
  }

  return (
    <form
      className="grid gap-3 sm:grid-cols-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setError(null);
        setCargando(true);
        try {
          const token = await tokenDeSesion();
          const r = await fetch("/api/admin/equipo", { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify(form) }).catch(() => null);
          if (!r) throw new Error("Sin conexión. Revisa tu internet e intenta de nuevo.");
          const d = (await r.json().catch(() => ({}))) as { nuevo: boolean; enlace: string | null; error?: string };
          if (!r.ok) throw new Error(d.error);
          setResultado(d);
        } catch (err) {
          setError(err instanceof Error && err.message ? err.message : "No se pudo dar de alta.");
        } finally {
          setCargando(false);
        }
      }}
    >
      <label className="text-sm">
        Nombre
        <input required minLength={2} className={CAMPO} value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} />
      </label>
      <label className="text-sm">
        Correo
        <input required type="email" className={CAMPO} value={form.correo} onChange={(e) => setForm({ ...form, correo: e.target.value })} />
      </label>
      <label className="text-sm">
        Rol
        <select className={CAMPO} value={form.rol} onChange={(e) => setForm({ ...form, rol: e.target.value as RolEquipo })}>
          {ROLES.map((r) => (
            <option key={r.id} value={r.id}>
              {r.nombre}
            </option>
          ))}
        </select>
      </label>
      {error && <p className="text-sm text-risk sm:col-span-3">{error}</p>}
      <div className="sm:col-span-3">
        <Boton type="submit" disabled={cargando}>
          {cargando ? "Dando de alta…" : "Dar acceso"}
        </Boton>
      </div>
    </form>
  );
}
