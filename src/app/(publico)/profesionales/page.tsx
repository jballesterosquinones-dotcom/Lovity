"use client";

import { useState } from "react";
import Link from "next/link";
import { BadgeCheck, CircleCheck, FileText, MessageCircle, ShieldCheck, Stethoscope } from "lucide-react";
import { TarjetaEspecialista } from "@/components/especialistas/tarjeta";
import { ENFOQUES, ESPECIALIDADES, IDIOMAS, type EnfoqueId, type EspecialidadId, type Especialista } from "@/data/especialistas";
import { enviarSolicitudEspecialista, type SolicitudEspecialista } from "@/lib/nube";
import { cn } from "@/lib/utils";

const MUNICIPIOS = ["Guadalajara", "Zapopan", "Tlaquepaque", "Tonalá", "Tlajomulco", "Otro"];
const INPUT =
  "mt-1.5 h-11 w-full rounded-xl border border-border bg-surface px-3.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";

const VENTAJAS = [
  {
    icon: Stethoscope,
    titulo: "Pacientes que llegan por sus datos",
    texto: "EleviaMD sugiere el tipo de especialista según los análisis y el perfil de cada persona.",
  },
  {
    icon: FileText,
    titulo: "Llegan con su resumen",
    texto: "La persona puede llevar a la consulta sus análisis, tratamientos, dosis y síntomas en una hoja.",
  },
  {
    icon: MessageCircle,
    titulo: "Contacto directo",
    texto: "Te escriben a tu WhatsApp o te llaman. No intermediamos ni cobramos comisión por consulta.",
  },
  {
    icon: ShieldCheck,
    titulo: "Directorio verificado",
    texto: "Solo publicamos perfiles con cédula profesional verificada en la SEP (o certificación, en entrenadores).",
  },
];

type Campos = Omit<SolicitudEspecialista, "experiencia"> & {
  experiencia: string;
  trampa: string;
  aceptaVerificacion: boolean;
  aceptaPrivacidad: boolean;
};

const MAX_ENFOQUES = 6;

/** Perfil de ejemplo para la vista previa: se reemplaza campo por campo con lo que la persona va escribiendo. */
const EJEMPLO: Especialista = {
  id: "ejemplo",
  nombre: "Dra. Ana Martínez Ruiz",
  especialidad: "endocrinologia",
  cedula: "12345678",
  verificadoEl: "",
  municipio: "Zapopan",
  domicilio: "Av. Patria 1000, consultorio 5",
  modalidad: "ambas",
  whatsapp: "3300000000",
  enfoques: ["obesidad", "glp1", "diabetes"],
  experienciaAnios: 8,
  idiomas: ["Español", "Inglés"],
  costo: "$900 a $1,200",
  agenda: "https://ejemplo.com",
};

const VACIO: Campos = {
  nombre: "",
  especialidad: "",
  cedula: "",
  certificacion: "",
  municipio: "Guadalajara",
  domicilio: "",
  modalidad: "presencial",
  whatsapp: "",
  correo: "",
  sitio: "",
  costo: "",
  descripcion: "",
  enfoques: [],
  experiencia: "",
  idiomas: ["Español"],
  agenda: "",
  trampa: "",
  aceptaVerificacion: false,
  aceptaPrivacidad: false,
};

