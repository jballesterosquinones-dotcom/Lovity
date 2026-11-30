"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CloudCheck, ShieldCheck, Smartphone, Sparkles } from "lucide-react";
import { Acceso } from "@/components/acceso";
import { inicioDeRol } from "@/components/admin-shell";
import { useRol } from "@/lib/clinica";
import { useNube } from "@/lib/nube";

export default function EntrarPage() {
  return (
    <Suspense fallback={null}>
      <Contenido />
    </Suspense>
  );
}

const BENEFICIOS = [
  { icon: Sparkles, texto: "Tu plan de salud hecho con tus propios análisis." },
  { icon: CloudCheck, texto: "Tus datos respaldados: no los pierdes si cambias de celular." },
  { icon: Smartphone, texto: "Entra desde tu celular o tu compu y ve lo mismo." },
  { icon: ShieldCheck, texto: "Solo tú puedes ver tu información. No la vendemos ni la compartimos." },
];

function Contenido() {
  const nube = useNube();
  const router = useRouter();
  const params = useSearchParams();
  const modo = params.get("modo") === "entrar" ? "entrar" : "crear";
  // Solo rutas internas ("//otro-sitio" también sería externa), para no redirigir a otro sitio.
  const pedida = params.get("siguiente") ?? "";
  const interna = /^\/(?![/\\])/.test(pedida) ? pedida : null;
  const rol = useRol();

  // Con sesión: a donde iba la persona; si no pidió nada, administradores y médicos van a su panel y los pacientes a su app.
  useEffect(() => {
    if (!nube.listo || !nube.usuario || (!interna && !rol.cargado)) return;
    router.replace(interna ?? (rol.equipo ? inicioDeRol(rol.equipo) : rol.medico ? "/medico" : "/inicio"));
  }, [nube.listo, nube.usuario, router, interna, rol.cargado, rol.medico, rol.equipo]);

  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 md:px-8 md:py-20 lg:grid-cols-[1fr_1.1fr] lg:items-start">
      <div className="relative overflow-hidden rounded-3xl bg-sidebar p-8 text-white md:p-10">
        <div className="pointer-events-none absolute -top-20 -right-20 size-72 rounded-full bg-sidebar-accent/20 blur-3xl" aria-hidden />
        <p className="relative text-xs font-semibold tracking-[0.14em] text-sidebar-accent uppercase">{modo === "crear" ? "Crea tu cuenta" : "Hola de nuevo"}</p>
        <h1 className="relative mt-3 font-heading text-4xl leading-[1.08] font-medium tracking-tight">
          {modo === "crear" ? "Empieza a entender tu salud." : "Qué gusto verte otra vez."}
        </h1>
        <ul className="relative mt-8 space-y-4">
          {BENEFICIOS.map(({ icon: Icon, texto }) => (
            <li key={texto} className="flex gap-3 text-[15px] text-sidebar-foreground">
              <Icon className="mt-0.5 size-5 shrink-0 text-sidebar-accent" aria-hidden />
              {texto}
            </li>
          ))}
        </ul>
      </div>
      <div>
        <h2 className="mb-4 font-heading text-2xl font-medium">{modo === "crear" ? "Crear cuenta gratis" : "Iniciar sesión"}</h2>
        <Acceso key={modo} modoInicial={modo} />
      </div>
    </div>
  );
}
