"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import Image from "next/image";
import { BriefcaseMedical, Camera, CloudCheck, CloudUpload, HeartHandshake, ShieldCheck, UserRound, Video } from "lucide-react";
import { importarCapturasClinicas } from "@/lib/evolucion";
import { AvisoCita, cuandoEs, useProximaCita } from "@/components/aviso-cita";
import { iniciarNube, useNube } from "@/lib/nube";
import { BotonCerrarSesion } from "@/components/cerrar-sesion";
import { inicioDeRol } from "@/components/admin-shell";
import { useRol } from "@/lib/clinica";
import { APP_NAME, DISCLAIMER } from "@/lib/config";
import logoLight from "../../public/logo-light.png";
import { NAV_ITEMS } from "@/lib/navegacion";
import { cn } from "@/lib/utils";

function isActive(pathname: string, href: string) {
  return pathname.startsWith(href);
}

function Logo() {
  return (
    <Link href="/inicio" className="flex items-center" aria-label={`${APP_NAME}: inicio`}>
      <Image src={logoLight} alt={APP_NAME} priority className="h-8 w-auto" />
    </Link>
  );
}

/** Account entry: shows whether data is saved in the cloud. */
function CuentaLink({ compacto = false }: { compacto?: boolean }) {
  const nube = useNube();
  const conectado = !!nube.usuario;
  const Icono = conectado ? CloudCheck : CloudUpload;
  if (compacto)
    return (
      <Link
        href="/cuenta"
        className="ml-auto flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-sidebar-foreground hover:bg-white/5 hover:text-white"
      >
        <Icono className={cn("size-4", conectado && "text-sidebar-accent")} aria-hidden />
        {/* En pantallas muy angostas queda solo el ícono para que el encabezado no se parta en dos renglones. */}
        <span className="whitespace-nowrap max-[379px]:sr-only">{conectado ? "En la nube" : "Guardar"}</span>
      </Link>
    );
  return (
    <Link
      href="/cuenta"
      className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors hover:bg-white/[0.04] hover:text-white"
    >
      <Icono className={cn("size-[18px]", conectado && "text-sidebar-accent")} aria-hidden />
      <span className="min-w-0">
        <span className="block">{conectado ? "Tu cuenta" : "Guardar en la nube"}</span>
        <span className="block truncate text-xs text-sidebar-foreground/70">
          {conectado ? (nube.usuario?.correo ?? "Datos guardados") : "Crea tu cuenta gratis"}
        </span>
      </span>
    </Link>
  );
}

