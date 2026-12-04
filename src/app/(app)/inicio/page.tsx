"use client";

import Link from "next/link";
import { AlertTriangle, ArrowRight, ArrowUpRight, Check, ClipboardList, FileUp, FlaskConical, HeartPulse, Scale, ShieldCheck, Sparkles, Sun } from "lucide-react";
import { EdadBiologicaHero } from "@/components/edad-biologica";
import { Badge, Card, Cargando, Cifra, EstadoBadge, EstadoPunto, MetaBadge, SeccionTitulo } from "@/components/kit";
import { BIOMARCADOR_POR_CLAVE } from "@/data/biomarcadores";
import { estadoImc, evaluarBiomarcador, formatoNumero, hoyISO, puntajesHabitos, valoresActuales, valoresParaMedico } from "@/lib/calculos";
import { ConectarOuraInicio } from "@/components/progreso/dispositivos";
import { TuDiaResumen } from "@/components/progreso/tu-dia";
import { URGENCIAS } from "@/data/guias";
import { crearContexto, recomendacionesDescanso, recomendacionesEjercicio, recomendacionesNutricion } from "@/lib/motor";
import { calcularLongevidad } from "@/lib/longevidad";
import { proximoEstudio } from "@/lib/seguimiento";
import { calcularCompletitud } from "@/lib/completitud";
import { DatosCompletos } from "@/components/datos-completos";
import { ProximoEstudioCard } from "@/components/seguimiento";
import { TarjetaGlucosaInicio } from "@/components/diabetes-panel";
import { TarjetaHistoriaPaciente } from "@/components/historia-tarjetas";
import { TarjetaEspecialistaInicio, TarjetaFotosInicio } from "@/components/especialista-inicio";
import { TarjetaEscaneoInicio } from "@/components/composicion-corporal";
import { calcularPrioridades } from "@/lib/prioridades";
import { useDatos } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { Datos } from "@/lib/tipos";

export default function InicioPage() {
  const datos = useDatos();
  if (!datos) return <Cargando />;
  return datos.perfil ? <Tablero datos={datos} /> : <Bienvenida />;
}

