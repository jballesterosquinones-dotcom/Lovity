import Link from "next/link";
import { ArrowLeft, ArrowUpRight, FlaskConical, GraduationCap, Microscope, ShieldCheck, Syringe } from "lucide-react";
import { Badge, Card, NivelEvidenciaIndicador, PageHeader, SeccionTitulo } from "@/components/kit";
import { Reconstitucion } from "@/components/peptidos/reconstitucion";
import { FAMILIAS, PEPTIDOS } from "@/data/peptidos";
import type { NivelEvidencia } from "@/lib/tipos";

/**
 * Educación sobre péptidos: qué son, cómo leer la evidencia, qué exigirle a un proveedor, el curso gratuito de
 * Journey Peptides y la lista completa de los péptidos del catálogo. Es una página estática: no usa datos personales.
 */

const CURSO = "https://www.journeybiopeptides.com.mx/certificacion/";

const NIVELES: { nivel: NivelEvidencia; titulo: string; texto: string }[] = [
  {
    nivel: "A",
    titulo: "Evidencia clínica",
    texto:
      "Ensayos en humanos y aprobación regulatoria para una indicación concreta. Su uso lo decide un médico. Ejemplos: semaglutida, tirzepatida, tesamorelina.",
  },
  {
    nivel: "B",
    titulo: "En investigación",
    texto:
      "Se ha estudiado en humanos, pero sin ensayos que confirmen eficacia y seguridad a mediano o largo plazo. Que suba un marcador no significa que mejore tu salud. Ejemplos: retatrutida, cagrilintida.",
  },
  {
    nivel: "C",
    titulo: "Preclínico",
    texto:
      "La evidencia viene de animales o de laboratorio. No hay ensayos robustos en personas y se vende “solo para investigación”. Ejemplos: BPC-157, TB-500, epitalón.",
  },
];

const TONO_TIPO = { "Medicamento aprobado": "primary", "Suplemento alimenticio": "neutral", "En investigación (no aprobado)": "warn" } as const;
const NOMBRE_NIVEL: Record<NivelEvidencia, string> = { A: "Evidencia clínica", B: "En investigación", C: "Preclínico" };

