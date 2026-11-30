import pg from "pg";
if (!process.env.BETA_SUPABASE_URL?.includes("moxbizadarwwoovzytze")) throw new Error("Solo beta");
const c = new pg.Client({ connectionString: `postgresql://postgres.moxbizadarwwoovzytze:${process.env.BETA_DB_PASSWORD}@aws-0-us-east-1.pooler.supabase.com:5432/postgres`, ssl: { rejectUnauthorized: false } });
await c.connect();
await c.query(`truncate eventos_uso, crm_actividades, crm_contactos, gastos, movimientos_inventario, lotes, orden_compra_items, ordenes_compra, proveedores, pedido_items, pedidos, suscripciones, mensajes, notas_clinicas, citas, indicaciones, asignaciones, disponibilidad, medicos, equipo, administradores, expedientes, leads, productos cascade`);
await c.query(`delete from auth.users`);
console.log("beta vacía");
await c.end();
