"use client";

import { useSyncExternalStore } from "react";
import { cliente, tokenDeSesion } from "@/lib/nube";

/** Tienda EleviaMD en el navegador: catálogo, carrito (en este dispositivo), compra y pedidos. */

export type Categoria = "peptido" | "proteina" | "vitamina" | "suplemento" | "crema";
export const CATEGORIAS: { id: Categoria; nombre: string }[] = [
  { id: "peptido", nombre: "Péptidos" },
  { id: "proteina", nombre: "Proteínas" },
  { id: "vitamina", nombre: "Vitaminas" },
  { id: "suplemento", nombre: "Suplementos" },
  { id: "crema", nombre: "Cremas" },
];

export type Producto = {
  id: string;
  sku: string;
  nombre: string;
  categoria: Categoria;
  descripcion: string;
  presentacion: string;
  precio: number;
  imagen_url: string | null;
  requiere_receta: boolean;
  ref: string;
  stock: number;
  peso_kg: number;
  activo: boolean;
};
export type DireccionEnvio = { nombre: string; telefono: string; calle: string; numero: string; colonia: string; ciudad: string; estado: string; cp: string; referencias: string };
export type OpcionEnvio = { carrier: string; service: string; nombre: string; precio: number; estimado: string };
export type EstadoPedido = "pendiente_pago" | "pagado" | "preparando" | "enviado" | "entregado" | "cancelado";
export type Pedido = {
  id: string;
  paciente_id: string;
  estado: EstadoPedido;
  subtotal: number;
  envio: number;
  total: number;
  direccion: DireccionEnvio;
  envio_opcion: OpcionEnvio;
  guia: string | null;
  rastreo_url: string | null;
  creado: string;
  pagado_en: string | null;
  /** Por qué se canceló (por ejemplo, sin piezas o pago recibido después de cancelar, que se reembolsa). */
  motivo_cancelacion: string | null;
  pedido_items: { producto_id: string; nombre: string; precio: number; cantidad: number }[];
};

export const ETIQUETA_PEDIDO: Record<EstadoPedido, string> = {
  pendiente_pago: "Pendiente de pago",
  pagado: "Pagado",
  preparando: "Preparando",
  enviado: "Enviado",
  entregado: "Entregado",
  cancelado: "Cancelado",
};

export const pesos = (n: number) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN" });

function datos<T>(r: { data: T | null; error: { message: string } | null }): T {
  if (r.error) throw r.error;
  return r.data as T;
}

// ---------------------------------------------------------------- Catálogo

export async function catalogo(): Promise<Producto[]> {
  const filas = datos(await cliente().from("productos").select("*").eq("activo", true).order("categoria").order("nombre")) as Producto[];
  return (filas ?? []).map((p) => ({ ...p, precio: Number(p.precio), peso_kg: Number(p.peso_kg) }));
}

/** Refs y nombres de las indicaciones activas del paciente (para saber qué productos con receta puede comprar). */
export async function indicacionesActivas(): Promise<{ ref: string; nombre: string }[]> {
  const { data } = await cliente().auth.getSession();
  const uid = data.session?.user.id;
  if (!uid) return [];
  return (datos(await cliente().from("indicaciones").select("ref, nombre").eq("paciente_id", uid).eq("estado", "activa")) ?? []) as { ref: string; nombre: string }[];
}

export const puedeComprar = (p: Producto, indicadas: { ref: string; nombre: string }[]) =>
  !p.requiere_receta || indicadas.some((i) => (p.ref && i.ref === p.ref) || i.nombre.toLowerCase() === p.nombre.toLowerCase());

// ---------------------------------------------------------------- Membresía y descuento de socio

export type MiPlan = { plan: string; nombre: string; fin: string; descuento_tienda: number; descuento_peptidos: number } | null;

export async function miPlan(): Promise<MiPlan> {
  const filas = datos(await cliente().rpc("mi_plan")) as MiPlan[] | null;
  const p = filas?.[0] ?? null;
  return p ? { ...p, descuento_tienda: Number(p.descuento_tienda), descuento_peptidos: Number(p.descuento_peptidos) } : null;
}

