import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Solo lo importan rutas del servidor (app/api): aquí se leen las claves de envia.com y Mercado Pago.

/**
 * Tienda EleviaMD del lado del servidor. Los precios, el inventario, la receta y el envío se verifican aquí; el
 * navegador solo manda qué productos y cuántos, y la dirección.
 */

export type Direccion = {
  nombre: string;
  telefono: string;
  calle: string;
  numero: string;
  colonia: string;
  ciudad: string;
  estado: string;
  cp: string;
  referencias?: string;
};
export type ItemPedido = { producto_id: string; cantidad: number };
export type Producto = { id: string; sku: string; nombre: string; categoria: string; precio: number; requiere_receta: boolean; ref: string; stock: number; peso_kg: number; activo: boolean };
export type OpcionEnvio = { carrier: string; service: string; nombre: string; precio: number; estimado: string };

/** Estados de México con la clave que usa envia.com. */
export const ESTADOS_MX: Record<string, string> = {
  AG: "Aguascalientes", BC: "Baja California", BS: "Baja California Sur", CM: "Campeche", CS: "Chiapas", CH: "Chihuahua",
  CX: "Ciudad de México", CO: "Coahuila", CL: "Colima", DG: "Durango", EM: "Estado de México", GT: "Guanajuato", GR: "Guerrero",
  HG: "Hidalgo", JA: "Jalisco", MI: "Michoacán", MO: "Morelos", NA: "Nayarit", NL: "Nuevo León", OA: "Oaxaca", PU: "Puebla",
  QT: "Querétaro", QR: "Quintana Roo", SL: "San Luis Potosí", SI: "Sinaloa", SO: "Sonora", TB: "Tabasco", TM: "Tamaulipas",
  TL: "Tlaxcala", VE: "Veracruz", YU: "Yucatán", ZA: "Zacatecas",
};

export function admin(): SupabaseClient {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
}

const txt = (x: unknown, min: number, max: number) => (typeof x === "string" && x.trim().length >= min && x.trim().length <= max ? x.trim() : null);

/** Valida y limpia la dirección de envío; null si falta algo. */
export function limpiarDireccion(x: unknown): Direccion | null {
  const d = (x ?? {}) as Record<string, unknown>;
  const dir = {
    nombre: txt(d.nombre, 3, 80),
    telefono: typeof d.telefono === "string" ? d.telefono.replace(/\D/g, "").slice(-10) : "",
    calle: txt(d.calle, 2, 100),
    numero: txt(d.numero, 1, 20),
    colonia: txt(d.colonia, 2, 80),
    ciudad: txt(d.ciudad, 2, 80),
    estado: typeof d.estado === "string" && ESTADOS_MX[d.estado] ? d.estado : null,
    cp: typeof d.cp === "string" && /^\d{5}$/.test(d.cp.trim()) ? d.cp.trim() : null,
    referencias: txt(d.referencias, 0, 200) ?? "",
  };
  if (!dir.nombre || dir.telefono.length !== 10 || !dir.calle || !dir.numero || !dir.colonia || !dir.ciudad || !dir.estado || !dir.cp) return null;
  return dir as Direccion;
}

/** Valida la lista de artículos: ids válidos, cantidades de 1 a 20, sin repetir. */
export function limpiarItems(x: unknown): ItemPedido[] | null {
  if (!Array.isArray(x) || x.length === 0 || x.length > 30) return null;
  const items = x.map((i) => ({ producto_id: String((i as ItemPedido)?.producto_id ?? ""), cantidad: Math.round(Number((i as ItemPedido)?.cantidad)) }));
  if (items.some((i) => !/^[0-9a-f-]{36}$/.test(i.producto_id) || !(i.cantidad >= 1 && i.cantidad <= 20))) return null;
  if (new Set(items.map((i) => i.producto_id)).size !== items.length) return null;
  return items;
}

