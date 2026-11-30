import { BadgeCheck, BriefcaseMedical, CalendarDays, Languages, MapPin, MessageCircle, Monitor, Phone } from "lucide-react";
import { ENFOQUE_POR_ID, ESPECIALIDADES, type EnfoqueId, type Especialista } from "@/data/especialistas";
import { enlaceMapa, enlaceWhatsApp, iniciales } from "@/lib/especialistas";
import { cn } from "@/lib/utils";

const MODALIDAD = { presencial: "Presencial", en_linea: "En línea", ambas: "Presencial y en línea" };

/**
 * Perfil de un especialista, al estilo de los directorios de salud: foto, cédula, enfoques, experiencia, costo y
 * contacto directo. `ejemplo` lo marca como vista previa (en la página para especialistas); `coinciden` resalta los
 * enfoques que la persona necesita según sus datos.
 */
export function TarjetaEspecialista({ e, ejemplo = false, coinciden = [] }: { e: Especialista; ejemplo?: boolean; coinciden?: EnfoqueId[] }) {
  const esp = ESPECIALIDADES[e.especialidad];
  const wa = enlaceWhatsApp(e);
  const mapa = enlaceMapa(e);
  const Accion = ejemplo ? "span" : "a";
  const enfoques = [...e.enfoques].sort((a, b) => Number(coinciden.includes(b)) - Number(coinciden.includes(a)));

  return (
    <article
      id={`esp-${e.id}`}
      className={cn("scroll-mt-24 overflow-hidden rounded-2xl border bg-card shadow-card", ejemplo && "pointer-events-none select-none")}
    >
      <div className="flex gap-4 p-5 sm:p-6">
        {e.foto ? (
          // eslint-disable-next-line @next/next/no-img-element -- fotos de perfil de tamaño fijo, sin optimización de Next
          <img src={e.foto} alt="" className="size-20 shrink-0 rounded-2xl object-cover sm:size-24" />
        ) : (
          <span
            aria-hidden
            className="grid size-20 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-sidebar to-primary font-heading text-2xl font-medium text-white sm:size-24 sm:text-3xl"
          >
            {iniciales(e.nombre)}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
            {esp.nombre}
            {!ejemplo && (
              <span className="inline-flex items-center gap-1 rounded-full bg-ok-soft px-2 py-0.5 text-xs font-semibold text-ok">
                <BadgeCheck className="size-3.5" aria-hidden /> Verificado
              </span>
            )}
          </p>
          <h3 className="mt-0.5 font-heading text-xl leading-tight font-medium">{e.nombre}</h3>
          <p className="mt-1 text-sm">
            {e.cedula ? (
              <>
                <span className="text-muted-foreground">Cédula:</span> {e.cedula}
                {!ejemplo && (
                  <>
                    {" "}
                    <a
                      href="https://www.cedulaprofesional.sep.gob.mx/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-primary hover:underline"
                    >
                      verificar en la SEP
                    </a>
                  </>
                )}
              </>
            ) : (
              e.certificacion && (
                <>
                  <span className="text-muted-foreground">Certificación:</span> {e.certificacion}
                </>
              )
            )}
          </p>
        </div>
      </div>

      {enfoques.length > 0 && (
        <ul className="flex flex-wrap gap-1.5 px-5 sm:px-6" aria-label="Enfoques">
          {enfoques.map((id) => (
            <li
              key={id}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-medium",
                coinciden.includes(id) ? "border-primary/40 bg-primary-soft text-primary" : "bg-surface text-muted-foreground",
              )}
            >
              {ENFOQUE_POR_ID[id]?.corto ?? id}
            </li>
          ))}
        </ul>
      )}
      {e.descripcion && <p className="px-5 pt-3 text-sm leading-relaxed text-muted-foreground sm:px-6">{e.descripcion}</p>}

      <dl className="mx-5 mt-4 grid grid-cols-2 gap-3 rounded-xl bg-muted/60 p-3 text-sm sm:mx-6 sm:grid-cols-3">
        <Dato icon={BriefcaseMedical} etiqueta="Experiencia" valor={e.experienciaAnios ? `${e.experienciaAnios} años` : "—"} />
        <Dato
          icon={e.modalidad === "en_linea" ? Monitor : MapPin}
          etiqueta="Consulta"
          valor={`${MODALIDAD[e.modalidad]}${e.modalidad !== "en_linea" ? ` · ${e.municipio}` : ""}`}
        />
        <Dato icon={Languages} etiqueta="Idiomas" valor={(e.idiomas?.length ? e.idiomas : ["Español"]).join(", ")} />
      </dl>

      <div className="mt-4 flex flex-col gap-3 border-t px-5 py-4 sm:px-6">
        <div>
          <p className="text-xs text-muted-foreground">Costo de consulta</p>
          <p className="font-semibold whitespace-nowrap">{e.costo || "A consultar"}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {e.agenda && (
            <Accion
              {...(ejemplo ? {} : { href: e.agenda, target: "_blank", rel: "noopener noreferrer" })}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
            >
              <CalendarDays className="size-4" aria-hidden /> Agendar
            </Accion>
          )}
          {wa && (
            <Accion
              {...(ejemplo ? {} : { href: wa, target: "_blank", rel: "noopener noreferrer" })}
              className={cn(
                "inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold",
                e.agenda ? "border bg-card hover:bg-muted" : "bg-primary text-primary-foreground hover:bg-primary/90",
              )}
            >
              <MessageCircle className="size-4" aria-hidden /> WhatsApp
            </Accion>
          )}
          {e.telefono && !ejemplo && (
            <a
              href={`tel:+52${e.telefono.replace(/\D/g, "").slice(-10)}`}
              className="inline-flex h-10 items-center gap-2 rounded-xl border bg-card px-4 text-sm font-semibold hover:bg-muted"
            >
              <Phone className="size-4" aria-hidden /> Llamar
            </a>
          )}
          {mapa && (
            <Accion
              {...(ejemplo ? {} : { href: mapa, target: "_blank", rel: "noopener noreferrer" })}
              className="inline-flex h-10 items-center gap-2 rounded-xl border bg-card px-4 text-sm font-semibold hover:bg-muted"
            >
              <MapPin className="size-4" aria-hidden /> Cómo llegar
            </Accion>
          )}
        </div>
      </div>
      {e.domicilio && e.modalidad !== "en_linea" && <p className="px-5 pb-4 text-xs text-muted-foreground sm:px-6">{e.domicilio}</p>}
    </article>
  );
}

function Dato({ icon: Icon, etiqueta, valor }: { icon: typeof MapPin; etiqueta: string; valor: string }) {
  // dt y dd directos dentro del div del <dl> (así lo esperan los lectores de pantalla); el ícono va dentro del dt.
  return (
    <div className="min-w-0">
      <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Icon className="size-3.5 shrink-0 text-primary" aria-hidden />
        {etiqueta}
      </dt>
      <dd className="mt-0.5 font-medium break-words">{valor}</dd>
    </div>
  );
}
