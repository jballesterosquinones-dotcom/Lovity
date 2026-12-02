"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Crown, Lock } from "lucide-react";
import { Planes, precioPlan } from "@/components/planes";
import { plans } from "@/content/site";
import { Badge, Boton, Card, Cargando, PageHeader, SeccionTitulo } from "@/components/kit";
import { contratarMembresia, ES_BETA, miPlan, misSuscripciones, pesos, volverAFreemium, type MiPlan, type Suscripcion } from "@/lib/tienda";

const ESTADO: Record<Suscripcion["estado"], string> = { pendiente_pago: "Pendiente de pago", activa: "Activa", vencida: "Vencida", cancelada: "Cancelada" };
const NOMBRE: Record<string, string> = { bienestar: "Bienestar y belleza", control: "Control de peso y diabetes", integral: "Salud integral" };
const fecha = (d: string | null) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString("es-MX", { dateStyle: "medium" }) : "—");

export default function MembresiaPage() {
  return (
    <Suspense fallback={<Cargando />}>
      <Contenido />
    </Suspense>
  );
}

function Contenido() {
  const params = useSearchParams();
  const [plan, setPlan] = useState<MiPlan | undefined>(undefined);
  const [historial, setHistorial] = useState<Suscripcion[]>([]);
  const [error, setError] = useState<string | null>(params.get("pago") === "fallido" ? "El pago no se completó. Puedes intentarlo de nuevo." : null);
  const [cargando, setCargando] = useState(false);
  const mesesInicial = Number(params.get("meses")) || 3;
  // Plan elegido en la página de inicio (o al registrarse): se confirma y se paga con un clic.
  const elegido = plans.find((p) => p.id === params.get("plan") && p.precioMensual > 0);
  const mesesElegidos = [3, 6, 12].includes(mesesInicial) ? mesesInicial : 3;

  async function contratar(p: string, meses: number) {
    setError(null);
    setCargando(true);
    try {
      const { pago } = await contratarMembresia(p, meses);
      window.location.assign(pago);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo iniciar la contratación.");
      setCargando(false);
    }
  }

  useEffect(() => {
    let vigente = true;
    void Promise.all([miPlan(), misSuscripciones()]).then(([p, h]) => {
      if (!vigente) return;
      setPlan(p);
      setHistorial(h);
    });
    return () => {
      vigente = false;
    };
  }, []);

  if (plan === undefined) return <Cargando />;

  return (
    <>
      <PageHeader eyebrow="Lovity" title="Membresía" description="Tu plan de acompañamiento médico. Entre más largo, menor tu precio mensual; los socios tienen descuento en el Marketplace." />

      {ES_BETA && (
        <Card className="mb-6 border-primary/30 bg-primary-soft/40 text-sm">
          <p className="font-semibold text-primary">Modo beta: los pagos son simulados</p>
          <p className="mt-1 text-muted-foreground">Elige cualquier plan y se activa al instante, sin cobro, para que pruebes lo que incluye. Cambiar de plan reemplaza al actual.</p>
          {plan && (
            <Boton
              variant="secondary"
              className="mt-3"
              disabled={cargando}
              onClick={async () => {
                setCargando(true);
                try {
                  await volverAFreemium();
                  window.location.assign("/membresia?pago=freemium");
                } catch (e) {
                  setError(e instanceof Error ? e.message : "No se pudo cambiar el plan.");
                  setCargando(false);
                }
              }}
            >
              Volver a Freemium
            </Boton>
          )}
        </Card>
      )}
      {params.get("pago") === "simulado" && plan && <Card className="mb-6 border-ok/40 bg-ok-soft/40 text-sm text-ok">Listo: tu plan {plan.nombre} quedó activo (pago simulado del beta).</Card>}
      {params.get("pago") === "freemium" && !plan && <Card className="mb-6 text-sm">Volviste a Freemium. Así ven la app los usuarios sin membresía.</Card>}
      {params.get("pago") === "ok" && <Card className="mb-6 border-ok/40 bg-ok-soft/40 text-sm text-ok">¡Gracias! En cuanto Mercado Pago confirme el pago tu membresía queda activa.</Card>}

      {elegido && !params.get("pago") && (() => {
        const precio = precioPlan(elegido.precioMensual, mesesElegidos);
        return (
          <Card className="mb-8 border-2 border-primary/40">
            <p className="flex items-center gap-2 text-xs font-semibold tracking-[0.12em] text-primary uppercase">
              <span className="grid size-6 place-items-center rounded-full bg-primary text-[11px] text-primary-foreground">2</span>
              Último paso · Confirma y paga
            </p>
            <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="font-heading text-2xl font-medium">
                  {elegido.name} · {mesesElegidos} meses
                </p>
                <p className="text-sm text-muted-foreground">
                  {pesos(precio.mensual)} al mes{precio.ahorro > 0 ? ` · ahorras ${pesos(precio.ahorro)}` : ""}
                </p>
              </div>
              <p className="font-heading text-3xl font-medium tabular-nums">{pesos(precio.total)}</p>
            </div>
            <Boton className="mt-5 w-full sm:w-auto" disabled={cargando} onClick={() => contratar(elegido.id, mesesElegidos)}>
              <Lock className="size-4" aria-hidden />
              {cargando ? (ES_BETA ? "Activando…" : "Abriendo Mercado Pago…") : `Pagar ${pesos(precio.total)} con Mercado Pago`}
            </Boton>
            {error && <p className="mt-3 text-sm text-risk">{error}</p>}
            <p className="mt-3 text-xs text-muted-foreground">Pago seguro a través de Mercado Pago. Si prefieres otro plan o periodo, elígelo abajo.</p>
          </Card>
        );
      })()}

      <Card className="mb-10 flex flex-wrap items-center gap-4">
        <span className="grid size-12 place-items-center rounded-xl bg-primary-soft text-primary">
          <Crown className="size-6" aria-hidden />
        </span>
        <div className="flex-1">
          <p className="text-sm text-muted-foreground">Tu plan actual</p>
          <p className="font-heading text-2xl font-medium">{plan ? plan.nombre : "Freemium"}</p>
          <p className="text-sm text-muted-foreground">
            {plan
              ? `Vigente hasta el ${fecha(plan.fin)} · ${plan.descuento_tienda}% de descuento en la tienda y ${plan.descuento_peptidos}% en péptidos`
              : "Planes de nutrición y ejercicio, y seguimiento por tu cuenta, sin costo."}
          </p>
        </div>
      </Card>

      <section id="planes">
        <SeccionTitulo>{plan ? "Renueva o cambia de plan" : "Elige tu plan"}</SeccionTitulo>
        <Planes
          planActual={plan?.plan ?? null}
          mesesInicial={mesesInicial}
          cargando={cargando}
          alElegir={contratar}
        />
        {error && !elegido && <p className="mt-4 text-sm text-risk">{error}</p>}
        {plan && !ES_BETA && <p className="mt-2 text-xs text-muted-foreground">Si contratas otro periodo mientras tu plan está vigente, empieza al terminar el actual.</p>}
      </section>

      {historial.length > 0 && (
        <section className="mt-10">
          <SeccionTitulo cuenta={historial.length}>Historial</SeccionTitulo>
          <Card className="divide-y p-0">
            {historial.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center gap-4 px-5 py-4 text-sm">
                <div className="flex-1">
                  <p className="font-semibold">
                    {NOMBRE[s.plan] ?? s.plan} · {s.meses} meses
                  </p>
                  <p className="text-muted-foreground">
                    {fecha(s.inicio)} – {fecha(s.fin)} · {pesos(Number(s.precio_mensual))}/mes
                  </p>
                </div>
                <p className="font-semibold tabular-nums">{pesos(Number(s.total))}</p>
                <Badge tone={s.estado === "activa" ? "ok" : s.estado === "pendiente_pago" ? "warn" : "neutral"}>{ESTADO[s.estado]}</Badge>
              </div>
            ))}
          </Card>
        </section>
      )}
    </>
  );
}
