"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { nav } from "@/content/site";
import logoDark from "../../public/logo-dark.png";
import logoLight from "../../public/logo-light.png";

// Menú transparente sobre la portada que se vuelve sólido al desplazarse.
export function SiteHeader() {
  const [solid, setSolid] = useState(false);

  useEffect(() => {
    const onScroll = () => setSolid(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 transition-colors duration-500 ${
        solid ? "border-b border-line bg-ivory/90 text-espresso backdrop-blur-md" : "bg-gradient-to-b from-espresso/50 to-transparent text-ivory"
      }`}
    >
      <div className="mx-auto flex max-w-[1440px] items-center justify-between px-4 py-4 sm:px-10">
        <a href="#" aria-label="Lovity inicio" className="shrink-0">
          <Image src={solid ? logoDark : logoLight} alt="Lovity" priority className="h-8 w-auto sm:h-10" />
        </a>
        <nav className="hidden gap-6 whitespace-nowrap xl:flex 2xl:gap-9">
          {nav.map((item) => (
            <a key={item.href} href={item.href} className="eyebrow opacity-85 transition hover:opacity-100">
              {item.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-3 sm:gap-5">
          <Link href="/entrar?modo=entrar" className="whitespace-nowrap eyebrow text-[0.64rem] tracking-[0.1em] opacity-90 transition hover:opacity-100 sm:text-[0.7rem] sm:tracking-[0.24em]">
            Iniciar sesión
          </Link>
          <Link
            href="/entrar?modo=crear"
            className={`whitespace-nowrap px-3 py-2.5 eyebrow text-[0.64rem] tracking-[0.1em] transition sm:px-5 sm:py-3 sm:text-[0.7rem] sm:tracking-[0.24em] ${
              solid ? "bg-bordeaux text-ivory hover:bg-wine" : "bg-ivory text-bordeaux hover:bg-champagne"
            }`}
          >
            Crear cuenta
          </Link>
        </div>
      </div>
    </header>
  );
}
