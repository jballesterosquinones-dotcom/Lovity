"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Copy, MessageCircle, UserPlus } from "lucide-react";
import { Boton, Card, PageHeader, SeccionTitulo } from "@/components/kit";
import { useRol } from "@/lib/clinica";
import { tokenDeSesion } from "@/lib/nube";

const CAMPO = "mt-1 h-11 w-full rounded-xl border border-input bg-card px-3 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";

type Alta = { paciente_id: string; correo: string; contrasena: string; telefono: string | null; nombre: string };

/** Alta de pacientes nuevos y código/enlace para que los pacientes con cuenta autoricen al especialista. */
export default function InvitarPage() {
  const { medico } = useRol();
  const [copiado, setCopiado] = useState<string | null>(null);
  const [form, setForm] = useState({ nombre: "", correo: "", telefono: "", consentimiento: false });
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [alta, setAlta] = useState<Alta | null>(null);
  if (!medico) return null;

  const enlace = `${window.location.origin}/mi-medico?codigo=${medico.codigo}`;
  const mensaje = `Hola, soy ${medico.nombre}. Para darte seguimiento en Lovity, abre este enlace y acepta compartir tu expediente conmigo: ${enlace}`;
  const copiar = async (texto: string, cual: string) => {
    await navigator.clipboard.writeText(texto);
    setCopiado(cual);
    setTimeout(() => setCopiado(null), 2000);
  };

  async function darDeAlta(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setCargando(true);
    try {
      const token = await tokenDeSesion();
      const r = await fetch("/api/medico/pacientes", { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify(form) }).catch(() => null);
      if (!r) throw new Error("Sin conexión. Revisa tu internet e intenta de nuevo.");
      const datos = (await r.json().catch(() => ({}))) as Partial<Alta> & { error?: string };
      if (!r.ok || !datos.contrasena) throw new Error(datos.error ?? "No se pudo dar de alta al paciente.");
      setAlta({ ...(datos as Alta), nombre: form.nombre.trim() });
      setForm({ nombre: "", correo: "", telefono: "", consentimiento: false });
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo dar de alta al paciente.");
    } finally {
      setCargando(false);
    }
  }

  const bienvenida = alta
    ? `Hola ${alta.nombre}, soy ${medico.nombre}. Ya tienes tu cuenta en Lovity para que te dé seguimiento.\n\nEntra en ${window.location.origin}/entrar?modo=entrar (botón «Ya tengo cuenta»):\n• Usuario: ${alta.correo}\n• Contraseña: ${alta.contrasena}\n\nAl entrar, completa tu perfil. Por seguridad, no compartas tu contraseña.`
    : "";

  return (
    <>
      <PageHeader
        eyebrow="Portal de especialistas"
        title="Pacientes nuevos"
        description="Da de alta a un paciente nuevo con usuario y contraseña, o invita a quien ya tiene cuenta para que te autorice desde su app."
      />

      <section className="mb-10">
        <SeccionTitulo>Dar de alta un paciente nuevo</SeccionTitulo>
        {alta ? (
          <Card className="border-ok/40 bg-ok-soft/40">
            <p className="flex items-center gap-2 font-semibold text-ok">
              <Check className="size-5" aria-hidden /> {alta.nombre} ya es tu paciente
            </p>
            <p className="mt-3 text-sm">
              Usuario: <b>{alta.correo}</b> · Contraseña: <b className="font-mono">{alta.contrasena}</b>
            </p>
            <p className="mt-2 text-sm text-muted-foreground">Envíale este mensaje. La contraseña no se vuelve a mostrar.</p>
            <p className="mt-3 max-h-48 overflow-y-auto rounded-xl bg-card px-4 py-3 text-xs whitespace-pre-wrap">{bienvenida}</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <a
                href={alta.telefono ? `https://wa.me/52${alta.telefono}?text=${encodeURIComponent(bienvenida)}` : `https://wa.me/?text=${encodeURIComponent(bienvenida)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground"
              >
                <MessageCircle className="size-4" aria-hidden /> Enviar por WhatsApp
              </a>
              <Boton variant="secondary" onClick={() => void copiar(bienvenida, "bienvenida")}>
                {copiado === "bienvenida" ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
                {copiado === "bienvenida" ? "Copiado" : "Copiar mensaje"}
              </Boton>
              <Link href={`/medico/pacientes/${alta.paciente_id}`} className="inline-flex h-10 items-center rounded-xl border bg-card px-4 text-sm font-semibold hover:bg-muted">
                Ver su expediente
              </Link>
              <Boton variant="ghost" onClick={() => setAlta(null)}>
                Dar de alta otro
              </Boton>
            </div>
          </Card>
        ) : (
          <Card>
            <form className="grid gap-4 sm:grid-cols-2" onSubmit={darDeAlta}>
              <label className="text-sm font-medium sm:col-span-2">
                Nombre completo
                <input required minLength={3} maxLength={120} className={CAMPO} value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} />
              </label>
              <label className="text-sm font-medium">
                Correo (será su usuario)
                <input required type="email" autoComplete="off" className={CAMPO} value={form.correo} onChange={(e) => setForm({ ...form, correo: e.target.value })} />
              </label>
              <label className="text-sm font-medium">
                WhatsApp (opcional)
                <input type="tel" inputMode="tel" placeholder="33 1234 5678" className={CAMPO} value={form.telefono} onChange={(e) => setForm({ ...form, telefono: e.target.value })} />
              </label>
              <label className="flex items-start gap-3 rounded-xl bg-muted/50 p-3 text-sm sm:col-span-2">
                <input
                  type="checkbox"
                  required
                  checked={form.consentimiento}
                  onChange={(e) => setForm({ ...form, consentimiento: e.target.checked })}
                  className="mt-0.5 size-5 shrink-0 cursor-pointer rounded-md accent-[var(--primary)]"
                />
                <span>
                  El paciente me autorizó en consulta a crear su cuenta y a ver su expediente, y le informé del{" "}
                  <a href="/privacidad" target="_blank" className="font-semibold text-primary hover:underline">
                    aviso de privacidad
                  </a>
                  . Puede retirar la autorización cuando quiera desde su app.
                </span>
              </label>
              {error && <p className="text-sm text-risk sm:col-span-2">{error}</p>}
              <div className="sm:col-span-2">
                <Boton type="submit" disabled={cargando || !form.consentimiento}>
                  <UserPlus className="size-4" aria-hidden />
                  {cargando ? "Dando de alta…" : "Dar de alta y generar acceso"}
                </Boton>
              </div>
            </form>
          </Card>
        )}
      </section>

      <SeccionTitulo>Invitar a un paciente que ya tiene cuenta</SeccionTitulo>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <p className="text-sm text-muted-foreground">Tu código de especialista</p>
          <p className="mt-3 font-heading text-6xl font-medium tracking-[0.2em] text-primary">{medico.codigo}</p>
          <p className="mt-4 text-sm text-muted-foreground">El paciente lo escribe en la sección “Mi especialista” de su app (abajo, en “¿Tu especialista te dio un código?”).</p>
          <Boton variant="secondary" className="mt-6" onClick={() => void copiar(medico.codigo, "codigo")}>
            {copiado === "codigo" ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
            {copiado === "codigo" ? "Copiado" : "Copiar código"}
          </Boton>
        </Card>
        <Card>
          <p className="text-sm text-muted-foreground">Enlace de invitación</p>
          <p className="mt-3 break-all rounded-xl bg-muted px-4 py-3 text-sm">{enlace}</p>
          <p className="mt-4 text-sm text-muted-foreground">Si el paciente aún no tiene cuenta, el enlace le pide crearla y después lo vincula contigo.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Boton onClick={() => void copiar(enlace, "enlace")}>
              {copiado === "enlace" ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
              {copiado === "enlace" ? "Copiado" : "Copiar enlace"}
            </Boton>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(mensaje)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center gap-2 rounded-xl border bg-card px-4 text-sm font-semibold shadow-card hover:bg-muted"
            >
              <MessageCircle className="size-4" aria-hidden /> Enviar por WhatsApp
            </a>
          </div>
        </Card>
      </div>
    </>
  );
}
