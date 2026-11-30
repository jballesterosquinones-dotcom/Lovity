"use client";

import Link from "next/link";
import { BookOpen, ChevronDown, ChevronRight, Target, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Estado, Evidencia, NivelEvidencia, Recomendacion, Veredicto } from "@/lib/tipos";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

// ---------------------------------------------------------------- Layout

export function PageHeader({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  children?: React.ReactNode;
}) {
  return (
    <header className="mb-10 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">{eyebrow}</p>}
        <h1 className="mt-1 font-heading font-medium text-4xl leading-[1.05] tracking-tight md:text-5xl">{title}</h1>
        {description && <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-muted-foreground">{description}</p>}
      </div>
      {children}
    </header>
  );
}

/** Etiqueta de sección pequeña en mayúsculas, con cuenta opcional. */
export function SeccionTitulo({ children, cuenta, id, className }: { children: React.ReactNode; cuenta?: number; id?: string; className?: string }) {
  return (
    <h2 id={id} className={cn("mb-3 flex items-center gap-2 text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase", className)}>
      {children}
      {cuenta !== undefined && <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] tracking-normal tabular-nums">{cuenta}</span>}
    </h2>
  );
}

export function Card({ children, className, id }: { children: React.ReactNode; className?: string; id?: string }) {
  return (
    <div id={id} className={cn("rounded-2xl border bg-card p-6 shadow-card", className)}>
      {children}
    </div>
  );
}

/** Large serif figure for key numbers (biological age, BMI, scores). */
export function Cifra({ valor, unidad, className }: { valor: string; unidad?: string; className?: string }) {
  return (
    <p className={cn("font-heading font-medium text-5xl leading-none tracking-tight", className)}>
      {valor}
      {unidad && <span className="ml-1.5 font-sans text-base font-medium tracking-normal text-muted-foreground">{unidad}</span>}
    </p>
  );
}

// ---------------------------------------------------------------- Status

type Tono = "neutral" | "ok" | "warn" | "risk" | "primary";

const TONOS: Record<Tono, string> = {
  neutral: "bg-muted text-muted-foreground",
  primary: "bg-primary-soft text-primary",
  ok: "bg-ok-soft text-ok",
  warn: "bg-warn-soft text-warn",
  risk: "bg-risk-soft text-risk",
};

export function Badge({ children, tone = "neutral", className }: { children: React.ReactNode; tone?: Tono; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap", TONOS[tone], className)}>
      {children}
    </span>
  );
}

export function EstadoBadge({ estado, children }: { estado: Estado; children: React.ReactNode }) {
  return <Badge tone={estado}>{children}</Badge>;
}

export const FILL: Record<Estado, string> = { ok: "bg-ok-fill", warn: "bg-warn-fill", risk: "bg-risk-fill" };

export function EstadoPunto({ estado }: { estado: Estado }) {
  return <span className={cn("inline-block size-2 shrink-0 rounded-full", FILL[estado])} aria-hidden />;
}

export const VEREDICTOS: Record<Veredicto, { etiqueta: string; tono: Tono; grupo: string }> = {
  recomendado: { etiqueta: "Podría ayudarte", tono: "ok", grupo: "Podrían ayudarte" },
  precaucion: { etiqueta: "Con precaución", tono: "warn", grupo: "Con precaución" },
  no_recomendado: { etiqueta: "No recomendado para ti", tono: "risk", grupo: "No recomendados para ti" },
  no_necesario: { etiqueta: "No lo necesitas", tono: "neutral", grupo: "No los necesitas" },
  faltan_datos: { etiqueta: "Faltan datos", tono: "neutral", grupo: "Faltan datos para decidir" },
};

const BORDE_VEREDICTO: Record<Veredicto, string> = {
  recomendado: "before:bg-ok-fill",
  precaucion: "before:bg-warn-fill",
  no_recomendado: "before:bg-risk-fill",
  no_necesario: "before:bg-border",
  faltan_datos: "before:bg-border",
};

export function VeredictoBadge({ veredicto, etiqueta }: { veredicto: Veredicto; etiqueta?: string }) {
  const v = VEREDICTOS[veredicto];
  return <Badge tone={v.tono}>{etiqueta ?? v.etiqueta}</Badge>;
}

export function MetaBadge({ meta }: { meta: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-sidebar px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap text-white">
      <Target className="size-3 text-sidebar-accent" aria-hidden /> Tu meta: {meta.toLowerCase()}
    </span>
  );
}

/**
 * Sección que se pliega y despliega con un clic. Cerrada muestra el título, la cuenta y un resumen de una línea;
 * abierta, el título pasa a ser encabezado normal y aparece el contenido.
 */