export default function ConocePage() {
  return (
    <div className="mx-auto max-w-4xl">
      <Link href="/peptidos" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Péptidos
      </Link>
      <PageHeader
        eyebrow="Investigación y educación"
        title="Conoce más de los péptidos"
        description="Qué son, por qué no todos valen lo mismo y cómo distinguir el que tiene ciencia detrás del que solo tiene marketing."
      />

      <div className="space-y-12">
        <section aria-labelledby="que-son">
          <SeccionTitulo id="que-son">Lo básico</SeccionTitulo>
          <div className="grid gap-4 md:grid-cols-3">
            <Concepto icon={Microscope} titulo="Cadenas cortas de aminoácidos">
              Un péptido es una cadena de aminoácidos, como una proteína pero más corta (menos de unos 50). De esa longitud dependen cuánto dura en el
              cuerpo y cómo entra a la sangre.
            </Concepto>
            <Concepto icon={Syringe} titulo="Por eso casi todos se inyectan">
              El estómago está hecho para romper cadenas de aminoácidos: un péptido tragado se digiere antes de actuar. Las excepciones son pocas,
              como el colágeno hidrolizado, que actúa precisamente por sus fragmentos.
            </Concepto>
            <Concepto icon={FlaskConical} titulo="No todos son lo mismo">
              Bajo la palabra “péptido” conviven medicamentos con años de ensayos y sustancias probadas solo en roedores. Meterlos en el mismo saco es
              el error más común, y el más caro.
            </Concepto>
          </div>
        </section>

        <section aria-labelledby="evidencia">
          <SeccionTitulo id="evidencia">Cómo leemos la evidencia</SeccionTitulo>
          <p className="mb-4 max-w-2xl text-sm text-muted-foreground">
            Cada péptido del módulo lleva su nivel. No es un adorno: cambia por completo lo que se puede afirmar de él y lo que te recomendamos.
          </p>
          <div className="grid gap-4 md:grid-cols-3">
            {NIVELES.map((n) => (
              <Card key={n.nivel}>
                <div className="flex items-center gap-2">
                  <NivelEvidenciaIndicador nivel={n.nivel} />
                  <p className="font-semibold">{n.titulo}</p>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{n.texto}</p>
              </Card>
            ))}
          </div>
        </section>

        <section aria-labelledby="proveedor">
          <SeccionTitulo id="proveedor">Qué exigirle a quien te lo venda</SeccionTitulo>
          <Card>
            <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
              Un medicamento aprobado se compra en farmacia con receta. Para todo lo demás, tres datos separan a un proveedor serio del resto, y los
              tres deberían estar publicados, no entregarse solo si los pides:
            </p>
            <ul className="mt-4 grid gap-3 sm:grid-cols-3">
              {[
                ["Pureza", "El porcentaje que sale del análisis por HPLC, con el método declarado. “Alta pureza” no es un dato, es un adjetivo."],
                [
                  "Contenido neto",
                  "Cuánto péptido real hay en el frasco frente a sales y agua. Es el dato que casi nadie publica y el que más cambia lo que recibes.",
                ],
                ["Número de lote", "Sin lote, los dos datos anteriores no corresponden a nada verificable. Los tres van juntos o no valen."],
              ].map(([t, d]) => (
                <li key={t} className="rounded-xl bg-muted/60 p-4">
                  <p className="flex items-center gap-1.5 text-sm font-semibold">
                    <ShieldCheck className="size-4 text-primary" aria-hidden /> {t}
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{d}</p>
                </li>
              ))}
            </ul>
          </Card>
        </section>

        <section id="reconstitucion" aria-labelledby="como-se-reconstituye" className="scroll-mt-24">
          <SeccionTitulo id="como-se-reconstituye">Cómo se reconstituye un péptido en polvo</SeccionTitulo>
          <p className="mb-4 max-w-2xl text-sm text-muted-foreground">
            Los péptidos no aprobados se venden como polvo liofilizado que hay que disolver antes de usarlo. Si tu médico te indicó uno, esto es lo
            que evita contaminarlo, dañarlo o equivocarte de dosis.
          </p>
          <Reconstitucion />
        </section>

        <section aria-labelledby="curso">
          <SeccionTitulo id="curso">Para ir a fondo</SeccionTitulo>
          <div className="relative overflow-hidden rounded-3xl bg-sidebar p-6 text-white shadow-card sm:p-8">
            <div className="pointer-events-none absolute -top-20 -right-20 size-72 rounded-full bg-sidebar-accent/20 blur-3xl" aria-hidden />
            <div className="relative flex flex-col gap-6 md:flex-row md:items-center">
              <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-white/10 text-sidebar-accent">
                <GraduationCap className="size-7" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold tracking-[0.14em] text-sidebar-accent uppercase">Curso gratuito · Journey Peptides</p>
                <h3 className="mt-1 font-heading text-2xl font-medium">Certificación en Ciencia de Péptidos</h3>
                <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/75">
                  Once módulos y unas seis horas de estudio: de la molécula a cómo leer un estudio, pasando por reconstitución, seguridad y cada
                  familia terapéutica. Con evaluación por módulo y certificado con folio verificable.
                </p>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-white/60">
                  <span>11 módulos</span>
                  <span>77 lecciones</span>
                  <span>~6 h</span>
                  <span>Registro gratuito</span>
                </div>
              </div>
              <a
                href={CURSO}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-sidebar-accent px-5 text-sm font-semibold text-sidebar transition hover:bg-sidebar-accent/90"
              >
                Entrar al curso <ArrowUpRight className="size-4" aria-hidden />
              </a>
            </div>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Se abre en el sitio de Journey Peptides, que pide un registro gratuito. La certificación acredita formación continua; no habilita para
            prescribir.
          </p>
        </section>

        <section aria-labelledby="lista">
          <SeccionTitulo id="lista" cuenta={PEPTIDOS.filter((p) => !p.noEsPeptido).length}>
            Todos los péptidos del módulo
          </SeccionTitulo>
          <p className="mb-6 max-w-2xl text-sm text-muted-foreground">
            Agrupados por familia. Cada uno enlaza a su ficha, donde verás la evaluación según tus propios datos, su revisión de seguridad y lo que se
            conoce de su uso.
          </p>
          <div className="space-y-8">
            {FAMILIAS.map((f) => {
              const lista = PEPTIDOS.filter((p) => p.familia === f.id);
              if (!lista.length) return null;
              return (
                <div key={f.id}>
                  <h3 className="font-semibold">{f.nombre}</h3>
                  <p className="mt-0.5 mb-3 text-sm text-muted-foreground">{f.descripcion}</p>
                  <Card className="p-0">
                    <ul className="divide-y">
                      {lista.map((p) => (
                        <li key={p.id}>
                          <Link href={`/peptidos#p-${p.id}`} className="flex items-start gap-4 px-5 py-4 transition-colors hover:bg-muted/50 sm:px-6">
                            <span className="min-w-0 flex-1">
                              <span className="flex flex-wrap items-center gap-2">
                                <span className="font-semibold">{p.nombre}</span>
                                <Badge tone={TONO_TIPO[p.tipo]}>{p.tipo}</Badge>
                                {p.noEsPeptido && <Badge tone="neutral">No es un péptido</Badge>}
                              </span>
                              <span className="mt-0.5 block text-sm text-muted-foreground">{p.clase}</span>
                              {p.alias && p.alias.length > 0 && (
                                <span className="mt-0.5 block text-xs text-muted-foreground">También: {p.alias.join(", ")}</span>
                              )}
                            </span>
                            <span
                              className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground"
                              title={`Evidencia nivel ${p.evidencia.nivel}`}
                            >
                              <NivelEvidenciaIndicador nivel={p.evidencia.nivel} />
                              <span className="hidden sm:inline">{NOMBRE_NIVEL[p.evidencia.nivel]}</span>
                              <span className="sr-only sm:hidden">{NOMBRE_NIVEL[p.evidencia.nivel]}</span>
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </Card>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}

function Concepto({ icon: Icon, titulo, children }: { icon: typeof Microscope; titulo: string; children: React.ReactNode }) {
  return (
    <Card>
      <span className="grid size-10 place-items-center rounded-xl bg-primary-soft text-primary">
        <Icon className="size-5" aria-hidden />
      </span>
      <p className="mt-3 font-semibold">{titulo}</p>
      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{children}</p>
    </Card>
  );
}
