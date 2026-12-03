"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CalendarDays, ClipboardList, CloudCheck, FileHeart, Lock, ShieldCheck, Smartphone, Sparkles, Stethoscope, UserPlus, LogIn } from "lucide-react";
import { Acceso } from "@/components/acceso";
import { inicioDeRol } from "@/components/admin-shell";
import { precioPlan } from "@/components/planes";
import { plans } from "@/content/site";
import { useRol } from "@/lib/clinica";
import { cerrarSesion, useNube } from "@/lib/nube";
import { cn } from "@/lib/utils";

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

const BENEFICIOS_ESPECIALISTA = [
  { icon: FileHeart, texto: "El expediente de los pacientes que te autorizaron: estudios, composición corporal y avance." },
  { icon: ClipboardList, texto: "Notas clínicas e indicaciones que tu paciente ve en su app." },
  { icon: CalendarDays, texto: "Tu agenda y tus videoconsultas en el mismo lugar." },
  { icon: ShieldCheck, texto: "Acceso solo con el usuario autorizado por Lovity." },
];

const pesos = (n: number) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 });

/** Si la persona venía a contratar un plan de pago (/membresia?plan=…&meses=…), devuelve el plan y su precio. */
function planPedido(siguiente: string | null) {
  if (!siguiente?.startsWith("/membresia")) return null;
  const q = new URLSearchParams(siguiente.split("?")[1] ?? "");
  const plan = plans.find((p) => p.id === q.get("plan") && p.precioMensual > 0);
  if (!plan) return null;
  const meses = [3, 6, 12].includes(Number(q.get("meses"))) ? Number(q.get("meses")) : 3;
  return { plan, meses, ...precioPlan(plan.precioMensual, meses) };
}