/** Productos del carrito con precio e inventario reales. Lanza un error legible si algo no se puede vender. */
export async function productosDelCarrito(db: SupabaseClient, items: ItemPedido[]): Promise<{ producto: Producto; cantidad: number }[]> {
  const { data, error } = await db.from("productos").select("id, sku, nombre, categoria, precio, requiere_receta, ref, stock, peso_kg, activo").in("id", items.map((i) => i.producto_id));
  if (error) throw error;
  return items.map((i) => {
    const producto = (data as Producto[]).find((p) => p.id === i.producto_id);
    if (!producto || !producto.activo) throw new ErrorTienda("Un producto de tu carrito ya no está disponible.");
    if (producto.stock < i.cantidad) throw new ErrorTienda(`Solo quedan ${producto.stock} piezas de ${producto.nombre}.`);
    return { producto: { ...producto, precio: Number(producto.precio), peso_kg: Number(producto.peso_kg) }, cantidad: i.cantidad };
  });
}

export class ErrorTienda extends Error {}

/** Los productos con receta solo se venden si el médico del paciente le tiene una indicación activa de ese producto. */
export async function verificarRecetas(db: SupabaseClient, pacienteId: string, lineas: { producto: Producto }[]) {
  const conReceta = lineas.filter((l) => l.producto.requiere_receta);
  if (!conReceta.length) return;
  const { data } = await db.from("indicaciones").select("ref, nombre").eq("paciente_id", pacienteId).eq("estado", "activa");
  const indicadas = (data ?? []) as { ref: string; nombre: string }[];
  for (const { producto } of conReceta) {
    const ok = indicadas.some((i) => (producto.ref && i.ref === producto.ref) || i.nombre.toLowerCase() === producto.nombre.toLowerCase());
    if (!ok) throw new ErrorTienda(`${producto.nombre} requiere una indicación activa de tu médico.`);
  }
}

export type DescuentoSocio = { plan: string; nombre: string; tienda: number; peptidos: number } | null;

/** Descuento de socio vigente (membresía activa) del paciente; null si es Freemium. */
export async function descuentoSocio(db: SupabaseClient, pacienteId: string): Promise<DescuentoSocio> {
  const hoy = new Date().toISOString().slice(0, 10);
  const { data } = await db
    .from("suscripciones")
    .select("plan, fin, planes(nombre, descuento_tienda, descuento_peptidos)")
    .eq("paciente_id", pacienteId)
    .eq("estado", "activa")
    .gte("fin", hoy)
    .order("fin", { ascending: false })
    .limit(1)
    .maybeSingle<{ plan: string; planes: { nombre: string; descuento_tienda: number; descuento_peptidos: number } }>();
  return data ? { plan: data.plan, nombre: data.planes.nombre, tienda: Number(data.planes.descuento_tienda), peptidos: Number(data.planes.descuento_peptidos) } : null;
}

/** Precio unitario con el descuento de socio (los péptidos usan su propio porcentaje). */
export const precioConDescuento = (p: Producto, d: DescuentoSocio) => {
  const pct = d ? (p.categoria === "peptido" ? d.peptidos : d.tienda) : 0;
  return Math.round(p.precio * (1 - pct / 100) * 100) / 100;
};

type Config = { origen: Record<string, string>; empaque: { length: number; width: number; height: number }; paqueterias: string[] };

export async function configTienda(db: SupabaseClient): Promise<Config> {
  const { data, error } = await db.from("tienda_config").select("origen, empaque, paqueterias").eq("id", 1).single<Config>();
  if (error) throw error;
  return data;
}

const PAQUETERIA: Record<string, string> = { fedex: "FedEx", dhl: "DHL", estafeta: "Estafeta", paquetexpress: "Paquetexpress", redpack: "Redpack" };

