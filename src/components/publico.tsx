"use client";

import { useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { APP_NAME, DISCLAIMER } from "@/lib/config";
import { iniciarNube, useNube } from "@/lib/nube";
import logoDark from "../../public/logo-dark.png";
import logoLight from "../../public/logo-light.png";

export function LogoPublico({ claro = true }: { claro?: boolean }) {
  return (
    <Link href="/" className="flex items-center" aria-label={`${APP_NAME}: inicio`}>
      <Image src={claro ? logoLight : logoDark} alt={APP_NAME} priority className="h-7 w-auto" />
    </Link>
  );
}

const ENLACES = [
  { href: "/#tratamientos", texto: "Tratamientos" },
  { href: "/#peptidos", texto: "Péptidos" },
  { href: "/#como-funciona", texto: "Cómo funciona" },
  { href: "/#planes", texto: "Planes" },
];

/** Encabezado de las páginas públicas; si ya hay sesión, ofrece ir directo a la app. */
export function EncabezadoPublico() {
  const nube = useNube();
  useEffect(() => iniciarNube(), []);
  const conSesion = nube.listo && !!nube.usuario;

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-sidebar">
      <div className="mx-auto flex max-w-6xl items-center gap-6 px-5 py-4 md:px-8">
        <LogoPublico />
        <nav className="ml-6 hidden items-center gap-6 text-sm text-sidebar-foreground lg:flex" aria-label="Secciones">
          {ENLACES.map((e) => (
            <Link key={e.href} href={e.href} className="transition-colors hover:text-white">
              {e.texto}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {conSesion ? (
            <Link href="/inicio" className="inline-flex h-10 items-center gap-2 rounded-xl bg-sidebar-accent px-4 text-sm font-semibold text-sidebar">
              Ir a mi app <ArrowRight className="size-4" aria-hidden />
            </Link>
          ) : (
            <>
              <Link href="/entrar?modo=entrar" className="hidden h-10 items-center rounded-xl px-4 text-sm font-semibold text-white hover:bg-white/10 sm:inline-flex">
                Iniciar sesión
              </Link>
              <Link href="/entrar" className="inline-flex h-10 items-center rounded-xl bg-sidebar-accent px-4 text-sm font-semibold text-sidebar transition hover:brightness-110">
                Crear cuenta
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

export function PiePublico() {
  return (
    <footer className="bg-sidebar text-sidebar-foreground">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 md:grid-cols-[1.4fr_1fr_1fr] md:px-8">
        <div>
          <LogoPublico />
          <p className="mt-4 max-w-sm text-sm leading-relaxed">{DISCLAIMER}</p>
        </div>
        <div>
          <p className="text-xs font-semibold tracking-[0.14em] text-white uppercase">Producto</p>
          <ul className="mt-4 space-y-2 text-sm">
            {ENLACES.slice(0, 3).map((e) => (
              <li key={e.href}>
                <Link href={e.href} className="hover:text-white">
                  {e.texto}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="text-xs font-semibold tracking-[0.14em] text-white uppercase">Legal y cuenta</p>
          <ul className="mt-4 space-y-2 text-sm">
            <li>
              <Link href="/privacidad" className="hover:text-white">
                Aviso de privacidad
              </Link>
            </li>
            <li>
              <Link href="/profesionales" className="hover:text-white">
                Para especialistas
              </Link>
            </li>
            <li>
              <Link href="/entrar?modo=entrar" className="hover:text-white">
                Iniciar sesión
              </Link>
            </li>
            <li>
              <Link href="/entrar" className="hover:text-white">
                Crear cuenta
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto max-w-6xl px-5 py-6 text-xs md:px-8">© 2026 {APP_NAME}. Todos los derechos reservados.</p>
      </div>
    </footer>
  );
}
