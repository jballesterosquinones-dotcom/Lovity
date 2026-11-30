"use client";

import { cliente } from "@/lib/nube";

/** Inventario, compras, membresías y finanzas del sistema de gestión (las reglas de Supabase verifican el rol). */

function datos<T>(r: { data: T | null; error: { message: string } | null }): T {
  if (r.error) throw r.error;
  return r.data as T;
}

// ---------------------------------------------------------------- Inventario

export type ProductoInventario = { id: string; sku: string; nombre: string; categoria: string; stock: number; stock_minimo: number; costo: number; precio: number; activo: boolean };
export type Lote = { id: string; producto_id: string; lote: string; caducidad: string | null; cantidad_inicial: number; cantidad_actual: number; costo_unitario: number; recibido_en: string };
export type Movimiento = { id: number; producto_id: string; lote_id: string | null; tipo: "entrada" | "venta" | "ajuste" | "merma" | "devolucion"; cantidad: number; motivo: string; referencia: string | null; creado: string; productos: { nombre: string } | null };

export async function inventario(): Promise<ProductoInventario[]> {
  const filas = (datos(await cliente().from("productos").select("id, sku, nombre, categoria, stock, stock_minimo, costo, precio, activo").order("nombre")) ?? []) as ProductoInventario[];
  return filas.map((p) => ({ ...p, costo: Number(p.costo), precio: Number(p.precio) }));
}

export async function lotes(): Promise<Lote[]> {
  return ((datos(await cliente().from("lotes").select("*").gt("cantidad_actual", 0).order("caducidad", { ascending: true, nullsFirst: false })) ?? []) as Lote[]).map((l) => ({ ...l, costo_unitario: Number(l.costo_unitario) }));
}

export async function movimientos(limite = 100): Promise<Movimiento[]> {
  return (datos(await cliente().from("movimientos_inventario").select("*, productos(nombre)").order("creado", { ascending: false }).limit(limite)) ?? []) as Movimiento[];
}

export async function ajustar(productoId: string, loteId: string | null, cantidad: number, tipo: "ajuste" | "merma" | "devolucion", motivo: string) {
  datos(await cliente().rpc("ajustar_inventario", { p_producto: productoId, p_lote: loteId, p_cantidad: cantidad, p_tipo: tipo, p_motivo: motivo }));
}

export async function cambiarMinimo(productoId: string, minimo: number) {
  datos(await cliente().from("productos").update({ stock_minimo: minimo }).eq("id", productoId));
}

// ---------------------------------------------------------------- Proveedores y compras

export type Proveedor = { id: string; nombre: string; rfc: string | null; contacto: string | null; telefono: string | null; correo: string | null; dias_credito: number; notas: string; activo: boolean };
export type Orden = {
  id: string;
  folio: number;
  proveedor_id: string;
  estado: "borrador" | "enviada" | "recibida" | "cancelada";
  fecha: string;
  fecha_esperada: string | null;
  recibida_en: string | null;
  subtotal: number;
  iva: number;
  total: number;
  pagada: boolean;
  pagada_en: string | null;
  vence: string | null;
  notas: string;
  proveedores: { nombre: string } | null;
  orden_compra_items: { producto_id: string; cantidad: number; costo_unitario: number; productos: { nombre: string } | null }[];
};

export async function proveedores(): Promise<Proveedor[]> {
  return (datos(await cliente().from("proveedores").select("*").order("nombre")) ?? []) as Proveedor[];
}

export async function guardarProveedor({ id, nombre, rfc, contacto, telefono, correo, dias_credito, notas, activo }: Partial<Proveedor> & { nombre: string }) {
  const fila = { nombre, rfc: rfc || null, contacto: contacto || null, telefono: telefono || null, correo: correo || null, dias_credito: dias_credito ?? 0, notas: notas ?? "", activo: activo ?? true };
  if (id) datos(await cliente().from("proveedores").update(fila).eq("id", id));
  else datos(await cliente().from("proveedores").insert(fila));
}

export async function ordenes(): Promise<Orden[]> {
  return (datos(await cliente().from("ordenes_compra").select("*, proveedores(nombre), orden_compra_items(producto_id, cantidad, costo_unitario, productos(nombre))").order("folio", { ascending: false })) ?? []) as Orden[];
}