/** Página pública para que especialistas de Guadalajara soliciten aparecer en el directorio de EleviaMD. */
export default function ProfesionalesPage() {
  const [c, setC] = useState<Campos>(VACIO);
  const [intento, setIntento] = useState(false);
  const [estado, setEstado] = useState<"" | "enviando" | "listo" | "error">("");
  const poner = <K extends keyof Campos>(k: K, v: Campos[K]) => setC((x) => ({ ...x, [k]: v }));
  const esp = c.especialidad ? ESPECIALIDADES[c.especialidad as EspecialidadId] : undefined;
  const pideCedula = esp?.requiere !== "certificacion";
  const telefono = c.whatsapp.replace(/\D/g, "");

  const errores: Partial<Record<keyof Campos, string>> = {};
  if (c.nombre.trim().length < 5) errores.nombre = "Escribe tu nombre completo.";
  if (!esp) errores.especialidad = "Elige tu especialidad.";
  if (pideCedula && !/^\d{7,8}$/.test(c.cedula.trim())) errores.cedula = "La cédula tiene 7 u 8 dígitos.";
  if (!pideCedula && c.certificacion.trim().length < 3) errores.certificacion = "Indica tu certificación (por ejemplo NSCA-CPT, ACSM, NASM).";
  if (telefono.length < 10) errores.whatsapp = "Escribe un número de 10 dígitos.";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c.correo.trim())) errores.correo = "Revisa tu correo.";
  if (c.modalidad !== "en_linea" && c.domicilio.trim().length < 8) errores.domicilio = "Escribe la dirección de tu consultorio.";
  if (c.experiencia && !/^\d{1,2}$/.test(c.experiencia.trim())) errores.experiencia = "Escribe los años con número (0 a 60).";
  if (c.agenda.trim() && !/^https?:\/\/\S+\.\S+/.test(c.agenda.trim())) errores.agenda = "Pega el enlace completo (empieza con https://).";
  if (!c.aceptaVerificacion || !c.aceptaPrivacidad) errores.aceptaPrivacidad = "Necesitamos tu autorización para verificar y publicar tu perfil.";
  const hayErrores = Object.keys(errores).length > 0;

  const enviar = async () => {
    setIntento(true);
    if (hayErrores || estado === "enviando") return;
    // Campo trampa: si un robot lo llenó, se simula el envío sin guardar nada.
    if (c.trampa) return setEstado("listo");
    setEstado("enviando");
    try {
      await enviarSolicitudEspecialista({
        nombre: c.nombre.trim().slice(0, 120),
        especialidad: c.especialidad,
        cedula: pideCedula ? c.cedula.trim() : "",
        certificacion: pideCedula ? "" : c.certificacion.trim().slice(0, 120),
        municipio: c.municipio,
        domicilio: c.domicilio.trim().slice(0, 200),
        modalidad: c.modalidad,
        whatsapp: telefono.slice(-10),
        correo: c.correo.trim().slice(0, 120),
        sitio: c.sitio.trim().slice(0, 200),
        costo: c.costo.trim().slice(0, 60),
        descripcion: c.descripcion.trim().slice(0, 400),
        enfoques: c.enfoques.slice(0, MAX_ENFOQUES),
        experiencia: Math.min(60, Number(c.experiencia.trim()) || 0),
        idiomas: c.idiomas.slice(0, 5),
        agenda: c.agenda.trim().slice(0, 200),
      });
      setEstado("listo");
    } catch {
      setEstado("error");
    }
  };

  const vista: Especialista = {
    ...EJEMPLO,
    nombre: c.nombre.trim() || EJEMPLO.nombre,
    especialidad: (c.especialidad as EspecialidadId) || EJEMPLO.especialidad,
    cedula: pideCedula ? c.cedula.trim() || EJEMPLO.cedula : undefined,
    certificacion: pideCedula ? undefined : c.certificacion.trim() || "NSCA-CPT",
    municipio: !c.nombre.trim() ? EJEMPLO.municipio : c.municipio === "Otro" ? "Guadalajara" : c.municipio,
    domicilio: c.domicilio.trim() || (c.nombre ? undefined : EJEMPLO.domicilio),
    modalidad: !c.nombre.trim() ? EJEMPLO.modalidad : (c.modalidad as Especialista["modalidad"]),
    whatsapp: telefono.length >= 10 ? telefono : EJEMPLO.whatsapp,
    enfoques: c.enfoques.length ? (c.enfoques as EnfoqueId[]) : c.nombre ? [] : EJEMPLO.enfoques,
    experienciaAnios: c.experiencia ? Number(c.experiencia) || undefined : c.nombre ? undefined : EJEMPLO.experienciaAnios,
    idiomas: !c.nombre.trim() ? EJEMPLO.idiomas : c.idiomas,
    costo: c.costo.trim() || (c.nombre ? undefined : EJEMPLO.costo),
    agenda: c.agenda.trim() || (c.nombre ? undefined : EJEMPLO.agenda),
    descripcion: c.descripcion.trim() || undefined,
  };
  const alternar = (lista: string[], x: string, max = 99) =>
    lista.includes(x) ? lista.filter((y) => y !== x) : lista.length < max ? [...lista, x] : lista;

  const error = (k: keyof Campos) => (intento && errores[k] ? <span className="mt-1 block text-xs text-risk">{errores[k]}</span> : null);

  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 md:px-8 md:py-20 lg:grid-cols-[1fr_1.15fr] lg:items-start">
      <div>
        <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">Para especialistas · Guadalajara</p>
        <h1 className="mt-2 font-heading text-4xl leading-tight font-medium tracking-tight md:text-5xl">
          Forma parte del equipo de salud de EleviaMD
        </h1>
        <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
          Médicos, nutriólogos, fisioterapeutas y entrenadores certificados que trabajan con evidencia. Aparecer es gratuito durante el lanzamiento.
        </p>
        <ul className="mt-8 space-y-5">
          {VENTAJAS.map(({ icon: Icon, titulo, texto }) => (
            <li key={titulo} className="flex gap-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
                <Icon className="size-5" aria-hidden />
              </span>
              <span>
                <span className="block font-semibold">{titulo}</span>
                <span className="mt-0.5 block text-sm leading-relaxed text-muted-foreground">{texto}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-8 text-xs leading-relaxed text-muted-foreground">
          No aceptamos perfiles que prometan resultados, que vendan productos o que promuevan sustancias no aprobadas como tratamiento.
        </p>

        <section aria-labelledby="vista-previa" className="mt-10 lg:sticky lg:top-24">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 id="vista-previa" className="text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">
              Así se verá tu perfil
            </h2>
            <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
              {c.nombre.trim() ? "Vista previa con tus datos" : "Ejemplo"}
            </span>
          </div>
          <TarjetaEspecialista e={vista} ejemplo />
          <p className="mt-2 text-xs text-muted-foreground">
            Se actualiza mientras llenas el formulario. Al verificar tu perfil te pediremos una foto profesional; mientras, se muestran tus iniciales.
          </p>
        </section>
      </div>

      <div className="rounded-3xl border bg-card p-6 shadow-card sm:p-8">
        {estado === "listo" ? (
          <div className="py-8 text-center" role="status">
            <CircleCheck className="mx-auto size-12 text-ok" aria-hidden />
            <h2 className="mt-4 font-heading text-2xl font-medium">¡Recibimos tu solicitud!</h2>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
              Verificaremos tu {pideCedula ? "cédula en el registro de la SEP" : "certificación"} y te escribiremos a {c.correo.trim()} antes de
              publicar tu perfil.
            </p>
            <Link href="/" className="mt-6 inline-block text-sm font-semibold text-primary hover:underline">
              Volver a EleviaMD
            </Link>
          </div>
        ) : (
          <form
            className="space-y-5"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              void enviar();
            }}
          >
            <h2 className="font-heading text-2xl font-medium">Solicita aparecer</h2>

            <label className="block text-sm">
              <span className="font-medium">Nombre completo (como aparece en tu cédula)</span>
              <input value={c.nombre} onChange={(e) => poner("nombre", e.target.value)} className={INPUT} autoComplete="name" maxLength={120} />
              {error("nombre")}
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm">
                <span className="font-medium">Especialidad</span>
                <select value={c.especialidad} onChange={(e) => poner("especialidad", e.target.value)} className={INPUT}>
                  <option value="">Elige una</option>
                  {(Object.keys(ESPECIALIDADES) as EspecialidadId[]).map((id) => (
                    <option key={id} value={id}>
                      {ESPECIALIDADES[id].nombre}
                    </option>
                  ))}
                </select>
                {error("especialidad")}
              </label>
              {pideCedula ? (
                <label className="block text-sm">
                  <span className="font-medium">Cédula profesional{esp?.grupo === "medicos" ? " o de especialidad" : ""}</span>
                  <input inputMode="numeric" value={c.cedula} onChange={(e) => poner("cedula", e.target.value)} className={INPUT} maxLength={10} />
                  {error("cedula")}
                </label>
              ) : (
                <label className="block text-sm">
                  <span className="font-medium">Certificación</span>
                  <input
                    value={c.certificacion}
                    onChange={(e) => poner("certificacion", e.target.value)}
                    placeholder="NSCA-CPT, ACSM, NASM…"
                    className={INPUT}
                    maxLength={120}
                  />
                  {error("certificacion")}
                </label>
              )}
            </div>

            <fieldset>
              <legend className="text-sm font-medium">Modalidad</legend>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {[
                  ["presencial", "Presencial"],
                  ["en_linea", "En línea"],
                  ["ambas", "Ambas"],
                ].map(([id, texto]) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={c.modalidad === id}
                    onClick={() => poner("modalidad", id)}
                    className={cn(
                      "rounded-xl border px-4 py-2 text-sm font-medium",
                      c.modalidad === id ? "border-primary bg-primary-soft text-primary" : "bg-surface text-muted-foreground",
                    )}
                  >
                    {texto}
                  </button>
                ))}
              </div>
            </fieldset>

            <div className="grid gap-4 sm:grid-cols-[1fr_2fr]">
              <label className="block text-sm">
                <span className="font-medium">Municipio</span>
                <select value={c.municipio} onChange={(e) => poner("municipio", e.target.value)} className={INPUT}>
                  {MUNICIPIOS.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </label>
              <label className="block text-sm">
                <span className="font-medium">Dirección del consultorio{c.modalidad === "en_linea" ? " (opcional)" : ""}</span>
                <input
                  value={c.domicilio}
                  onChange={(e) => poner("domicilio", e.target.value)}
                  className={INPUT}
                  autoComplete="street-address"
                  maxLength={200}
                />
                {error("domicilio")}
              </label>
            </div>

            <fieldset>
              <legend className="text-sm font-medium">
                Tus enfoques{" "}
                <span className="font-normal text-muted-foreground">(hasta {MAX_ENFOQUES}; nos ayudan a sugerirte con quien más lo necesita)</span>
              </legend>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {ENFOQUES.map((f) => {
                  const activo = c.enfoques.includes(f.id);
                  return (
                    <button
                      key={f.id}
                      type="button"
                      aria-pressed={activo}
                      disabled={!activo && c.enfoques.length >= MAX_ENFOQUES}
                      onClick={() => poner("enfoques", alternar(c.enfoques, f.id, MAX_ENFOQUES))}
                      className={cn(
                        "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-40",
                        activo ? "border-primary bg-primary text-primary-foreground" : "bg-surface text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {f.texto}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div className="grid gap-4 sm:grid-cols-[1fr_2fr]">
              <label className="block text-sm">
                <span className="font-medium">Años de experiencia</span>
                <input
                  inputMode="numeric"
                  value={c.experiencia}
                  onChange={(e) => poner("experiencia", e.target.value)}
                  placeholder="8"
                  className={INPUT}
                  maxLength={2}
                />
                {error("experiencia")}
              </label>
              <fieldset className="text-sm">
                <legend className="font-medium">Idiomas de consulta</legend>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {IDIOMAS.map((idioma) => {
                    const activo = c.idiomas.includes(idioma);
                    return (
                      <button
                        key={idioma}
                        type="button"
                        aria-pressed={activo}
                        onClick={() => poner("idiomas", activo && c.idiomas.length === 1 ? c.idiomas : alternar(c.idiomas, idioma, 5))}
                        className={cn(
                          "h-11 rounded-xl border px-4 text-sm font-medium",
                          activo ? "border-primary bg-primary-soft text-primary" : "bg-surface text-muted-foreground",
                        )}
                      >
                        {idioma}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm">
                <span className="font-medium">WhatsApp para citas</span>
                <input
                  inputMode="tel"
                  value={c.whatsapp}
                  onChange={(e) => poner("whatsapp", e.target.value)}
                  placeholder="33 1234 5678"
                  className={INPUT}
                  autoComplete="tel"
                  maxLength={20}
                />
                {error("whatsapp")}
              </label>
              <label className="block text-sm">
                <span className="font-medium">Correo</span>
                <input
                  type="email"
                  value={c.correo}
                  onChange={(e) => poner("correo", e.target.value)}
                  className={INPUT}
                  autoComplete="email"
                  maxLength={120}
                />
                {error("correo")}
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm">
                <span className="font-medium">Sitio web o redes (opcional)</span>
                <input value={c.sitio} onChange={(e) => poner("sitio", e.target.value)} className={INPUT} maxLength={200} />
              </label>
              <label className="block text-sm">
                <span className="font-medium">Costo aproximado de consulta (opcional)</span>
                <input
                  value={c.costo}
                  onChange={(e) => poner("costo", e.target.value)}
                  placeholder="$800 a $1,200"
                  className={INPUT}
                  maxLength={60}
                />
              </label>
            </div>

            <label className="block text-sm">
              <span className="font-medium">Enlace a tu agenda en línea (opcional)</span>
              <input
                inputMode="url"
                value={c.agenda}
                onChange={(e) => poner("agenda", e.target.value)}
                placeholder="https://www.doctoralia.com.mx/… o tu Calendly"
                className={INPUT}
                maxLength={200}
              />
              <span className="mt-1 block text-xs text-muted-foreground">Si lo pones, tu perfil muestra un botón “Agendar”.</span>
              {error("agenda")}
            </label>

            <label className="block text-sm">
              <span className="font-medium">Cuéntale a los pacientes cómo trabajas (opcional)</span>
              <textarea
                value={c.descripcion}
                onChange={(e) => poner("descripcion", e.target.value)}
                rows={3}
                maxLength={400}
                className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
            </label>

            {/* Campo trampa para robots: invisible para las personas. */}
            <input
              tabIndex={-1}
              autoComplete="off"
              aria-hidden
              className="hidden"
              value={c.trampa}
              onChange={(e) => poner("trampa", e.target.value)}
            />

            <div className="space-y-2 text-sm">
              <label className="flex items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={c.aceptaVerificacion}
                  onChange={(e) => poner("aceptaVerificacion", e.target.checked)}
                  className="mt-1 size-4 accent-[var(--primary)]"
                />
                <span>
                  Declaro que la información es verdadera y autorizo que EleviaMD verifique mi{" "}
                  {pideCedula ? "cédula en el registro público de la SEP" : "certificación"}.
                </span>
              </label>
              <label className="flex items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={c.aceptaPrivacidad}
                  onChange={(e) => poner("aceptaPrivacidad", e.target.checked)}
                  className="mt-1 size-4 accent-[var(--primary)]"
                />
                <span>
                  Acepto el{" "}
                  <Link href="/privacidad" className="font-semibold text-primary underline-offset-2 hover:underline">
                    aviso de privacidad
                  </Link>{" "}
                  y que, una vez aprobada, mi información de contacto profesional aparezca en el directorio.
                </span>
              </label>
              {error("aceptaPrivacidad")}
            </div>

            {estado === "error" && (
              <p role="alert" className="text-sm text-risk">
                No pudimos enviar tu solicitud. Revisa tu conexión e intenta de nuevo.
              </p>
            )}
            {intento && hayErrores && (
              <p role="alert" className="text-sm text-risk">
                Revisa los campos marcados.
              </p>
            )}

            <button
              type="submit"
              disabled={estado === "enviando"}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              <BadgeCheck className="size-4" aria-hidden /> {estado === "enviando" ? "Enviando…" : "Enviar solicitud"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
