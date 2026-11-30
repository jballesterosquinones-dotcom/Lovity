"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, Lock, Minus, Plus, Trash2, Truck } from "lucide-react";
import { Boton, Card, Cargando, PageHeader, SeccionTitulo } from "@/components/kit";
import {
  cambiarCantidad,
  catalogo,
  cotizar,
  crearPedido,
  ES_BETA,
  direccionGuardada,
  guardarDireccion,
  indicacionesActivas,
  miPlan,
  precioSocio,
  pesos,
  puedeComprar,
  useCarrito,
  vaciarCarrito,
  type DireccionEnvio,
  type MiPlan,
  type OpcionEnvio,
  type Producto,
} from "@/lib/tienda";
import { cn } from "@/lib/utils";

// Claves de estado que usa envia.com.
const ESTADOS: [string, string][] = [
  ["AG", "Aguascalientes"], ["BC", "Baja California"], ["BS", "Baja California Sur"], ["CM", "Campeche"], ["CS", "Chiapas"], ["CH", "Chihuahua"],
  ["CX", "Ciudad de México"], ["CO", "Coahuila"], ["CL", "Colima"], ["DG", "Durango"], ["EM", "Estado de México"], ["GT", "Guanajuato"],
  ["GR", "Guerrero"], ["HG", "Hidalgo"], ["JA", "Jalisco"], ["MI", "Michoacán"], ["MO", "Morelos"], ["NA", "Nayarit"], ["NL", "Nuevo León"],
  ["OA", "Oaxaca"], ["PU", "Puebla"], ["QT", "Querétaro"], ["QR", "Quintana Roo"], ["SL", "San Luis Potosí"], ["SI", "Sinaloa"], ["SO", "Sonora"],
  ["TB", "Tabasco"], ["TM", "Tamaulipas"], ["TL", "Tlaxcala"], ["VE", "Veracruz"], ["YU", "Yucatán"], ["ZA", "Zacatecas"],
];
const VACIA: DireccionEnvio = { nombre: "", telefono: "", calle: "", numero: "", colonia: "", ciudad: "", estado: "", cp: "", referencias: "" };
const CAMPO = "mt-1 h-10 w-full rounded-xl border border-input bg-card px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";

export default function CarritoPage() {
  return (
    <Suspense fallback={<Cargando />}>
      <Contenido />
    </Suspense>
  );
}

