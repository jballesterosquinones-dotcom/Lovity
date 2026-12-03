"use client";

import { NOMBRE_AREA } from "@/data/nutricion-clinica";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, LayoutDashboard, QrCode, ShieldAlert, ShieldCheck, Smartphone } from "lucide-react";
import { BotonCerrarSesion } from "@/components/cerrar-sesion";
import { BotonLink, Card } from "@/components/kit";
import { inicioDeRol } from "@/components/admin-shell";
import { useRol } from "@/lib/clinica";
import { cn } from "@/lib/utils";
import logoLight from "../../public/logo-light.png";

const NAV = [
  { href: "/medico", label: "Pacientes", icon: LayoutDashboard },
  { href: "/medico/agenda", label: "Agenda", icon: CalendarDays },
  { href: "/medico/invitar", label: "Alta e invitaciones", icon: QrCode },
];

const activo = (pathname: string, href: string) => (href === "/medico" ? pathname === href || pathname.startsWith("/medico/pacientes") : pathname.startsWith(href));

/** Marco del portal médico. Solo lo ven los médicos activos de la red; al resto le explica cómo unirse. */
export function MedicoShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const rol = useRol();

  if (!rol.cargado)
    return (
      <div className="grid min-h-dvh place-items-center" role="status" aria-label="Cargando">
        <span className="h-8 w-40 animate-pulse rounded-lg bg-muted" />
      </div>
    );

  if (!rol.medico)
    return (
      <div className="mx-auto grid min-h-dvh max-w-lg place-items-center px-5">
        <Card className="text-center">
          <ShieldAlert className="mx-auto size-8 text-primary" aria-hidden />
          <h1 className="mt-4 font-heading text-2xl font-medium">Portal exclusivo para médicos de la red</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            Tu cuenta aún no está dada de alta como médico. Si quieres unirte a la red EleviaMD, envía tu solicitud y te contactaremos.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <BotonLink href="/#medicos">Solicitar afiliación</BotonLink>
            <BotonLink href="/inicio" variant="secondary">
              Ir a mi app de paciente
            </BotonLink>
          </div>
        </Card>
      </div>
    );

  return (
    <div className="min-h-dvh md:flex">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col bg-sidebar px-4 py-6 text-sidebar-foreground md:flex print:!hidden">
        <Link href="/medico" className="px-3" aria-label="Portal de especialistas Lovity">
          <Image src={logoLight} alt="Lovity" priority className="h-8 w-auto" />
        </Link>
        <p className="mt-2 px-3 text-[11px] font-semibold tracking-[0.2em] text-sidebar-accent uppercase">Portal médico</p>
        <nav className="mt-10 flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto" aria-label="Portal médico">
          {NAV.map(({ href, label, icon: Icon }) => {
            const a = activo(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={a ? "page" : undefined}
                className={cn("relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors", a ? "bg-white/[0.07] text-white" : "hover:bg-white/[0.04] hover:text-white")}
              >
                {a && <span className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-sidebar-accent" aria-hidden />}
                <Icon className={cn("size-[18px]", a && "text-sidebar-accent")} aria-hidden />
                {label}
              </Link>
            );
          })}
          <Link href="/inicio" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors hover:bg-white/[0.04] hover:text-white">
            <Smartphone className="size-[18px]" aria-hidden />
            Mi app de paciente
          </Link>
          {rol.equipo && (
            <Link href={inicioDeRol(rol.equipo)} className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors hover:bg-white/[0.04] hover:text-white">
              <ShieldCheck className="size-[18px]" aria-hidden />
              Gestión
            </Link>
          )}
        </nav>
        <div className="mt-4 shrink-0 border-t border-white/10 px-3 pt-5">
          <p className="text-sm text-white">{rol.medico.nombre}</p>
          <p className="text-xs text-sidebar-foreground/70">
            {NOMBRE_AREA[rol.medico.area] ?? rol.medico.especialidad} · Céd. {rol.medico.cedula}
          </p>
          <div className="mt-4">
            <BotonCerrarSesion />
          </div>
        </div>
      </aside>

      <header className="sticky top-0 z-20 flex items-center gap-3 bg-sidebar px-5 py-3.5 md:hidden print:hidden">
        <Link href="/medico" className="shrink-0" aria-label="Portal de especialistas Lovity">
          <Image src={logoLight} alt="Lovity" priority className="h-6 w-auto" />
        </Link>
        <nav className="ml-auto flex min-w-0 gap-1 overflow-x-auto [scrollbar-width:none]" aria-label="Portal médico">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              aria-label={label}
              className={cn("grid size-9 shrink-0 place-items-center rounded-full ring-1", activo(pathname, href) ? "bg-sidebar-accent/20 text-sidebar-accent ring-sidebar-accent/50" : "bg-white/5 text-white ring-white/15")}
            >
              <Icon className="size-[18px]" aria-hidden />
            </Link>
          ))}
        </nav>
        <div className="shrink-0">
          <BotonCerrarSesion variante="icono" />
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 animate-entrada px-5 pt-8 pb-16 md:px-10 md:pt-14" key={pathname}>
        {children}
      </main>
    </div>
  );
}
