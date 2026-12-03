"use client";

import { useState } from "react";
import { Check, Copy, ExternalLink, MessageCircle } from "lucide-react";
import { Boton, Card } from "@/components/kit";
import { AREAS, type Area } from "@/data/nutricion-clinica";
import { darDeAltaMedico, type ResultadoAlta } from "@/lib/admin";

const CAMPO = "mt-1 h-10 w-full rounded-xl border border-input bg-card px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";

/** Formulario para aprobar a un médico (desde una solicitud o a mano) y mostrar cómo darle acceso. */
export function AltaMedico({
  inicial,
  solicitud,
  alTerminar,
  alCancelar,
}: {
  inicial?: { correo: string; nombre: string; especialidad: string; telefono?: string | null };
  solicitud?: string;
  alTerminar: () => void;
  alCancelar?: () => void;
}) {
  const [form, setForm] = useState({ correo: inicial?.correo ?? "", nombre: inicial?.nombre ?? "", especialidad: inicial?.especialidad ?? "", cedula: "", area: (/nutri/i.test(inicial?.especialidad ?? "") ? "nutricion" : "medicina_general") as Area });
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [resultado, setResultado] = useState<ResultadoAlta | null>(null);

  if (resultado) return <ResultadoAltaCard resultado={resultado} nombre={form.nombre} correo={form.correo} telefono={inicial?.telefono} alCerrar={alTerminar} />;

  return (
    <form
      className="grid gap-3 sm:grid-cols-2"
      onSubmit={async (e) => {
        e.preventDefault();
        setError(null);
        setCargando(true);
        try {
          setResultado(await darDeAltaMedico({ ...form, solicitud }));
        } catch (err) {
          setError(err instanceof Error ? err.message : "No se pudo dar de alta al médico.");
        } finally {
          setCargando(false);
        }
      }}
    >
      <label className="text-sm">
        Nombre con título
        <input required minLength={3} maxLength={120} placeholder="Dra. Ana López" className={CAMPO} value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} />
      </label>
      <label className="text-sm">
        Correo (será su usuario)
        <input required type="email" className={CAMPO} value={form.correo} onChange={(e) => setForm({ ...form, correo: e.target.value })} />
      </label>
      <label className="text-sm">
        Tipo de profesional
        <select required className={CAMPO} value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value as Area })}>
          {AREAS.map((a) => (
            <option key={a.id} value={a.id}>
              {a.nombre}
            </option>
          ))}
        </select>
        <span className="mt-1 block text-xs text-muted-foreground">Define qué puede indicar: nutrición no receta medicamentos ni péptidos.</span>
      </label>
      <label className="text-sm">
        Especialidad (como aparecerá)
        <input required minLength={3} maxLength={80} className={CAMPO} value={form.especialidad} onChange={(e) => setForm({ ...form, especialidad: e.target.value })} />
      </label>
      <label className="text-sm">
        Cédula profesional
        <input required minLength={4} maxLength={20} inputMode="numeric" className={CAMPO} value={form.cedula} onChange={(e) => setForm({ ...form, cedula: e.target.value })} />
        <a href="https://www.cedulaprofesional.sep.gob.mx/" target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs text-primary">
          Verificar en el Registro Nacional de Profesionistas (SEP) <ExternalLink className="size-3" aria-hidden />
        </a>
      </label>
      {error && <p className="text-sm text-risk sm:col-span-2">{error}</p>}
      <div className="flex gap-3 sm:col-span-2">
        <Boton type="submit" disabled={cargando}>
          {cargando ? "Dando de alta…" : "Aprobar y dar de alta"}
        </Boton>
        {alCancelar && (
          <Boton variant="ghost" onClick={alCancelar}>
            Cancelar
          </Boton>
        )}
      </div>
    </form>
  );
}

function ResultadoAltaCard({ resultado, nombre, correo, telefono, alCerrar }: { resultado: ResultadoAlta; nombre: string; correo: string; telefono?: string | null; alCerrar: () => void }) {
  const [copiado, setCopiado] = useState(false);
  const portal = `${window.location.origin}/entrar?modo=especialista`;
  const mensaje = resultado.contrasena
    ? `Hola ${nombre}, bienvenido(a) a la red de especialistas de Lovity.\n\nEntra al portal de especialistas en ${portal} (botón «Soy especialista Lovity»):\n• Usuario: ${correo}\n• Contraseña: ${resultado.contrasena}\n\nTu código para invitar pacientes es ${resultado.codigo}. Por seguridad, no compartas tu contraseña.`
    : `Hola ${nombre}, ya estás dado(a) de alta en la red de especialistas de Lovity. Entra al portal de especialistas en ${portal} con tu cuenta de siempre (${correo}). Tu código para invitar pacientes es ${resultado.codigo}.`;
  const whatsapp = telefono ? `https://wa.me/52${telefono.replace(/\D/g, "").slice(-10)}?text=${encodeURIComponent(mensaje)}` : `https://wa.me/?text=${encodeURIComponent(mensaje)}`;

  return (
    <Card className="border-ok/40 bg-ok-soft/40">
      <p className="flex items-center gap-2 font-semibold text-ok">
        <Check className="size-5" aria-hidden /> {nombre} ya es especialista de la red
      </p>
      <p className="mt-3 text-sm">
        Código para invitar pacientes: <span className="font-mono text-lg font-semibold tracking-[0.2em] text-primary">{resultado.codigo}</span>
      </p>
      <p className="mt-3 text-sm text-muted-foreground">
        {resultado.contrasena ? (
          <>
            Se creó su cuenta. Usuario: <b>{correo}</b> · Contraseña: <b className="font-mono">{resultado.contrasena}</b>. Envíale este mensaje; la
            contraseña no se vuelve a mostrar.
          </>
        ) : (
          "Ya tenía cuenta: solo necesita entrar con su correo de siempre."
        )}
      </p>
      <p className="mt-3 max-h-40 overflow-y-auto rounded-xl bg-card px-4 py-3 text-xs whitespace-pre-wrap">{mensaje}</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground">
          <MessageCircle className="size-4" aria-hidden /> Enviar por WhatsApp
        </a>
        <Boton
          variant="secondary"
          onClick={async () => {
            await navigator.clipboard.writeText(mensaje);
            setCopiado(true);
          }}
        >
          {copiado ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
          {copiado ? "Copiado" : "Copiar mensaje"}
        </Boton>
        <Boton variant="ghost" onClick={alCerrar}>
          Listo
        </Boton>
      </div>
    </Card>
  );
}