function Contenido() {
  const params = useSearchParams();
  const carrito = useCarrito();
  const [productos, setProductos] = useState<Producto[] | null>(null);
  const [indicadas, setIndicadas] = useState<{ ref: string; nombre: string }[]>([]);
  const [socio, setSocio] = useState<MiPlan>(null);
  const [direccion, setDireccion] = useState<DireccionEnvio>(VACIA);
  const [opciones, setOpciones] = useState<OpcionEnvio[] | null>(null);
  const [elegida, setElegida] = useState<OpcionEnvio | null>(null);
  const [error, setError] = useState<string | null>(params.get("pago") === "fallido" ? "El pago no se completó. Puedes intentarlo de nuevo." : null);
  const [cargando, setCargando] = useState<"cotizar" | "pagar" | null>(null);

  useEffect(() => {
    let vigente = true;
    void Promise.all([catalogo(), indicacionesActivas(), miPlan()]).then(([p, i, m]) => {
      if (!vigente) return;
      setProductos(p);
      setIndicadas(i);
      setSocio(m);
      setDireccion(direccionGuardada() ?? VACIA);
    });
    return () => {
      vigente = false;
    };
  }, []);

  if (!productos) return <Cargando />;
  const lineas = carrito.map((l) => ({ ...l, producto: productos.find((p) => p.id === l.producto_id) })).filter((l) => l.producto) as { producto_id: string; cantidad: number; producto: Producto }[];
  const lista = lineas.reduce((s, l) => s + l.producto.precio * l.cantidad, 0);
  const subtotal = lineas.reduce((s, l) => s + precioSocio(l.producto, socio) * l.cantidad, 0);
  const descuento = lista - subtotal;
  const bloqueados = lineas.filter((l) => !puedeComprar(l.producto, indicadas));
  const campo = (k: keyof DireccionEnvio) => ({
    value: direccion[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      setDireccion({ ...direccion, [k]: e.target.value });
      setOpciones(null);
      setElegida(null);
    },
  });

  return (
    <>
      <Link href="/marketplace" className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Seguir comprando
      </Link>
      <PageHeader eyebrow="Tienda EleviaMD" title="Tu carrito" />

      {lineas.length === 0 ? (
        <Card className="px-6 py-12 text-center">
          <p className="font-heading text-2xl font-medium">Tu carrito está vacío</p>
          <Link href="/marketplace#tienda" className="mt-4 inline-block text-sm font-semibold text-primary">
            Ver productos
          </Link>
        </Card>
      ) : (
        <div className="grid gap-8 lg:grid-cols-[1.3fr_1fr]">
          <div className="space-y-8">
            <section>
              <SeccionTitulo cuenta={lineas.length}>Productos</SeccionTitulo>
              <Card className="divide-y p-0">
                {lineas.map(({ producto, cantidad }) => (
                  <div key={producto.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
                    <div className="min-w-40 flex-1">
                      <p className="font-semibold">{producto.nombre}</p>
                      <p className="text-sm text-muted-foreground">
                        {producto.presentacion} · {pesos(producto.precio)}
                      </p>
                      {!puedeComprar(producto, indicadas) && <p className="mt-1 text-xs text-risk">Requiere una indicación activa de tu médico.</p>}
                    </div>
                    <div className="flex items-center gap-1 rounded-xl border">
                      <button type="button" aria-label="Quitar una" className="grid size-9 place-items-center" onClick={() => cambiarCantidad(producto.id, cantidad - 1)}>
                        <Minus className="size-4" aria-hidden />
                      </button>
                      <span className="w-6 text-center text-sm tabular-nums">{cantidad}</span>
                      <button type="button" aria-label="Agregar una" disabled={cantidad >= Math.min(20, producto.stock)} className="grid size-9 place-items-center disabled:opacity-40" onClick={() => cambiarCantidad(producto.id, cantidad + 1)}>
                        <Plus className="size-4" aria-hidden />
                      </button>
                    </div>
                    <p className="w-24 text-right font-semibold tabular-nums">{pesos(precioSocio(producto, socio) * cantidad)}</p>
                    <button type="button" aria-label={`Quitar ${producto.nombre}`} className="text-muted-foreground hover:text-risk" onClick={() => cambiarCantidad(producto.id, 0)}>
                      <Trash2 className="size-4" aria-hidden />
                    </button>
                  </div>
                ))}
              </Card>
            </section>

            <section>
              <SeccionTitulo>Dirección de envío</SeccionTitulo>
              <Card>
                <form
                  className="grid gap-3 sm:grid-cols-2"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setError(null);
                    setCargando("cotizar");
                    try {
                      guardarDireccion(direccion);
                      const { opciones } = await cotizar(carrito, direccion);
                      setOpciones(opciones);
                      setElegida(opciones[0] ?? null);
                    } catch (err) {
                      setError(err instanceof Error ? err.message : "No se pudo cotizar.");
                    } finally {
                      setCargando(null);
                    }
                  }}
                >
                  <label className="text-sm sm:col-span-2">
                    Nombre de quien recibe
                    <input required minLength={3} autoComplete="name" className={CAMPO} {...campo("nombre")} />
                  </label>
                  <label className="text-sm">
                    Teléfono (10 dígitos)
                    <input required inputMode="tel" pattern="[0-9 ]{10,14}" autoComplete="tel-national" className={CAMPO} {...campo("telefono")} />
                  </label>
                  <label className="text-sm">
                    Código postal
                    <input required inputMode="numeric" pattern="\d{5}" maxLength={5} autoComplete="postal-code" className={CAMPO} {...campo("cp")} />
                  </label>
                  <label className="text-sm">
                    Calle
                    <input required autoComplete="address-line1" className={CAMPO} {...campo("calle")} />
                  </label>
                  <label className="text-sm">
                    Número (exterior e interior)
                    <input required className={CAMPO} {...campo("numero")} />
                  </label>
                  <label className="text-sm">
                    Colonia
                    <input required className={CAMPO} {...campo("colonia")} />
                  </label>
                  <label className="text-sm">
                    Ciudad o municipio
                    <input required autoComplete="address-level2" className={CAMPO} {...campo("ciudad")} />
                  </label>
                  <label className="text-sm">
                    Estado
                    <select required className={CAMPO} {...campo("estado")}>
                      <option value="" disabled>
                        Elige tu estado
                      </option>
                      {ESTADOS.map(([clave, nombre]) => (
                        <option key={clave} value={clave}>
                          {nombre}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="text-sm">
                    Referencias (opcional)
                    <input maxLength={200} placeholder="Entre calles, color de la casa…" className={CAMPO} {...campo("referencias")} />
                  </label>
                  <div className="sm:col-span-2">
                    <Boton type="submit" variant="secondary" disabled={cargando !== null || bloqueados.length > 0}>
                      <Truck className="size-4" aria-hidden /> {cargando === "cotizar" ? "Cotizando con las paqueterías…" : "Cotizar envío"}
                    </Boton>
                  </div>
                </form>
              </Card>
            </section>
          </div>

          <aside className="lg:sticky lg:top-8 lg:self-start">
            <SeccionTitulo>Resumen</SeccionTitulo>
            <Card>
              {opciones && (
                <fieldset className="mb-5 space-y-2">
                  <legend className="mb-2 text-sm font-semibold">Elige tu envío</legend>
                  {opciones.map((o) => (
                    <label key={`${o.carrier}-${o.service}`} className={cn("flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-sm", elegida === o && "border-primary bg-primary-soft")}>
                      <input type="radio" name="envio" checked={elegida === o} onChange={() => setElegida(o)} className="accent-[var(--primary)]" />
                      <span className="flex-1">
                        <span className="block font-medium">{o.nombre}</span>
                        <span className="text-xs text-muted-foreground">{o.estimado}</span>
                      </span>
                      <span className="font-semibold tabular-nums">{pesos(o.precio)}</span>
                    </label>
                  ))}
                </fieldset>
              )}
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Productos</dt>
                  <dd className="tabular-nums">{pesos(lista)}</dd>
                </div>
                {descuento > 0 && (
                  <div className="flex justify-between text-ok">
                    <dt>Descuento socio {socio?.nombre}</dt>
                    <dd className="tabular-nums">−{pesos(descuento)}</dd>
                  </div>
                )}
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Envío</dt>
                  <dd className="tabular-nums">{elegida ? pesos(elegida.precio) : "Por cotizar"}</dd>
                </div>
                <div className="flex justify-between border-t pt-3 text-base font-semibold">
                  <dt>Total</dt>
                  <dd className="tabular-nums">{pesos(subtotal + (elegida?.precio ?? 0))}</dd>
                </div>
              </dl>
              {bloqueados.length > 0 && <p className="mt-4 text-sm text-risk">Quita los productos que requieren receta o pide a tu médico la indicación.</p>}
              {error && <p className="mt-4 text-sm text-risk">{error}</p>}
              <Boton
                className="mt-5 w-full"
                disabled={!elegida || cargando !== null || bloqueados.length > 0}
                onClick={async () => {
                  if (!elegida) return;
                  setError(null);
                  setCargando("pagar");
                  try {
                    const { pago } = await crearPedido(carrito, direccion, elegida);
                    vaciarCarrito();
                    window.location.assign(pago);
                  } catch (err) {
                    setError(err instanceof Error ? err.message : "No se pudo crear el pedido.");
                    setCargando(null);
                  }
                }}
              >
                <Lock className="size-4" aria-hidden /> {ES_BETA ? (cargando === "pagar" ? "Procesando…" : "Pagar (simulado en beta)") : cargando === "pagar" ? "Abriendo Mercado Pago…" : "Pagar con Mercado Pago"}
              </Boton>
              <p className="mt-3 text-center text-xs text-muted-foreground">{ES_BETA ? "Entorno beta: el pago se simula, no se cobra nada. El pedido aparece pagado y descuenta inventario." : "Tarjeta, meses sin intereses, OXXO o transferencia en la página segura de Mercado Pago."}</p>
            </Card>
          </aside>
        </div>
      )}
    </>
  );
}
