import Image from "next/image";
import { LeadForm } from "@/components/lead-form";
import { Planes } from "@/components/planes";
import { SiteHeader } from "@/components/site-header";
import { Vial } from "@/components/vial";
import {
  appFeatures,
  assurances,
  benefits,
  contact,
  doctorBenefits,
  faqs,
  images,
  peptides,
  peptideScience,
  pillars,
  qualityTests,
  steps,
  team,
  testimonials,
  treatments,
  trustBadges,
} from "@/content/site";
import logoLight from "../../public/logo-light.png";
import logoDark from "../../public/logo-dark.png";

const pad = (n: number) => String(n).padStart(2, "0");

function Arrow() {
  return (
    <svg aria-hidden width="14" height="14" viewBox="0 0 14 14" fill="none" className="transition group-hover:translate-x-1">
      <path d="M1 7h12m0 0L8 2m5 5-5 5" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

function Button({ href, children, variant = "dark" }: { href: string; children: React.ReactNode; variant?: "dark" | "light" | "outline" }) {
  const styles = {
    dark: "bg-bordeaux text-ivory hover:bg-wine",
    light: "bg-ivory text-bordeaux hover:bg-champagne",
    outline: "border border-current hover:bg-ivory hover:text-bordeaux",
  }[variant];
  return (
    <a href={href} className={`group inline-flex items-center justify-center gap-3 px-8 py-4 eyebrow transition ${styles}`}>
      {children}
      <Arrow />
    </a>
  );
}

function Heading({ eyebrow, title, accent, children, light = false }: { eyebrow: string; title: string; accent?: string; children?: React.ReactNode; light?: boolean }) {
  return (
    <div className="max-w-2xl">
      <p className={`eyebrow ${light ? "text-gold-soft" : "text-gold"}`}>{eyebrow}</p>
      <h2 className="display mt-5 text-3xl sm:text-5xl">
        {title} {accent && <span className={light ? "text-gold-soft" : "text-bordeaux"}>{accent}</span>}
      </h2>
      {children && <p className={`mt-6 text-lg leading-relaxed ${light ? "text-ivory/70" : "text-taupe"}`}>{children}</p>}
    </div>
  );
}

export default function Home() {
  return (
    <main className="overflow-x-hidden">
      <SiteHeader />

      {/* Portada cinematográfica */}
      <section className="relative flex h-[100svh] max-h-[1000px] min-h-[640px] items-end justify-center overflow-hidden bg-espresso text-ivory">
        <Image src={images.hero} alt="Mujer con la piel iluminada por la luz dorada del atardecer" fill priority sizes="100vw" className="photo-grade object-cover object-[50%_30%]" />
        <div className="absolute inset-0 bg-gradient-to-t from-espresso/85 via-espresso/20 to-espresso/10" />
        <div className="relative mx-auto max-w-3xl px-4 pb-20 text-center sm:pb-28">
          <p className="eyebrow text-gold-soft">Control de peso · Diabetes · Prevención con péptidos</p>
          <h1 className="display mt-6 text-4xl sm:text-6xl lg:text-7xl">
            Protocolos para una vida <span className="text-gold-soft">plena</span>
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-ivory/85 sm:text-lg">
            Protocolos con péptidos guiados por médicos a través de telemedicina, con una plataforma que monitorea cada paso
            de tu tratamiento.
          </p>
          <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
            <Button href="#evaluacion" variant="light">Encuentra tu protocolo</Button>
            <p className="text-sm text-ivory/70">Empieza gratis · planes desde $443 MXN al mes</p>
          </div>
        </div>
      </section>

      {/* Protocolos: frascos sobre fondo burdeos */}
      <section id="peptidos" className="bg-bordeaux text-ivory">
        <div className="mx-auto max-w-[1440px] px-4 pt-20 sm:px-10 lg:pt-28">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <Heading light eyebrow="Protocolos EleviaMD" title="Un protocolo." accent="No una moda." />
            <p className="max-w-sm text-sm text-ivory/60">Solo con prescripción médica. Formulados por farmacia con licencia y entregados en empaque discreto.</p>
          </div>
        </div>
        <div className="no-scrollbar mt-12 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-16 sm:px-10">
          {peptides.map((p) => (
            <article key={p.name} className="flex w-[78vw] max-w-[330px] shrink-0 snap-start flex-col sm:w-[330px]">
              <div className="relative flex aspect-[4/5] items-center justify-center overflow-hidden bg-gradient-to-b from-champagne to-blush">
                <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-blush to-transparent" />
                <Vial name={p.name} className="relative h-[72%] w-auto drop-shadow-[0_30px_30px_rgba(31,10,13,0.25)]" />
              </div>
              <div className="flex flex-1 flex-col border-x border-b border-ivory/10 p-6">
                <span className="self-start whitespace-nowrap border border-gold/50 px-2 py-1 text-[0.68rem] uppercase tracking-[0.18em] text-gold-soft">{p.note}</span>
                <h3 className="display mt-4 text-xl">{p.name}</h3>
                <p className="mt-3 flex-1 text-sm leading-relaxed text-ivory/65">{p.text}</p>
                <p className="mt-4 text-xs uppercase tracking-[0.18em] text-ivory/45">{p.form}</p>
                <div className="mt-6 flex items-center gap-5">
                  <a href="#evaluacion" className="whitespace-nowrap bg-ivory px-5 py-3 eyebrow text-bordeaux transition hover:bg-champagne">Empezar</a>
                  <a href="#faq" className="group inline-flex items-center gap-2 whitespace-nowrap eyebrow text-ivory/80 hover:text-ivory">Conocer más <Arrow /></a>
                </div>
              </div>
            </article>
          ))}
        </div>
        <div className="border-t border-ivory/10">
          <div className="mx-auto grid max-w-[1440px] grid-cols-2 gap-y-6 px-4 py-8 sm:px-10 lg:grid-cols-4">
            {assurances.map((a) => (
              <p key={a} className="flex items-center gap-3 text-sm text-ivory/75">
                <span className="text-gold">✦</span>
                {a}
              </p>
            ))}
          </div>
        </div>
      </section>

      {/* Tratamientos */}
      <section id="tratamientos" className="mx-auto max-w-[1440px] px-4 py-24 sm:px-10 lg:py-32">
        <Heading eyebrow="Tratamientos" title="Salud de precisión," accent="a tu medida.">
          Una solución especializada en control de peso y diabetes, y en el cuidado y la prevención de la salud a través de
          péptidos.
        </Heading>
        <div className="mt-16 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {treatments.map((t) => (
            <a key={t.slug} href="#evaluacion" className="group relative block aspect-[3/4] overflow-hidden bg-champagne text-ivory">
              <Image src={t.image} alt={t.name} fill sizes="(min-width:1024px) 25vw, (min-width:640px) 50vw, 100vw" className="photo-grade object-cover transition duration-1000 group-hover:scale-105" />
              <div className="absolute inset-0 bg-gradient-to-t from-espresso/90 via-espresso/25 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-6">
                <p className="eyebrow text-gold-soft">{t.tagline}</p>
                <h3 className="display mt-3 text-2xl">{t.name}</h3>
                <p className="mt-3 max-h-0 overflow-hidden text-sm leading-relaxed text-ivory/80 opacity-0 transition-all duration-500 group-hover:max-h-40 group-hover:opacity-100">
                  {t.description}
                </p>
                <span className="mt-4 inline-flex items-center gap-2 eyebrow">Ver protocolo <Arrow /></span>
              </div>
            </a>
          ))}
        </div>
      </section>

      {/* Cómo funciona: foto a todo lo ancho con tarjeta burdeos */}
      <section id="como-funciona" className="relative overflow-hidden bg-espresso text-ivory">
        <Image src={images.method} alt="Mujer practicando yoga frente al mar al atardecer" fill sizes="100vw" className="photo-grade object-cover opacity-80" />
        <div className="absolute inset-0 bg-gradient-to-r from-espresso/80 via-espresso/30 to-transparent" />
        <div className="relative mx-auto max-w-[1440px] px-4 py-24 sm:px-10 lg:py-32">
          <h2 className="display text-4xl sm:text-6xl">Cómo funciona</h2>
          <div className="mt-12 max-w-xl bg-bordeaux/90 p-8 backdrop-blur-sm sm:p-10">
            <ol className="space-y-7">
              {steps.map((s, i) => (
                <li key={s.title} className="grid grid-cols-[3.5rem_1fr] gap-4 border-b border-ivory/10 pb-7 last:border-0 last:pb-0">
                  <span className="font-serif text-4xl text-gold-soft">{pad(i + 1)}</span>
                  <div>
                    <h3 className="display text-lg">{s.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-ivory/70">{s.text}</p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="mt-10">
              <Button href="#evaluacion" variant="light">Comenzar evaluación</Button>
            </div>
          </div>
        </div>
      </section>

      {/* Lema */}
      <section className="overflow-hidden border-b border-line bg-champagne/60 py-6">
        <div className="flex w-max animate-marquee gap-14 whitespace-nowrap">
          {[...trustBadges, ...trustBadges].map((b, i) => (
            <span key={i} className="eyebrow flex items-center gap-14 text-bordeaux">
              {b}
              <span className="text-gold">✦</span>
            </span>
          ))}
        </div>
      </section>

      {/* Ciencia + calidad */}
      <section className="mx-auto grid max-w-[1440px] gap-16 px-4 py-24 sm:px-10 lg:grid-cols-2 lg:py-32">
        <div>
          <Heading eyebrow="La ciencia de los péptidos" title="La tendencia global en salud," accent="hecha a tu medida." />
          <div className="mt-12 space-y-10">
            {peptideScience.map((s, i) => (
              <div key={s.title} className="grid grid-cols-[3.5rem_1fr] gap-4 border-t border-line pt-8">
                <span className="font-serif text-3xl text-gold">{pad(i + 1)}</span>
                <div>
                  <h3 className="display text-lg">{s.title}</h3>
                  <p className="mt-2 leading-relaxed text-taupe">{s.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="relative flex min-h-[520px] flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-champagne via-blush to-gold-soft">
          <p className="display absolute top-10 text-2xl text-bordeaux">Calidad verificada</p>
          <Vial name="NAD+" className="h-72 w-auto drop-shadow-[0_40px_40px_rgba(31,10,13,0.3)]" />
          <div className="absolute inset-x-6 bottom-8 grid grid-cols-2 gap-3 sm:inset-x-10">
            {qualityTests.map((q) => (
              <span key={q} className="flex items-center gap-3 bg-ivory/80 px-4 py-3 eyebrow text-bordeaux backdrop-blur">
                <span className="text-gold">+</span>
                {q}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Método integral */}
      <section className="bg-champagne/50">
        <div className="mx-auto max-w-[1440px] px-4 py-24 sm:px-10 lg:py-32">
          <Heading eyebrow="Método integral" title="Cinco pilares," accent="un solo propósito.">
            Un tratamiento que entiende tu cuerpo completo, no solo la báscula.
          </Heading>
          <ol className="mt-16 grid gap-px bg-line sm:grid-cols-2 lg:grid-cols-5">
            {pillars.map((p, i) => (
              <li key={p.title} className="bg-ivory p-8">
                <span className="font-serif text-5xl text-gold">{pad(i + 1)}</span>
                <h3 className="display mt-10 text-base">{p.title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-taupe">{p.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Consulta / telemedicina */}
      <section className="grid bg-bordeaux text-ivory lg:grid-cols-2">
        <div className="flex flex-col justify-center px-4 py-20 sm:px-10 lg:px-20">
          <p className="eyebrow text-gold-soft">Telemedicina</p>
          <h2 className="display mt-5 text-3xl sm:text-5xl">¿No sabes por dónde empezar?</h2>
          <p className="mt-6 max-w-md text-lg leading-relaxed text-ivory/70">
            Agenda una videoconsulta con un especialista de la red EleviaMD y construye tu protocolo personalizado desde casa.
          </p>
          <p className="mt-10 font-serif text-5xl">$0<span className="ml-3 font-sans text-sm text-ivory/60">primera evaluación</span></p>
          <div className="mt-10 flex flex-wrap gap-4">
            <Button href="#evaluacion" variant="light">Agendar consulta</Button>
            <Button href="#como-funciona" variant="outline">Cómo funciona</Button>
          </div>
        </div>
        <div className="relative min-h-[420px]">
          <Image src={images.consult} alt="Retrato de una paciente en una videoconsulta" fill sizes="(min-width:1024px) 50vw, 100vw" className="photo-grade object-cover" />
        </div>
      </section>

      {/* App */}
      <section className="bg-espresso text-ivory">
        <div className="mx-auto grid max-w-[1440px] items-center gap-16 px-4 py-24 sm:px-10 lg:grid-cols-2 lg:py-32">
          <div>
            <Heading light eyebrow="La plataforma EleviaMD" title="Tu tratamiento," accent="en la palma de tu mano." />
            <div className="mt-12 grid gap-x-10 gap-y-8 sm:grid-cols-2">
              {appFeatures.map((f) => (
                <div key={f.title} className="border-t border-ivory/15 pt-5">
                  <h3 className="display text-base">{f.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-ivory/60">{f.text}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="flex justify-center">
            <div className="w-[290px] rounded-[2.75rem] border border-gold/30 bg-black p-3 shadow-[0_50px_100px_-30px_rgba(200,161,101,0.35)]">
              <div className="rounded-[2.2rem] bg-ivory p-6 text-espresso">
                <div className="flex items-center justify-between">
                  <Image src={logoDark} alt="Lovity" className="h-8 w-auto" />
                  <span className="h-8 w-8 rounded-full bg-champagne" />
                </div>
                <p className="mt-8 eyebrow text-taupe">Tu progreso · 6 meses</p>
                <p className="mt-2 font-serif text-5xl text-bordeaux">78.8<span className="font-sans text-base text-taupe"> kg</span></p>
                <svg viewBox="0 0 220 80" className="mt-4 w-full" aria-hidden>
                  <path d="M0 10 C40 14, 60 30, 90 36 S150 58, 220 66" fill="none" stroke="#c8a165" strokeWidth="2" />
                  <path d="M0 10 C40 14, 60 30, 90 36 S150 58, 220 66 V80 H0Z" fill="#c8a165" opacity="0.15" />
                </svg>
                <div className="mt-6 grid grid-cols-2 gap-3">
                  {[["Grasa", "28.6%"], ["Glucosa", "96"], ["NAD+", "Día 12"], ["Próxima dosis", "Jue"]].map(([k, v]) => (
                    <div key={k} className="bg-champagne/70 p-3">
                      <p className="text-[0.68rem] uppercase tracking-widest text-taupe">{k}</p>
                      <p className="mt-1 text-lg">{v}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-5 bg-bordeaux p-4 text-ivory">
                  <p className="text-[0.68rem] uppercase tracking-widest text-gold-soft">Mensaje de tu médico</p>
                  <p className="mt-1 text-sm">Excelente semana. Mantengamos la dosis actual.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Planes */}
      <section id="planes" className="mx-auto max-w-[1440px] px-4 py-24 sm:px-10 lg:py-32">
        <Heading eyebrow="Membresía" title="Planes y" accent="precios.">
          Empieza gratis y elige el acompañamiento médico que necesitas. Entre más largo tu plan, menor tu precio mensual.
        </Heading>
        <Planes />
      </section>

      {/* Testimonios */}
      <section className="bg-champagne/50">
        <div className="mx-auto max-w-[1440px] px-4 py-24 sm:px-10 lg:py-32">
          <Heading eyebrow="Resultados reales" title="Historias que" accent="inspiran." />
          <div className="mt-16 grid gap-5 lg:grid-cols-3">
            {testimonials.map((t) => (
              <figure key={t.initials} className="flex flex-col bg-ivory p-8">
                <div className="flex items-center justify-between text-xs text-taupe">
                  <span>{t.initials}</span>
                  <span className="text-gold" aria-label="5 de 5 estrellas">★★★★★</span>
                </div>
                <blockquote className="mt-8 flex-1 font-serif text-2xl leading-snug text-espresso">“{t.quote}”</blockquote>
                <figcaption className="mt-8 border-t border-line pt-5 eyebrow text-bordeaux">{t.detail}</figcaption>
              </figure>
            ))}
          </div>
          <dl className="mt-16 grid grid-cols-2 gap-px bg-line lg:grid-cols-4">
            {benefits.map((b) => (
              <div key={b.label} className="bg-ivory p-8 text-center">
                <dt className="sr-only">{b.label}</dt>
                <dd className="font-serif text-5xl text-bordeaux">{b.value}</dd>
                <dd className="mt-2 eyebrow text-taupe">{b.label}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Equipo médico */}
      <section id="equipo" className="mx-auto max-w-[1440px] px-4 py-24 sm:px-10 lg:py-32">
        <Heading eyebrow="Consejo médico y científico" title="Especialistas que" accent="te conocen por tu nombre.">
          Endocrinólogos, internistas y nutriólogos certificados, con cédula profesional verificable.
        </Heading>
        <div className="mt-16 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {team.map((m, i) => (
            <div key={i}>
              <div className="flex aspect-[4/5] items-center justify-center bg-gradient-to-b from-champagne to-blush font-serif text-6xl text-bordeaux/70">{m.initials}</div>
              <h3 className="display mt-6 text-base">{m.name}</h3>
              <p className="mt-1 text-sm text-taupe">{m.role}</p>
              <p className="mt-2 text-xs uppercase tracking-widest text-gold">{m.license}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Red de médicos (B2B) */}
      <section id="medicos" className="bg-espresso text-ivory">
        <div className="mx-auto grid max-w-[1440px] gap-16 px-4 py-24 sm:px-10 lg:grid-cols-2 lg:py-32">
          <div>
            <Heading light eyebrow="Para médicos" title="Únete a la red" accent="EleviaMD.">
              Buscamos médicos que quieran adoptar nuestra metodología de tratamiento con péptidos y usar nuestro sistema de
              gestión para el monitoreo de salud de sus pacientes.
            </Heading>
            <div className="mt-12 grid gap-x-10 gap-y-8 sm:grid-cols-2">
              {doctorBenefits.map((b) => (
                <div key={b.title} className="border-t border-ivory/15 pt-5">
                  <h3 className="display text-base">{b.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-ivory/60">{b.text}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="flex flex-col">
            <div className="relative min-h-[280px] flex-1">
              <Image src={images.care} alt="Médica revisando el expediente digital de un paciente" fill sizes="(min-width:1024px) 50vw, 100vw" className="photo-grade object-cover" />
            </div>
            <div className="bg-bordeaux p-8 sm:p-10">
              <p className="eyebrow text-gold-soft">Solicitud de afiliación</p>
              <p className="display mb-8 mt-4 text-xl">Conoce la metodología y el sistema de gestión</p>
              <LeadForm profile="medico" />
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto grid max-w-[1440px] gap-16 px-4 py-24 sm:px-10 lg:grid-cols-[1fr_1.4fr] lg:py-32">
        <Heading eyebrow="Preguntas frecuentes" title="Todo lo que" accent="necesitas saber." />
        <div className="border-t border-line">
          {faqs.map((f) => (
            <details key={f.q} className="group border-b border-line py-6">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-lg">
                {f.q}
                <span className="faq-icon text-2xl font-light text-gold transition" aria-hidden>+</span>
              </summary>
              <p className="mt-4 max-w-xl leading-relaxed text-taupe">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Evaluación (Supabase) */}
      <section id="evaluacion" className="relative overflow-hidden bg-bordeaux text-ivory">
        <Image src={images.ritual} alt="" fill sizes="100vw" className="photo-grade object-cover opacity-25" />
        <div className="absolute inset-0 bg-gradient-to-r from-bordeaux via-bordeaux/90 to-bordeaux/60" />
        <div className="relative mx-auto grid max-w-[1440px] gap-16 px-4 py-24 sm:px-10 lg:grid-cols-2 lg:py-32">
          <div>
            <p className="eyebrow text-gold-soft">Evaluación gratuita</p>
            <h2 className="display mt-5 text-4xl sm:text-6xl">
              Tu primer paso <span className="text-gold-soft">empieza hoy.</span>
            </h2>
            <p className="mt-8 max-w-md text-lg text-ivory/75">
              Sin compromiso ni costo inicial. Recibe la recomendación de un especialista en menos de 24 horas.
            </p>
          </div>
          <LeadForm />
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-espresso text-ivory/65">
        <div className="mx-auto max-w-[1440px] px-4 py-20 sm:px-10">
          <div className="grid gap-12 lg:grid-cols-5">
            <div className="lg:col-span-2">
              <Image src={logoLight} alt="Lovity" className="h-16 w-auto" />
              <p className="mt-6 max-w-sm text-sm leading-relaxed">
                Solución especializada en control de peso, diabetes y prevención de la salud a través de péptidos. La marca
                aspiracional del bienestar.
              </p>
              <p className="mt-6 text-sm">{contact.phone} · {contact.email}</p>
              <p className="mt-1 text-sm">{contact.hours}</p>
            </div>
            {[
              ["Tratamientos", treatments.map((t) => t.name)],
              ["Protocolos", peptides.map((p) => p.name)],
              ["Compañía", ["Quiénes somos", "Equipo médico", "Red de médicos", "Blog", ...contact.cities.map((c) => `Clínica digital ${c}`)]],
            ].map(([title, items]) => (
              <div key={title as string}>
                <p className="eyebrow text-gold">{title as string}</p>
                <ul className="mt-6 space-y-3 text-sm">
                  {(items as string[]).map((i) => (
                    <li key={i}>
                      <a href="#" className="transition hover:text-ivory">{i}</a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="mt-16 flex flex-col gap-6 border-t border-ivory/10 pt-8 text-xs leading-relaxed text-ivory/45 lg:flex-row lg:justify-between">
            <p className="max-w-3xl">
              EleviaMD no es un servicio de emergencias. Si tienes una emergencia médica llama al 911. Los resultados varían de
              persona a persona. Los medicamentos se dispensan únicamente con receta médica.
            </p>
            <div className="flex flex-wrap gap-6">
              <a href="#">Aviso de privacidad</a>
              <a href="#">Términos y condiciones</a>
              <a href="#">Avisos COFEPRIS</a>
            </div>
          </div>
          <p className="mt-8 text-xs text-ivory/35">© 2026 EleviaMD. Todos los derechos reservados.</p>
        </div>
      </footer>

      {/* WhatsApp */}
      <a
        href={contact.whatsapp}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Escríbenos por WhatsApp"
        className="fixed bottom-5 right-5 z-50 flex items-center gap-3 border border-gold/40 bg-bordeaux px-5 py-3.5 eyebrow text-ivory shadow-xl transition hover:bg-wine"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
          <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .1-1.3c0-.1-.2-.2-.5-.3Z" />
        </svg>
        Habla con un asesor
      </a>
    </main>
  );
}