/** Crea una orden de compra con sus partidas (IVA 16%). */
export async function crearOrden(proveedorId: string, partidas: { producto_id: string; cantidad: number; costo_unitario: number }[], fechaEsperada: string | null, notas: string) {
  const subtotal = Math.round(partidas.reduce((s, p) => s + p.cantidad * p.costo_unitario, 0) * 100) / 100;
  const iva = Math.round(subtotal * 0.16 * 100) / 100;
  const orden = datos(await cliente().from("ordenes_compra").insert({ proveedor_id: proveedorId, subtotal, iva, total: subtotal + iva, fecha_esperada: fechaEsperada, notas, estado: "enviada" }).select("id").single()) as { id: string };
  datos(await cliente().from("orden_compra_items").insert(partidas.map((p) => ({ ...p, orden_id: orden.id }))));
}

export async function recibirOrden(ordenId: string, partidas: { producto_id: string; lote: string; caducidad: string }[]) {
  datos(await cliente().rpc("recibir_orden", { p_orden: ordenId, p_partidas: partidas }));
}

export async function actualizarOrden(id: string, cambios: Partial<Pick<Orden, "estado" | "pagada" | "pagada_en">>) {
  datos(await cliente().from("ordenes_compra").update(cambios).eq("id", id));
}

// ---------------------------------------------------------------- Membresías

export type SocioFila = { id: string; paciente_id: string; plan: string; meses: number; precio_mensual: number; total: number; inicio: string | null; fin: string | null; estado: string; pagado_en: string | null; creado: string };

export async function suscripciones(): Promise<SocioFila[]> {
  return (datos(await cliente().from("suscripciones").select("*").neq("estado", "cancelada").order("creado", { ascending: false }).limit(1000)) ?? []) as SocioFila[];
}

// ---------------------------------------------------------------- Finanzas

export type Gasto = { id: string; fecha: string; categoria: string; concepto: string; monto: number; proveedor_id: string | null; pagado: boolean; vence: string | null; metodo: string | null; notas: string };
export const CATEGORIAS_GASTO: Record<string, string> = {
  nomina: "Nómina",
  honorarios_medicos: "Honorarios médicos",
  renta: "Renta",
  marketing: "Marketing",
  software: "Software y servicios digitales",
  logistica: "Logística y envíos",
  servicios: "Servicios (luz, internet…)",
  impuestos: "Impuestos",
  comisiones: "Comisiones bancarias",
  otros: "Otros",
};

export async function gastos(): Promise<Gasto[]> {
  return ((datos(await cliente().from("gastos").select("*").order("fecha", { ascending: false }).limit(500)) ?? []) as Gasto[]).map((g) => ({ ...g, monto: Number(g.monto) }));
}

export async function guardarGasto({ id, fecha, categoria, concepto, monto, proveedor_id, pagado, vence, metodo, notas }: Partial<Gasto> & { concepto: string; monto: number; categoria: string }) {
  const fila = { fecha, categoria, concepto, monto, proveedor_id: proveedor_id || null, pagado: pagado ?? true, vence: vence || null, metodo: metodo || null, notas: notas ?? "" };
  if (id) datos(await cliente().from("gastos").update(fila).eq("id", id));
  else datos(await cliente().from("gastos").insert(fila));
}

export async function marcarGastoPagado(id: string) {
  datos(await cliente().from("gastos").update({ pagado: true }).eq("id", id));
}

export type ResumenFinanzas = {
  meses: { mes: string; tienda: number; membresias: number; gastos: number; compras: number }[];
  gastos_categoria: { categoria: string; monto: number }[];
  mrr: number;
  socios: number;
  socios_plan: { plan: string; socios: number; mrr: number }[];
  renovaciones_30: number;
  por_pagar: number;
  por_pagar_vencido: number;
  inventario_costo: number;
  inventario_venta: number;
};

export async function resumenFinanzas(meses = 6): Promise<ResumenFinanzas> {
  return datos(await cliente().rpc("finanzas_resumen", { p_meses: meses })) as ResumenFinanzas;
}