/** Acceso al portal médico, solo para cuentas de médicos de la red. */
function PortalMedicoLink() {
  const { medico, equipo } = useRol();
  return (
    <>
      {equipo && (
        <Link
          href={inicioDeRol(equipo)}
          className="flex items-center gap-3 rounded-lg bg-sidebar-accent/10 px-3 py-2.5 text-sm font-medium text-sidebar-accent ring-1 ring-sidebar-accent/30 transition-colors hover:bg-sidebar-accent/20"
        >
          <ShieldCheck className="size-[18px]" aria-hidden />
          Gestión
        </Link>
      )}
      {medico && (
    <Link
      href="/medico"
      className="flex items-center gap-3 rounded-lg bg-sidebar-accent/10 px-3 py-2.5 text-sm font-medium text-sidebar-accent ring-1 ring-sidebar-accent/30 transition-colors hover:bg-sidebar-accent/20"
    >
      <BriefcaseMedical className="size-[18px]" aria-hidden />
      Portal médico
    </Link>
      )}
    </>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  useEffect(() => iniciarNube(), []);
  // Suma a los datos del paciente lo que su especialista capturó en consulta (una vez por sesión cargada).
  const nubeEstado = useNube();
  const uidCargado = nubeEstado.cargado ? nubeEstado.usuario?.uid : undefined;
  useEffect(() => {
    if (uidCargado) void importarCapturasClinicas().catch(() => 0);
  }, [uidCargado]);
  // Próxima cita: aviso destacado en todas las pantallas y marca en el botón de Inicio.
  const { proxima, ahora } = useProximaCita(Boolean(uidCargado));
  const enSalaOConsultas = pathname.startsWith("/consulta");
  const marcaInicio = (href: string) =>
    href === "/inicio" && proxima ? (
      <span className={cn("absolute grid min-w-4 place-items-center rounded-full bg-gold px-1 text-[10px] leading-4 font-bold text-espresso", proxima.cita.estado === "solicitada" && "bg-gold/70")} aria-label="Tienes una cita próxima">
        1
      </span>
    ) : null;

  return (
    <div className="min-h-dvh md:flex">
      {/* Desktop: side menu */}
      <aside className="sticky top-0 hidden h-dvh print:!hidden w-64 shrink-0 flex-col bg-sidebar px-4 py-6 text-sidebar-foreground md:flex">
        <div className="px-3">
          <Logo />
        </div>
        <nav className="mt-10 flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto" aria-label="Principal">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  active ? "bg-white/[0.07] text-white" : "hover:bg-white/[0.04] hover:text-white",
                )}
              >
                {active && <span className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-sidebar-accent" aria-hidden />}
                <Icon className={cn("size-[18px]", active && "text-sidebar-accent")} aria-hidden />
                {label}
                {href === "/inicio" && proxima && (
                  <span className="ml-auto rounded-full bg-gold px-2 py-0.5 text-[10px] font-bold text-espresso">{proxima.cita.estado === "solicitada" ? "Cita por confirmar" : `Cita ${cuandoCorto(proxima.cita.inicio, ahora)}`}</span>
                )}
              </Link>
            );
          })}
        </nav>
        <div className="mt-4 shrink-0 space-y-4">
          <PortalMedicoLink />
          <CuentaLink />
          <BotonCerrarSesion />
          <p className="border-t border-white/10 px-3 pt-5 text-xs leading-relaxed text-sidebar-foreground/70">
            {DISCLAIMER}{" "}
            <Link href="/privacidad" className="underline underline-offset-2 hover:text-white">
              Aviso de privacidad
            </Link>
          </p>
        </div>
      </aside>

      {/* Mobile: top bar */}
      <header className="sticky top-0 z-20 flex items-center bg-sidebar px-5 py-3.5 md:hidden print:hidden">
        <Logo />
        <CuentaLink compacto />
        {[
          { href: "/comida", label: "Analizar comida", Icono: Camera },
          { href: "/consultas", label: "Consultas", Icono: Video },
          { href: "/mi-medico", label: "Mi especialista", Icono: HeartHandshake },
          { href: "/perfil", label: "Perfil", Icono: UserRound },
        ].map(({ href, label, Icono }) => (
          <Link
            key={href}
            href={href}
            aria-label={label}
            aria-current={isActive(pathname, href) ? "page" : undefined}
            className={cn(
              "ml-1 grid size-9 place-items-center rounded-full ring-1 transition-colors",
              isActive(pathname, href)
                ? "bg-sidebar-accent/20 text-sidebar-accent ring-sidebar-accent/50"
                : "bg-white/5 text-white ring-white/15 hover:bg-white/10",
            )}
          >
            <Icono className="size-[18px]" aria-hidden />
          </Link>
        ))}
        <BotonCerrarSesion variante="icono" />
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 animate-entrada px-5 pt-8 pb-32 md:px-10 md:pt-14 md:pb-16" key={pathname}>
        {proxima && !enSalaOConsultas && <AvisoCita proxima={proxima} ahora={ahora} />}
        {children}
      </main>

      {/* Mobile: bottom tab bar */}
      <nav
        className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-6 border-t bg-card/95 print:hidden pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
        aria-label="Principal"
      >
        {NAV_ITEMS.filter((n) => !n.soloEscritorio).map(({ href, label, corto, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex flex-col items-center gap-1 pt-3 pb-2.5 text-[10.5px] font-medium tracking-tight",
                active ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {active && <span className="absolute top-0 h-0.5 w-8 rounded-full bg-primary" aria-hidden />}
              <span className="relative">
                <Icon className={cn("size-5", active && "text-primary")} aria-hidden />
                <span className="-top-1.5 -right-2.5 absolute">{marcaInicio(href)}</span>
              </span>
              {corto ?? label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

/** "hoy", "mañana" o "vie 4" para la marca del menú. */
function cuandoCorto(iso: string, ahora: number) {
  const { etiqueta, pronto } = cuandoEs(iso, ahora);
  return pronto ? etiqueta.toLowerCase() : new Date(iso).toLocaleDateString("es-MX", { timeZone: "America/Mexico_City", weekday: "short", day: "numeric" });
}