export function SeccionPlegable({
  titulo,
  cuenta,
  resumen,
  abierto = false,
  id,
  className,
  children,
}: {
  titulo: React.ReactNode;
  cuenta?: number;
  resumen?: React.ReactNode;
  abierto?: boolean;
  id?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <details id={id} className={cn("group/grupo", className)} open={abierto}>
      <summary className="flex cursor-pointer list-none items-center gap-4 rounded-2xl border bg-card px-5 py-4 transition-colors hover:bg-muted/50 group-open/grupo:mb-3 group-open/grupo:border-transparent group-open/grupo:bg-transparent group-open/grupo:px-0 group-open/grupo:py-0 group-open/grupo:hover:bg-transparent">
        <div className="min-w-0 flex-1">
          <SeccionTitulo cuenta={cuenta} className="mb-0">
            {titulo}
          </SeccionTitulo>
          {resumen && <div className="mt-1.5 truncate text-sm text-muted-foreground group-open/grupo:hidden">{resumen}</div>}
        </div>
        <span className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <span className="group-open/grupo:hidden">Ver</span>
          <span className="hidden group-open/grupo:inline">Ocultar</span>
          <ChevronDown className="size-4 transition-transform group-open/grupo:rotate-180" aria-hidden />
        </span>
      </summary>
      {children}
    </details>
  );
}

/**
 * Elementos agrupados bajo un veredicto, p. ej. "Podrían ayudarte (3)".
 * Con `vistaPrevia`, el grupo se puede plegar: cerrado muestra solo el título, la cuenta y los nombres.
 */
export function GrupoVeredicto({
  veredicto,
  cuenta,
  children,
  vistaPrevia,
  abierto = false,
}: {
  veredicto: Veredicto;
  cuenta: number;
  children: React.ReactNode;
  vistaPrevia?: string[];
  abierto?: boolean;
}) {
  if (vistaPrevia)
    return (
      <SeccionPlegable
        titulo={
          <>
            <EstadoPuntoVeredicto veredicto={veredicto} />
            {VEREDICTOS[veredicto].grupo}
          </>
        }
        cuenta={cuenta}
        resumen={vistaPrevia.join(" · ")}
        abierto={abierto}
      >
        <div className="space-y-3">{children}</div>
      </SeccionPlegable>
    );
  return (
    <section className="space-y-3">
      <SeccionTitulo cuenta={cuenta}>
        <EstadoPuntoVeredicto veredicto={veredicto} />
        {VEREDICTOS[veredicto].grupo}
      </SeccionTitulo>
      {children}
    </section>
  );
}

function EstadoPuntoVeredicto({ veredicto }: { veredicto: Veredicto }) {
  const color = { recomendado: "bg-ok-fill", precaucion: "bg-warn-fill", no_recomendado: "bg-risk-fill", no_necesario: "bg-input", faltan_datos: "bg-input" }[veredicto];
  return <span className={cn("inline-block size-2 rounded-full", color)} aria-hidden />;
}

// ---------------------------------------------------------------- Recommendations

const NIVELES: Record<NivelEvidencia, { titulo: string; barras: number }> = {
  A: { titulo: "Evidencia alta · ensayos clínicos o guías", barras: 3 },
  B: { titulo: "Evidencia moderada · estudios en humanos limitados", barras: 2 },
  C: { titulo: "Evidencia limitada · principalmente en animales", barras: 1 },
};

export function NivelEvidenciaIndicador({ nivel }: { nivel: NivelEvidencia }) {
  return (
    <span className="inline-flex items-end gap-0.5" aria-hidden>
      {[1, 2, 3].map((i) => (
        <span key={i} className={cn("w-1 rounded-sm", i <= NIVELES[nivel].barras ? "bg-primary" : "bg-input")} style={{ height: 4 + i * 3 }} />
      ))}
    </span>
  );
}