/** Precio con el descuento de socio (el servidor aplica la misma regla al cobrar). */
export const precioSocio = (p: Producto, plan: MiPlan) => {
  const pct = plan ? (p.categoria === "peptido" ? plan.descuento_peptidos : plan.descuento_tienda) : 0;
  return Math.round(p.precio * (1 - pct / 100) * 100) / 100;
};

export type Suscripcion = { id: string; plan: string; meses: number; precio_mensual: number; total: number; inicio: string | null; fin: string | null; estado: "pendiente_pago" | "activa" | "vencida" | "cancelada"; pagado_en: string | null; creado: string };

export async function misSuscripciones(): Promise<Suscripcion[]> {
  return (datos(await cliente().from("suscripciones").select("*").neq("estado", "cancelada").order("creado", { ascending: false })) ?? []) as Suscripcion[];
}

export const contratarMembresia = (plan: string, meses: number) => pedirServidor<{ pago: string }>("/api/membresia", { plan, meses });
/** Solo en el beta (pagos simulados): vuelve a Freemium. */
export async function volverAFreemium() {
  const token = await tokenDeSesion();
  const r = await fetch("/api/membresia", { method: "DELETE", headers: { authorization: `Bearer ${token}` } }).catch(() => null);
  if (!r) throw new Error("Sin conexión. Revisa tu internet e intenta de nuevo.");
  if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { error?: string }).error ?? "No se pudo cambiar el plan.");
}
/** El sitio beta simula los pagos (sin cobro real). */
export const ES_BETA = process.env.NEXT_PUBLIC_ENTORNO === "beta";

// ---------------------------------------------------------------- Carrito (en este dispositivo)

const KEY = "eleviamd:carrito";
export type LineaCarrito = { producto_id: string; cantidad: number };
let cache: LineaCarrito[] | null = null;
const oyentes = new Set<() => void>();
const VACIO: LineaCarrito[] = [];

function leer(): LineaCarrito[] {
  if (cache) return cache;
  try {
    const x: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    cache = Array.isArray(x) ? (x as LineaCarrito[]) : [];
  } catch {
    cache = [];
  }
  return cache!;
}
function escribir(c: LineaCarrito[]) {
  cache = c;
  try {
    localStorage.setItem(KEY, JSON.stringify(c));
  } catch {
    // Sin almacenamiento: el carrito vive en memoria durante la visita.
  }
  oyentes.forEach((o) => o());
}

export function useCarrito(): LineaCarrito[] {
  return useSyncExternalStore(
    (l) => {
      oyentes.add(l);
      return () => oyentes.delete(l);
    },
    leer,
    () => VACIO,
  );
}

export function agregarAlCarrito(productoId: string, cantidad = 1) {
  const c = leer();
  const actual = c.find((l) => l.producto_id === productoId);
  escribir(actual ? c.map((l) => (l.producto_id === productoId ? { ...l, cantidad: Math.min(20, l.cantidad + cantidad) } : l)) : [...c, { producto_id: productoId, cantidad }]);
}

export function cambiarCantidad(productoId: string, cantidad: number) {
  escribir(cantidad <= 0 ? leer().filter((l) => l.producto_id !== productoId) : leer().map((l) => (l.producto_id === productoId ? { ...l, cantidad: Math.min(20, cantidad) } : l)));
}

export const vaciarCarrito = () => escribir([]);

// ---------------------------------------------------------------- Compra

async function pedirServidor<T>(ruta: string, cuerpo: object): Promise<T> {
  const token = await tokenDeSesion();
  const r = await fetch(ruta, { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify(cuerpo) }).catch(() => null);
  if (!r) throw new Error("Sin conexión. Revisa tu internet e intenta de nuevo.");
  // Si el servidor se corta por tiempo responde HTML, no JSON.
  const d = (await r.json().catch(() => ({}))) as T & { error?: string };
  if (!r.ok) throw new Error(d.error ?? "No pudimos completar la operación. Intenta de nuevo en un momento.");
  return d;
}