/** Cotiza con envia.com en todas las paqueterías configuradas a la vez; devuelve las opciones ordenadas por precio. */
export async function cotizarEnvio(config: Config, destino: Direccion, lineas: { producto: Producto; cantidad: number }[], soloCarrier?: string): Promise<OpcionEnvio[]> {
  const clave = process.env.ENVIA_API_KEY;
  if (!clave) throw new ErrorTienda("El envío no está configurado.");
  const peso = Math.max(0.5, lineas.reduce((s, l) => s + l.producto.peso_kg * l.cantidad, 0) + 0.2);
  const valor = lineas.reduce((s, l) => s + l.producto.precio * l.cantidad, 0);
  const o = config.origen;
  const cuerpo = (carrier: string) => ({
    origin: { name: o.name, company: o.company, email: o.email, phone_code: "+52", phone: o.phone, street: o.street, number: o.number, district: o.district, city: o.city, state: o.state, country: "MX", postalCode: o.postalCode },
    destination: {
      name: destino.nombre, phone_code: "+52", phone: destino.telefono, street: destino.calle, number: destino.numero, district: destino.colonia,
      city: destino.ciudad, state: destino.estado, country: "MX", postalCode: destino.cp, reference: destino.referencias ?? "",
    },
    packages: [{ type: "box", content: "Suplementos y productos de bienestar", amount: 1, name: "Pedido EleviaMD", declaredValue: Math.round(valor), lengthUnit: "CM", weightUnit: "KG", weight: Math.round(peso * 100) / 100, dimensions: config.empaque }],
    settings: { currency: "MXN" },
    shipment: { type: 1, import: 0, carrier },
  });

  const carriers = soloCarrier ? [soloCarrier] : config.paqueterias;
  const respuestas = await Promise.all(
    carriers.map(async (carrier) => {
      try {
        const r = await fetch("https://api.envia.com/ship/rate/", {
          method: "POST",
          headers: { authorization: `Bearer ${clave}`, "content-type": "application/json" },
          body: JSON.stringify(cuerpo(carrier)),
          signal: AbortSignal.timeout(20_000),
        });
        const d = (await r.json()) as { data?: { carrier: string; service: string; serviceDescription?: string; carrierDescription?: string; totalPrice: number; deliveryEstimate?: string }[] };
        return Array.isArray(d.data) ? d.data : [];
      } catch {
        return [];
      }
    }),
  );
  return respuestas
    .flat()
    // Las variantes "_od"/"_do" son entregas en sucursal de la paquetería; se ofrece entrega a domicilio.
    .filter((x) => typeof x.totalPrice === "number" && !/_(od|do)$/.test(x.service))
    .map((x) => ({
      carrier: x.carrier,
      service: x.service,
      nombre: `${PAQUETERIA[x.carrier] ?? x.carrierDescription ?? x.carrier.toUpperCase()} ${x.service === "express" ? "Express" : "Estándar"}`,
      precio: Math.ceil(x.totalPrice),
      estimado: x.deliveryEstimate ?? "",
    }))
    .sort((a, b) => a.precio - b.precio);
}

/** Minutos que se apartan las piezas de un pedido nuevo y que dura su liga de pago. */
export const MINUTOS_APARTADO = 30;

/** Cierra la liga de pago de un pedido (al cancelarlo) para que ya no se pueda pagar. */
export async function cerrarPreferencia(preferenciaId: string): Promise<boolean> {
  const token = process.env.MERCADOPAGO_ACCESS_TOKEN;
  if (!token) return false;
  const r = await fetch(`https://api.mercadopago.com/checkout/preferences/${encodeURIComponent(preferenciaId)}`, {
    method: "PUT",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ expires: true, expiration_date_to: new Date().toISOString() }),
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  if (!r?.ok) console.error("mercadopago cerrar liga", r?.status ?? "sin respuesta");
  return !!r?.ok;
}

/** Devuelve completo un pago (pedido cancelado o sin piezas). La llave evita reembolsar dos veces si el aviso se repite. */
export async function reembolsarPago(pagoId: string): Promise<boolean> {
  const token = process.env.MERCADOPAGO_ACCESS_TOKEN;
  if (!token || !/^\d+$/.test(pagoId)) return false;
  const r = await fetch(`https://api.mercadopago.com/v1/payments/${pagoId}/refunds`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json", "x-idempotency-key": `reembolso-${pagoId}` },
    body: "{}",
    signal: AbortSignal.timeout(15_000),
  }).catch(() => null);
  if (!r?.ok) console.error("mercadopago reembolso", pagoId, r?.status ?? "sin respuesta");
  return !!r?.ok;
}