function Pasos({ datos }: { datos: Datos | null }) {
  const pasos = [
    {
      icon: ClipboardList,
      title: "Cuéntanos de ti",
      description: "Datos básicos, salud, metas y un cuestionario corto de hábitos.",
      time: "5 min",
      href: "/perfil/cuestionario",
      hecho: !!datos?.perfil && !!datos?.habitos,
    },
    {
      icon: FileUp,
      title: "Captura tu estudio de sangre",
      description: "Copia los valores de tu laboratorio. Con los que tengas empezamos.",
      time: "5 min",
      href: "/resultados/capturar",
      hecho: !!datos?.mediciones.length,
    },
    {
      icon: Sparkles,
      title: "Recibe tus prioridades",
      description: "Qué es lo más importante para ti hoy, qué hacer y qué evitar, con la ciencia detrás.",
      time: "Al instante",
      href: "/plan",
      hecho: !!datos?.perfil && !!datos?.habitos && !!datos?.mediciones.length,
    },
  ];
  const completados = pasos.filter((p) => p.hecho).length;

  return (
    <section aria-labelledby="pasos">
      <div className="mb-3 flex items-center justify-between gap-4">
        <SeccionTitulo id="pasos">Tu camino</SeccionTitulo>
        <span className="mb-3 text-xs font-medium text-muted-foreground tabular-nums">{completados} de 3 completados</span>
      </div>
      <div className="mb-4 h-1 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${(completados / 3) * 100}%` }} />
      </div>
      <ol className="grid gap-3 md:grid-cols-3">
        {pasos.map(({ icon: Icon, title, description, time, href, hecho }, i) => (
          <li key={title}>
            <Link href={href} className="group block h-full">
              <Card className="flex h-full flex-col transition-all group-hover:-translate-y-0.5 group-hover:shadow-elevated">
                <div className="flex items-center justify-between">
                  <span className={cn("grid size-10 place-items-center rounded-xl", hecho ? "bg-ok-soft text-ok" : "bg-primary-soft text-primary")}>
                    {hecho ? <Check className="size-5" aria-hidden /> : <Icon className="size-5" aria-hidden />}
                  </span>
                  {hecho ? <Badge tone="ok">Listo</Badge> : <Badge>{time}</Badge>}
                </div>
                <p className="mt-5 text-xs font-semibold text-muted-foreground">Paso {i + 1}</p>
                <h3 className="mt-1 font-semibold">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
                <ArrowUpRight className="mt-auto size-4 self-end pt-0 text-muted-foreground transition-colors group-hover:text-primary" aria-hidden />
              </Card>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Bienvenida() {
  return (
    <>
      <header className="mb-10 max-w-3xl">
        <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">Bienvenido a Lovity</p>
        <h1 className="mt-2 font-heading text-5xl leading-[1.02] font-medium tracking-tight md:text-6xl">Empecemos por conocerte.</h1>
        <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
          Todas tus recomendaciones salen de tus propios datos. Entre más nos compartas, más precisas serán.
        </p>
      </header>
      <Pasos datos={null} />
      <div className="mt-6 flex items-start gap-4 rounded-2xl border border-dashed p-6">
        <ShieldCheck className="mt-0.5 size-6 shrink-0 text-primary" aria-hidden />
        <div>
          <h2 className="font-semibold">Así cuidamos lo que te recomendamos</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            Cada recomendación te dice qué dato tuyo la activó y en qué estudio se basa. Si algo <strong className="text-foreground">no</strong> es para ti,
            también te lo decimos y te explicamos por qué.
          </p>
        </div>
      </div>
    </>
  );
}

function Tablero({ datos }: { datos: Datos }) {
  const perfil = datos.perfil!;
  const ctx = crearContexto(datos)!;
  const valores = valoresActuales(datos.mediciones, perfil);
  const prioridades = calcularPrioridades(datos, valores).slice(0, 3);
  const acciones = [...recomendacionesNutricion(ctx), ...recomendacionesEjercicio(ctx), ...recomendacionesDescanso(ctx)]
    .filter((r) => r.veredicto === "recomendado" || r.id === "desc-animo")
    .sort((a, b) => b.prioridad - a.prioridad)
    .slice(0, 4);
  const imcInfo = estadoImc(ctx.imc);
  const longevidad = calcularLongevidad(datos);
  const paraMedico = valoresParaMedico(valores, perfil.sexo);
  const proximo = proximoEstudio(datos);
  const completitud = calcularCompletitud(datos);
  const habitos = datos.habitos ? puntajesHabitos(datos.habitos) : null;
  const promedioHabitos = habitos ? habitos.reduce((s, h) => s + h.puntaje, 0) / habitos.length : null;
  const evaluados = Object.values(valores).filter((v) => BIOMARCADOR_POR_CLAVE[v.clave]);
  const enRango = evaluados.filter((v) => evaluarBiomarcador(BIOMARCADOR_POR_CLAVE[v.clave], v.valor, perfil.sexo).estado === "ok").length;
  const completo = !!datos.habitos && datos.mediciones.length > 0;
  const nombre = perfil.nombre;
  const hora = new Date().getHours();
  const saludo = hora < 12 ? "Buenos días" : hora < 19 ? "Buenas tardes" : "Buenas noches";

  return (
    <>
      <header className="mb-8">
        <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">{saludo}</p>
        <h1 className="mt-1 font-heading font-medium text-5xl leading-none tracking-tight md:text-6xl">{nombre || "Hola"}</h1>
        <p className="mt-3 text-muted-foreground">{completo ? "Esto es lo más importante para tu salud hoy." : "Completa tus datos para recibir tu plan completo."}</p>
      </header>

      <div className="mb-8 space-y-3">
        <TuDiaResumen datos={datos} fecha={hoyISO()} />
        <ConectarOuraInicio oura={datos.registro?.dispositivos?.oura} />
      </div>

      {paraMedico.length > 0 && (
        <section
          className={cn(
            "mb-8 rounded-2xl border px-6 py-5",
            paraMedico[0].g.urgencia === "urgente" ? "border-risk/30 bg-risk-soft" : "border-warn/30 bg-warn-soft",
          )}
        >
          <h2 className={cn("flex items-center gap-2 font-semibold", paraMedico[0].g.urgencia === "urgente" ? "text-risk" : "text-warn")}>
            <AlertTriangle className="size-5" aria-hidden /> Para revisar con tu médico
          </h2>
          <ul className="mt-3 space-y-2 text-sm">
            {paraMedico.map(({ b, v, g }) => (
              <li key={b.clave}>
                <Link href={`/resultados/${b.clave}`} className="group flex flex-wrap items-baseline gap-x-2">
                  <span className="font-medium underline-offset-2 group-hover:underline">
                    {b.nombre.split(" (")[0]}: {formatoNumero(v.valor, 2)} {b.unidad}
                  </span>
                  <span className="text-muted-foreground">· {URGENCIAS[g.urgencia].titulo}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!completo && (
        <div className="mb-10">
          <Pasos datos={datos} />
        </div>
      )}

      {datos.mediciones.length > 0 && <EdadBiologicaHero valores={valores} perfil={perfil} />}

      {longevidad && (
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Indicador icon={HeartPulse} titulo="Esperanza de vida" valor={formatoNumero(longevidad.vida, 0)} unidad="años" href="/longevidad">
            <p className="text-sm text-muted-foreground">
              {longevidad.maximo - longevidad.vida >= 0.5 ? (
                <>
                  Podrías llegar a <span className="font-semibold text-ok">{formatoNumero(longevidad.maximo, 0)}</span> con tus hábitos
                </>
              ) : (
                "Ya estás cerca de tu máximo alcanzable"
              )}
            </p>
          </Indicador>
          <Indicador icon={Sun} titulo="Vida saludable" valor={formatoNumero(longevidad.vidaSaludable, 0)} unidad="años" href="/longevidad">
            <p className="text-sm text-muted-foreground">Años sin enfermedad ni discapacidad importante</p>
          </Indicador>
        </div>
      )}

      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <Indicador icon={Scale} titulo="Índice de masa corporal" valor={formatoNumero(ctx.imc)}>
          <EstadoBadge estado={imcInfo.estado}>{imcInfo.etiqueta}</EstadoBadge>
        </Indicador>
        {habitos && promedioHabitos !== null && (
          <Indicador icon={ClipboardList} titulo="Tus hábitos" valor={formatoNumero(promedioHabitos)} unidad="/ 5" href="/perfil">
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
              {habitos.map((h) => (
                <span key={h.id} className="flex items-center gap-1.5">
                  <EstadoPunto estado={h.estado} /> {h.nombre}
                </span>
              ))}
            </div>
          </Indicador>
        )}
        {evaluados.length > 0 && (
          <Indicador icon={FlaskConical} titulo="Valores en rango" valor={String(enRango)} unidad={`de ${evaluados.length}`} href="/resultados">
            <div className="flex h-1.5 overflow-hidden rounded-full bg-muted">
              <div className="bg-ok-fill" style={{ width: `${(enRango / evaluados.length) * 100}%` }} />
            </div>
          </Indicador>
        )}
      </div>

      {completitud.porcentaje < 100 && <DatosCompletos c={completitud} className="mt-4" />}

      <TarjetaEspecialistaInicio className="mt-8" />
      <TarjetaFotosInicio className="mt-4" />
      <TarjetaHistoriaPaciente className="mt-4" />
      <TarjetaGlucosaInicio />
      <TarjetaEscaneoInicio />

      {prioridades.length > 0 && (
        <section className="mt-14">
          <div className="mb-4 flex items-end justify-between">
            <h2 className="font-heading font-medium text-3xl">Tus prioridades</h2>
          </div>
          <ol className="grid gap-3 md:grid-cols-3">
            {prioridades.map((p, i) => (
              <li key={p.id}>
                <Link href={p.href} className="group block h-full">
                  <Card className="flex h-full flex-col transition-all group-hover:-translate-y-0.5 group-hover:shadow-elevated">
                    <div className="flex items-center justify-between">
                      <span className="font-heading font-medium text-3xl leading-none text-muted-foreground tabular-nums">0{i + 1}</span>
                      <EstadoBadge estado={p.estado}>{p.estado === "risk" ? "Prioridad" : "Atención"}</EstadoBadge>
                    </div>
                    <h3 className="mt-5 font-semibold">{p.titulo}</h3>
                    <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
                      {p.detalles.slice(0, 3).map((d) => (
                        <li key={d}>{d[0].toUpperCase() + d.slice(1)}</li>
                      ))}
                      {p.detalles.length > 3 && <li>y {p.detalles.length - 3} más</li>}
                    </ul>
                  </Card>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      )}

      {acciones.length > 0 && (
        <section className="mt-14">
          <div className="mb-4 flex items-end justify-between gap-4">
            <h2 className="font-heading font-medium text-3xl">Tus próximas acciones</h2>
            <Link href="/plan" className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-primary">
              Ver mi plan <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
          <Card className="divide-y p-0">
            {acciones.map((a) => (
              <Link key={a.id} href="/plan" className="group flex items-start gap-4 px-6 py-5 transition-colors first:rounded-t-2xl last:rounded-b-2xl hover:bg-muted/50">
                <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary">
                  <Sparkles className="size-4" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{a.titulo}</span>
                  <span className="mt-0.5 block text-sm leading-relaxed text-muted-foreground">{a.motivo}</span>
                  {a.metaUsuario && (
                    <span className="mt-2 inline-block">
                      <MetaBadge meta={a.metaUsuario} />
                    </span>
                  )}
                </span>
                <ArrowUpRight className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" aria-hidden />
              </Link>
            ))}
          </Card>
        </section>
      )}

      {proximo && (
        <section className="mt-14">
          <ProximoEstudioCard p={proximo} compacto />
        </section>
      )}
    </>
  );
}

function Indicador({
  icon: Icon,
  titulo,
  valor,
  unidad,
  href,
  children,
}: {
  icon: typeof Scale;
  titulo: string;
  valor: string;
  unidad?: string;
  href?: string;
  children?: React.ReactNode;
}) {
  const contenido = (
    <Card className={cn("h-full", href && "transition-all group-hover:-translate-y-0.5 group-hover:shadow-elevated")}>
      <p className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
        <Icon className="size-4 text-primary" aria-hidden /> {titulo}
      </p>
      <Cifra valor={valor} unidad={unidad} className="mt-4 text-4xl" />
      {children && <div className="mt-4">{children}</div>}
    </Card>
  );
  return href ? (
    <Link href={href} className="group block">
      {contenido}
    </Link>
  ) : (
    contenido
  );
}