function Contenido() {
  const nube = useNube();
  const router = useRouter();
  const params = useSearchParams();
  const pedido = params.get("modo");
  const especialista = pedido === "especialista";
  const modo = pedido === "entrar" || especialista ? "entrar" : "crear";
  const [sinAcceso, setSinAcceso] = useState(false);
  // Solo rutas internas ("//otro-sitio" también sería externa), para no redirigir a otro sitio.
  const pedida = params.get("siguiente") ?? "";
  const interna = /^\/(?![/\\])/.test(pedida) ? pedida : null;
  const compra = planPedido(interna);
  const rol = useRol();

  // Con sesión: a donde iba la persona; si no pidió nada, administradores y médicos van a su panel y los pacientes a su app.
  useEffect(() => {
    if (!nube.listo || !nube.usuario) return;
    if (especialista) {
      // Por «Soy especialista» solo entran médicos y equipo dados de alta por el administrador.
      if (!rol.cargado) return;
      if (!rol.medico && !rol.equipo) {
        // Se cierra la sesión y después se avisa (el aviso queda aunque ya no haya sesión).
        void cerrarSesion().then(() => setSinAcceso(true));
        return;
      }
      router.replace(rol.equipo ? inicioDeRol(rol.equipo) : "/medico");
      return;
    }
    if (!interna && !rol.cargado) return;
    router.replace(interna ?? (rol.equipo ? inicioDeRol(rol.equipo) : rol.medico ? "/medico" : "/inicio"));
  }, [nube.listo, nube.usuario, router, interna, especialista, rol.cargado, rol.medico, rol.equipo]);

  // Cambiar de pestaña conserva a dónde iba la persona.
  const cambiarModo = (m: "crear" | "entrar" | "especialista") => {
    setSinAcceso(false);
    const q = new URLSearchParams(params.toString());
    q.set("modo", m);
    router.replace(`/entrar?${q.toString()}`, { scroll: false });
  };

  const crear = modo === "crear";

  return (
    <div className="mx-auto max-w-6xl px-5 py-10 md:px-8 md:py-16">
      {compra && (
        <div className="mb-8 rounded-3xl border border-primary/25 bg-primary-soft/40 p-5 md:p-6">
          <ol className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs font-semibold tracking-[0.12em] uppercase">
            <li className="flex items-center gap-2 text-primary">
              <span className="grid size-6 place-items-center rounded-full bg-primary text-[11px] text-primary-foreground">1</span>
              Tu cuenta
            </li>
            <li className="h-px w-8 bg-border" aria-hidden />
            <li className="flex items-center gap-2 text-muted-foreground">
              <span className="grid size-6 place-items-center rounded-full border text-[11px]">2</span>
              Pago seguro
            </li>
          </ol>
          <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm text-muted-foreground">Estás contratando</p>
              <p className="font-heading text-2xl font-medium">
                {compra.plan.name} · {compra.meses} meses
              </p>
            </div>
            <div className="text-right">
              <p className="font-heading text-2xl font-medium">
                {pesos(compra.mensual)}
                <span className="ml-1 text-sm font-normal text-muted-foreground">/ mes</span>
              </p>
              <p className="text-sm text-muted-foreground">{pesos(compra.total)} en total</p>
            </div>
          </div>
          <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
            <Lock className="size-4" aria-hidden /> Crea tu cuenta o inicia sesión y enseguida pasas al pago con Mercado Pago.
          </p>
        </div>
      )}

      <div className="grid gap-10 lg:grid-cols-[1fr_1.1fr] lg:items-start">
        <div className="relative hidden overflow-hidden rounded-3xl bg-sidebar p-8 text-white md:p-10 lg:block">
          <div className="pointer-events-none absolute -top-20 -right-20 size-72 rounded-full bg-sidebar-accent/20 blur-3xl" aria-hidden />
          <p className="relative text-xs font-semibold tracking-[0.14em] text-sidebar-accent uppercase">{especialista ? "Portal de especialistas" : crear ? "Crea tu cuenta" : "Hola de nuevo"}</p>
          <h1 className="relative mt-3 font-heading text-4xl leading-[1.08] font-medium tracking-tight">
            {especialista ? "Acompaña a tus pacientes desde un solo lugar." : crear ? "Empieza a entender tu salud." : "Qué gusto verte otra vez."}
          </h1>
          <ul className="relative mt-8 space-y-4">
            {(especialista ? BENEFICIOS_ESPECIALISTA : BENEFICIOS).map(({ icon: Icon, texto }) => (
              <li key={texto} className="flex gap-3 text-[15px] text-sidebar-foreground">
                <Icon className="mt-0.5 size-5 shrink-0 text-sidebar-accent" aria-hidden />
                {texto}
              </li>
            ))}
          </ul>
        </div>

        <div>
          {/* Dos opciones claras: registrarse o entrar */}
          <div className="grid grid-cols-2 gap-3" role="tablist" aria-label="¿Ya tienes cuenta?">
            {(
              [
                { m: "crear", Icono: UserPlus, titulo: "Soy nuevo", detalle: "Crear cuenta" },
                { m: "entrar", Icono: LogIn, titulo: "Ya tengo cuenta", detalle: "Iniciar sesión" },
              ] as const
            ).map(({ m, Icono, titulo, detalle }) => {
              const activo = !especialista && modo === m;
              return (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={activo}
                  onClick={() => cambiarModo(m)}
                  className={cn(
                    "flex items-center gap-3 rounded-2xl border-2 p-4 text-left transition",
                    activo ? "border-primary bg-primary text-primary-foreground shadow-md" : "border-border bg-card hover:border-primary/40",
                  )}
                >
                  <Icono className={cn("size-6 shrink-0", activo ? "text-primary-foreground" : "text-primary")} aria-hidden />
                  <span>
                    <span className="block text-base font-semibold leading-tight">{titulo}</span>
                    <span className={cn("block text-sm", activo ? "text-primary-foreground/80" : "text-muted-foreground")}>{detalle}</span>
                  </span>
                </button>
              );
            })}
          </div>

          {/* Acceso aparte para especialistas autorizados */}
          <button
            type="button"
            onClick={() => cambiarModo("especialista")}
            aria-pressed={especialista}
            className={cn(
              "mt-3 flex w-full items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left transition",
              especialista ? "border-sidebar bg-sidebar text-white shadow-md" : "border-dashed border-border bg-card hover:border-primary/40",
            )}
          >
            <Stethoscope className={cn("size-6 shrink-0", especialista ? "text-sidebar-accent" : "text-primary")} aria-hidden />
            <span>
              <span className="block text-base font-semibold leading-tight">Soy especialista Lovity</span>
              <span className={cn("block text-sm", especialista ? "text-white/70" : "text-muted-foreground")}>Médicos y nutriólogos autorizados</span>
            </span>
          </button>

          <h2 className="mt-8 mb-2 font-heading text-2xl font-medium">
            {especialista ? "Acceso para especialistas" : crear ? (compra ? "Crea tu cuenta para continuar" : "Crea tu cuenta gratis") : compra ? "Inicia sesión para continuar" : "Inicia sesión"}
          </h2>
          {especialista && (
            <p className="mb-4 text-sm text-muted-foreground">
              Entra con el usuario y la contraseña que te entregó Lovity. Si aún no tienes acceso,{" "}
              <a href="/profesionales" className="font-semibold text-primary hover:underline">
                solicítalo aquí
              </a>
              .
            </p>
          )}
          {sinAcceso && (
            <p role="alert" className="mb-4 rounded-xl bg-risk-soft px-4 py-3 text-sm text-risk">
              Esta cuenta no tiene acceso de especialista. Si eres paciente, entra por «Ya tengo cuenta». Si eres especialista, pide tu acceso al
              administrador de Lovity.
            </p>
          )}
          {!especialista && <div className="mb-4" />}
          <Acceso
            key={especialista ? "especialista" : modo}
            soloEntrar={especialista}
            modo={modo}
            alCambiarModo={cambiarModo}
            datosRegistro={
              compra
                ? {
                    plan_nombre: compra.plan.name,
                    plan_meses: String(compra.meses),
                    plan_mensual: pesos(compra.mensual),
                    plan_total: pesos(compra.total),
                    plan_incluye: compra.plan.features.join(" · "),
                  }
                : undefined
            }
          />
        </div>
      </div>
    </div>
  );
}