/** Crea el cobro en Mercado Pago (Checkout Pro) y devuelve la liga de pago. */
export async function crearPreferencia(p: { pedidoId: string; correo: string | undefined; lineas: { producto: Producto; cantidad: number }[]; envio: OpcionEnvio; origen: string; descuento?: DescuentoSocio }): Promise<{ id: string; url: string }> {
  const token = process.env.MERCADOPAGO_ACCESS_TOKEN;
  if (!token) throw new ErrorTienda("El pago en línea aún no está configurado.");
  const r = await fetch("https://api.mercadopago.com/checkout/preferences", {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json", "x-idempotency-key": p.pedidoId },
    body: JSON.stringify({
      items: [
        ...p.lineas.map((l) => ({ id: l.producto.sku, title: l.producto.nombre, quantity: l.cantidad, unit_price: precioConDescuento(l.producto, p.descuento ?? null), currency_id: "MXN" })),
        { id: "envio", title: `Envío ${p.envio.nombre}`, quantity: 1, unit_price: p.envio.precio, currency_id: "MXN" },
      ],
      payer: p.correo ? { email: p.correo } : undefined,
      external_reference: p.pedidoId,
      back_urls: {
        success: `${p.origen}/marketplace/pedidos?pedido=${p.pedidoId}`,
        pending: `${p.origen}/marketplace/pedidos?pedido=${p.pedidoId}`,
        failure: `${p.origen}/marketplace/carrito?pago=fallido`,
      },
      auto_return: "approved",
      notification_url: `${p.origen}/api/mercadopago/webhook`,
      statement_descriptor: "ELEVIAMD",
      // La liga dura lo mismo que el apartado de piezas: pasado ese tiempo ya no se puede pagar.
      expires: true,
      expiration_date_to: new Date(Date.now() + MINUTOS_APARTADO * 60_000).toISOString(),
    }),
  });
  const d = (await r.json()) as { id?: string; init_point?: string; message?: string };
  if (!r.ok || !d.id || !d.init_point) {
    console.error("mercadopago preferencia", r.status, d.message);
    throw new ErrorTienda("No se pudo crear el cobro. Intenta de nuevo.");
  }
  return { id: d.id, url: d.init_point };
}

/** Consulta un pago directamente en Mercado Pago (nunca se confía en lo que llega en la notificación). */
export async function pagoMercadoPago(id: string): Promise<{ status: string; external_reference: string | null; transaction_amount: number } | null> {
  const token = process.env.MERCADOPAGO_ACCESS_TOKEN;
  if (!token || !/^\d+$/.test(id)) return null;
  const r = await fetch(`https://api.mercadopago.com/v1/payments/${id}`, { headers: { authorization: `Bearer ${token}` } });
  if (!r.ok) return null;
  return r.json();
}

/** Cobro de una membresía en Mercado Pago (la referencia lleva el prefijo "sus:"). */
export async function crearPreferenciaMembresia(p: { suscripcionId: string; correo: string | undefined; plan: string; meses: number; total: number; origen: string }): Promise<{ id: string; url: string }> {
  const token = process.env.MERCADOPAGO_ACCESS_TOKEN;
  if (!token) throw new ErrorTienda("El pago en línea aún no está configurado.");
  const r = await fetch("https://api.mercadopago.com/checkout/preferences", {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json", "x-idempotency-key": `sus-${p.suscripcionId}` },
    body: JSON.stringify({
      items: [{ id: `plan-${p.meses}m`, title: `Membresía EleviaMD ${p.plan} · ${p.meses} meses`, quantity: 1, unit_price: p.total, currency_id: "MXN" }],
      payer: p.correo ? { email: p.correo } : undefined,
      external_reference: `sus:${p.suscripcionId}`,
      back_urls: { success: `${p.origen}/membresia?pago=ok`, pending: `${p.origen}/membresia?pago=pendiente`, failure: `${p.origen}/membresia?pago=fallido` },
      auto_return: "approved",
      notification_url: `${p.origen}/api/mercadopago/webhook`,
      statement_descriptor: "ELEVIAMD",
    }),
  });
  const d = (await r.json()) as { id?: string; init_point?: string; message?: string };
  if (!r.ok || !d.id || !d.init_point) {
    console.error("mercadopago membresía", r.status, d.message);
    throw new ErrorTienda("No se pudo crear el cobro. Intenta de nuevo.");
  }
  return { id: d.id, url: d.init_point };
}

/** Solo en el entorno beta (variable de servidor PAGOS_SIMULADOS=1): los cobros se dan por pagados sin Mercado Pago. */
export const pagosSimulados = () => process.env.PAGOS_SIMULADOS === "1";
export const folioSimulado = () => `SIMULADO-${Date.now()}`;