export function EvidenciaDetalle({ evidencia }: { evidencia: Evidencia }) {
  return (
    <details className="group mt-5 rounded-xl bg-muted/60 px-4 py-3 text-sm">
      <summary className="flex cursor-pointer list-none items-center gap-2.5 font-medium">
        <BookOpen className="size-4 text-primary" aria-hidden />
        ¿En qué se basa?
        <span className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
          <NivelEvidenciaIndicador nivel={evidencia.nivel} />
          <span className="hidden sm:inline">Evidencia {evidencia.nivel === "A" ? "alta" : evidencia.nivel === "B" ? "moderada" : "limitada"}</span>
          <ChevronRight className="size-4 transition-transform group-open:rotate-90" aria-hidden />
        </span>
      </summary>
      <p className="mt-3 font-medium">{NIVELES[evidencia.nivel].titulo}</p>
      <p className="mt-1 leading-relaxed text-muted-foreground">{evidencia.resumen}</p>
      {evidencia.fuentes.length > 0 && (
        <ul className="mt-3 space-y-1 border-t pt-3 text-xs text-muted-foreground">
          {evidencia.fuentes.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
      )}
    </details>
  );
}

export function DatoChip({ children }: { children: React.ReactNode }) {
  return <span className="rounded-md bg-muted px-2 py-1 text-xs font-medium tabular-nums">{children}</span>;
}

export function RecomendacionCard({
  rec,
  etiquetaRecomendado,
  nivel = 3,
  children,
}: {
  rec: Recomendacion;
  etiquetaRecomendado?: string;
  /** Heading level so the page outline stays valid. */
  nivel?: 2 | 3;
  /** Contenido extra al final de la tarjeta (por ejemplo, "Dónde comprarlo"). */
  children?: React.ReactNode;
}) {
  const H = nivel === 2 ? "h2" : "h3";
  return (
    <Card
      className={cn(
        "relative overflow-hidden pl-7 before:absolute before:inset-y-0 before:left-0 before:w-1",
        BORDE_VEREDICTO[rec.veredicto],
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <H className="text-[15px] font-semibold leading-snug">{rec.titulo}</H>
        <div className="flex flex-wrap gap-1.5">
          {rec.metaUsuario && <MetaBadge meta={rec.metaUsuario} />}
          <VeredictoBadge veredicto={rec.veredicto} etiqueta={rec.veredicto === "recomendado" ? etiquetaRecomendado : undefined} />
        </div>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{rec.motivo}</p>
      {rec.datos.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {rec.datos.map((d) => (
            <DatoChip key={d}>{d}</DatoChip>
          ))}
        </div>
      )}
      {rec.acciones && rec.acciones.length > 0 && (
        <ol className="mt-5 space-y-2.5 text-sm">
          {rec.acciones.map((a, i) => (
            <li key={a} className="flex gap-3">
              <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary-soft text-[11px] font-semibold text-primary tabular-nums">{i + 1}</span>
              <span className="leading-relaxed">{a}</span>
            </li>
          ))}
        </ol>
      )}
      <EvidenciaDetalle evidencia={rec.evidencia} />
      {children}
    </Card>
  );
}

// ---------------------------------------------------------------- Buttons

const BOTON = {
  primary: "bg-primary text-primary-foreground shadow-sm hover:bg-primary/90",
  secondary: "border bg-card text-foreground shadow-card hover:bg-muted",
  ghost: "text-foreground hover:bg-muted",
  danger: "border bg-card text-risk shadow-card hover:bg-risk-soft",
};

const BOTON_BASE =
  "inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50";

export function Boton({
  children,
  variant = "primary",
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof BOTON }) {
  return (
    <button type="button" {...props} className={cn(BOTON_BASE, BOTON[variant], className)}>
      {children}
    </button>
  );
}

export function BotonLink({ href, children, variant = "primary", className }: { href: string; children: React.ReactNode; variant?: keyof typeof BOTON; className?: string }) {
  return (
    <Link href={href} className={cn(BOTON_BASE, BOTON[variant], className)}>
      {children}
    </Link>
  );
}

/** Confirmation dialog for destructive actions (replaces the browser's confirm()). */
export function Confirmar({
  trigger,
  titulo,
  descripcion,
  accion,
  onConfirmar,
}: {
  trigger: React.ReactNode;
  titulo: string;
  descripcion: string;
  accion: string;
  onConfirmar: () => void;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent className="rounded-2xl p-6 sm:max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle className="font-heading font-medium text-2xl">{titulo}</AlertDialogTitle>
          <AlertDialogDescription>{descripcion}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="-mx-6 -mb-6 rounded-b-2xl px-6">
          <AlertDialogCancel className="h-10 rounded-xl">Cancelar</AlertDialogCancel>
          <AlertDialogAction className="h-10 rounded-xl bg-destructive text-white hover:bg-destructive/90" onClick={onConfirmar}>
            {accion}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

// ---------------------------------------------------------------- Misc

export function ModuleCard({ href, icon: Icon, title, description, badge }: { href: string; icon: LucideIcon; title: string; description: string; badge?: React.ReactNode }) {
  return (
    <Link href={href} className="group block">
      <Card className="flex h-full items-start gap-4 transition-colors group-hover:border-primary/40">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
          <Icon className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-semibold">{title}</h2>
            {badge}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        </div>
        <ChevronRight className="mt-1 size-5 shrink-0 text-muted-foreground group-hover:text-primary" aria-hidden />
      </Card>
    </Link>
  );
}

export function Cargando() {
  return (
    <div className="space-y-4" aria-label="Cargando" role="status">
      <div className="h-12 w-64 animate-pulse rounded-xl bg-muted" />
      <div className="grid gap-4 md:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-36 animate-pulse rounded-2xl bg-muted" />
        ))}
      </div>
    </div>
  );
}

/** Shown when a screen needs the profile first. */
export function SinPerfil({ mensaje }: { mensaje: string }) {
  return (
    <Card className="px-6 py-12 text-center">
      <p className="font-heading font-medium text-3xl">Empecemos por conocerte</p>
      <p className="mx-auto mt-3 max-w-md text-muted-foreground">{mensaje}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <BotonLink href="/perfil/cuestionario">Completar mi perfil</BotonLink>
      </div>
    </Card>
  );
}