export const cotizar = (items: LineaCarrito[], direccion: DireccionEnvio) => pedirServidor<{ opciones: OpcionEnvio[] }>("/api/tienda/cotizar", { items, direccion });
export const crearPedido = (items: LineaCarrito[], direccion: DireccionEnvio, envio: Pick<OpcionEnvio, "carrier" | "service">) =>
  pedirServidor<{ pedido: string; pago: string }>("/api/tienda/pedido", { items, direccion, envio });

export async function misPedidos(): Promise<Pedido[]> {
  return (datos(await cliente().from("pedidos").select("*, pedido_items(producto_id, nombre, precio, cantidad)").order("creado", { ascending: false })) ?? []) as Pedido[];
}

const KEY_DIRECCION = "eleviamd:direccion";
export function direccionGuardada(): DireccionEnvio | null {
  try {
    return JSON.parse(localStorage.getItem(KEY_DIRECCION) ?? "null");
  } catch {
    return null;
  }
}
export function guardarDireccion(d: DireccionEnvio) {
  try {
    localStorage.setItem(KEY_DIRECCION, JSON.stringify(d));
  } catch {
    // Opcional: solo evita volver a escribirla.
  }
}

// ---------------------------------------------------------------- Administración

export async function todosLosProductos(): Promise<Producto[]> {
  const filas = datos(await cliente().from("productos").select("*").order("categoria").order("nombre")) as Producto[];
  return (filas ?? []).map((p) => ({ ...p, precio: Number(p.precio), peso_kg: Number(p.peso_kg) }));
}

export type ProductoEditable = Omit<Producto, "id"> & { id?: string };

export async function guardarProducto(p: ProductoEditable) {
  const fila = { ...p, actualizado: new Date().toISOString() };
  if (p.id) datos(await cliente().from("productos").update(fila).eq("id", p.id));
  else datos(await cliente().from("productos").insert(fila));
}

/** Sube la foto del producto y devuelve su dirección pública. */
export async function subirImagen(archivo: File): Promise<string> {
  const extension = archivo.name.split(".").pop()?.toLowerCase() || "jpg";
  const ruta = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`;
  datos(await cliente().storage.from("productos").upload(ruta, archivo, { contentType: archivo.type, upsert: false }));
  return cliente().storage.from("productos").getPublicUrl(ruta).data.publicUrl;
}

export async function pedidosAdmin(): Promise<(Pedido & { correo?: string })[]> {
  return (datos(await cliente().from("pedidos").select("*, pedido_items(producto_id, nombre, precio, cantidad)").order("creado", { ascending: false }).limit(200)) ?? []) as Pedido[];
}

/** Cancela por el servidor: así también se cierra la liga de pago de Mercado Pago. */
export async function cancelarPedido(id: string) {
  const token = await tokenDeSesion();
  const r = await fetch("/api/tienda/pedido/cancelar", { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify({ pedido: id }) }).catch(() => null);
  if (!r) throw new Error("Sin conexión. Revisa tu internet e intenta de nuevo.");
  if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { error?: string }).error ?? "No se pudo cancelar el pedido.");
}

export async function actualizarPedido(id: string, cambios: Partial<Pick<Pedido, "estado" | "guia" | "rastreo_url">>) {
  datos(await cliente().from("pedidos").update(cambios).eq("id", id));
}

export type ConfigTienda = { origen: Record<string, string>; empaque: { length: number; width: number; height: number }; paqueterias: string[] };

export async function configTienda(): Promise<ConfigTienda> {
  return datos(await cliente().from("tienda_config").select("origen, empaque, paqueterias").eq("id", 1).single()) as ConfigTienda;
}

export async function guardarConfigTienda(c: ConfigTienda) {
  datos(await cliente().from("tienda_config").update({ ...c, actualizado: new Date().toISOString() }).eq("id", 1));
}
