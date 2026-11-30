"use client";

import { useCallback, useEffect, useState } from "react";
import { ImagePlus, Package, Plus } from "lucide-react";
import { Badge, Boton, Card, Cargando, PageHeader, SeccionTitulo } from "@/components/kit";
import { PEPTIDOS } from "@/data/peptidos";
import { SUPLEMENTOS } from "@/lib/motor";
import { CATEGORIAS, guardarProducto, pesos, subirImagen, todosLosProductos, type Categoria, type Producto, type ProductoEditable } from "@/lib/tienda";

const CAMPO = "mt-1 h-10 w-full rounded-xl border border-input bg-card px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";
const NUEVO: ProductoEditable = { sku: "", nombre: "", categoria: "suplemento", descripcion: "", presentacion: "", precio: 0, imagen_url: null, requiere_receta: false, ref: "", stock: 0, peso_kg: 0.3, activo: true };
// Ligas con el catálogo de la app: así un producto aparece como recomendado o indicado por el médico.
const REFERENCIAS = [
  ...PEPTIDOS.filter((p) => !p.noEsPeptido).map((p) => ({ id: p.id, nombre: `Péptido · ${p.nombre}`, receta: p.tipo === "Medicamento aprobado" })),
  ...SUPLEMENTOS.map((s) => ({ id: s.id, nombre: `Suplemento · ${s.nombre}`, receta: false })),
];

/** Catálogo e inventario de la tienda EleviaMD. */
export default function ProductosAdminPage() {
  const [lista, setLista] = useState<Producto[] | null>(null);
  const [editando, setEditando] = useState<ProductoEditable | null>(null);
  const cargar = useCallback(() => void todosLosProductos().then(setLista), []);

  useEffect(() => {
    let vigente = true;
    void todosLosProductos().then((l) => vigente && setLista(l));
    return () => {
      vigente = false;
    };
  }, []);

  if (!lista) return <Cargando />;

  return (
    <>
      <PageHeader eyebrow="Tienda" title="Productos e inventario" description="Lo que ven los pacientes en el Marketplace. Liga cada producto con el catálogo de la app para que aparezca como recomendado o indicado por su médico.">
        <Boton onClick={() => setEditando({ ...NUEVO })}>
          <Plus className="size-4" aria-hidden /> Nuevo producto
        </Boton>
      </PageHeader>

      {editando && (
        <Card className="mb-8">
          <Editor
            inicial={editando}
            alGuardar={() => {
              setEditando(null);
              cargar();
            }}
            alCancelar={() => setEditando(null)}
          />
        </Card>
      )}

      <SeccionTitulo cuenta={lista.length}>Catálogo</SeccionTitulo>
      {lista.length === 0 ? (
        <Card className="text-sm text-muted-foreground">Aún no hay productos. Agrega el primero con “Nuevo producto”.</Card>
      ) : (
        <Card className="divide-y p-0">
          {lista.map((p) => (
            <div key={p.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
              <div className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-muted">
                {p.imagen_url ? (
                  // eslint-disable-next-line @next/next/no-img-element -- foto del almacenamiento de Supabase
                  <img src={p.imagen_url} alt="" className="size-full object-cover" />
                ) : (
                  <Package className="size-6 text-muted-foreground" aria-hidden />
                )}
              </div>
              <div className="min-w-48 flex-1">
                <p className="font-semibold">{p.nombre}</p>
                <p className="text-sm text-muted-foreground">
                  {p.sku} · {CATEGORIAS.find((c) => c.id === p.categoria)?.nombre} · {p.presentacion}
                </p>
              </div>
              <p className="w-24 text-sm font-semibold tabular-nums">{pesos(p.precio)}</p>
              <p className="w-24 text-sm">
                <span className="block text-xs text-muted-foreground">Inventario</span>
                <span className={p.stock <= 5 ? "font-semibold text-warn" : undefined}>{p.stock} pzas</span>
              </p>
              <div className="flex w-40 flex-wrap gap-1">
                {p.requiere_receta && <Badge tone="warn">Receta</Badge>}
                <Badge tone={p.activo ? "ok" : "neutral"}>{p.activo ? "Visible" : "Oculto"}</Badge>
              </div>
              <Boton variant="secondary" onClick={() => setEditando(p)}>
                Editar
              </Boton>
            </div>
          ))}
        </Card>
      )}
    </>
  );
}

function Editor({ inicial, alGuardar, alCancelar }: { inicial: ProductoEditable; alGuardar: () => void; alCancelar: () => void }) {
  const [p, setP] = useState<ProductoEditable>(inicial);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [subiendo, setSubiendo] = useState(false);
  const set = <K extends keyof ProductoEditable>(k: K, v: ProductoEditable[K]) => setP({ ...p, [k]: v });

  return (
    <form
      className="grid gap-4 md:grid-cols-[12rem_1fr]"
      onSubmit={async (e) => {
        e.preventDefault();
        setError(null);
        if (!(p.precio > 0)) return setError("El precio debe ser mayor a cero.");
        setGuardando(true);
        try {
          await guardarProducto({ ...p, sku: p.sku.trim().toUpperCase(), nombre: p.nombre.trim() });
          alGuardar();
        } catch (err) {
          const m = err instanceof Error ? err.message : String((err as { message?: string })?.message ?? "");
          setError(m.includes("duplicate") ? "Ya existe un producto con ese SKU." : "No se pudo guardar el producto.");
        } finally {
          setGuardando(false);
        }
      }}
    >
      <div>
        <label className="grid aspect-square cursor-pointer place-items-center overflow-hidden rounded-2xl border-2 border-dashed bg-muted text-center text-sm text-muted-foreground hover:border-primary/40">
          {p.imagen_url ? (
            // eslint-disable-next-line @next/next/no-img-element -- vista previa de la foto subida
            <img src={p.imagen_url} alt="Foto del producto" className="size-full object-cover" />
          ) : (
            <span className="flex flex-col items-center gap-2 px-4">
              <ImagePlus className="size-6" aria-hidden />
              {subiendo ? "Subiendo…" : "Subir foto"}
            </span>
          )}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={async (e) => {
              const archivo = e.target.files?.[0];
              if (!archivo) return;
              if (archivo.size > 5_000_000) return setError("La foto debe pesar menos de 5 MB.");
              setSubiendo(true);
              try {
                set("imagen_url", await subirImagen(archivo));
              } catch {
                setError("No se pudo subir la foto.");
              } finally {
                setSubiendo(false);
              }
            }}
          />
        </label>
        {p.imagen_url && (
          <button type="button" className="mt-2 text-xs text-muted-foreground hover:text-risk" onClick={() => set("imagen_url", null)}>
            Quitar foto
          </button>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm">
          Nombre
          <input required minLength={2} maxLength={120} className={CAMPO} value={p.nombre} onChange={(e) => set("nombre", e.target.value)} />
        </label>
        <label className="text-sm">
          SKU
          <input required minLength={2} maxLength={40} className={`${CAMPO} uppercase`} value={p.sku} onChange={(e) => set("sku", e.target.value)} />
        </label>
        <label className="text-sm">
          Categoría
          <select className={CAMPO} value={p.categoria} onChange={(e) => set("categoria", e.target.value as Categoria)}>
            {CATEGORIAS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          Presentación
          <input maxLength={120} placeholder="p. ej. 60 cápsulas · 1 kg · 5 mL" className={CAMPO} value={p.presentacion} onChange={(e) => set("presentacion", e.target.value)} />
        </label>
        <label className="text-sm">
          Precio (MXN, IVA incluido)
          <input required type="number" min={1} step="0.01" className={CAMPO} value={p.precio || ""} onChange={(e) => set("precio", Number(e.target.value))} />
        </label>
        <label className="text-sm">
          Inventario (piezas)
          <input required type="number" min={0} step={1} className={CAMPO} value={p.stock} onChange={(e) => set("stock", Math.max(0, Math.round(Number(e.target.value))))} />
        </label>
        <label className="text-sm">
          Peso con empaque (kg)
          <input required type="number" min={0.01} step="0.01" className={CAMPO} value={p.peso_kg} onChange={(e) => set("peso_kg", Number(e.target.value))} />
        </label>
        <label className="text-sm">
          Liga con el catálogo de la app
          <select
            className={CAMPO}
            value={p.ref}
            onChange={(e) => {
              const r = REFERENCIAS.find((x) => x.id === e.target.value);
              setP({ ...p, ref: e.target.value, requiere_receta: r ? r.receta || p.requiere_receta : p.requiere_receta });
            }}
          >
            <option value="">Sin liga</option>
            {REFERENCIAS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.nombre}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm sm:col-span-2">
          Descripción
          <textarea rows={3} maxLength={2000} className={`${CAMPO} h-auto py-2`} value={p.descripcion} onChange={(e) => set("descripcion", e.target.value)} />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={p.requiere_receta} onChange={(e) => set("requiere_receta", e.target.checked)} className="size-4 accent-[var(--primary)]" />
          Requiere receta (solo se vende con indicación del médico)
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={p.activo} onChange={(e) => set("activo", e.target.checked)} className="size-4 accent-[var(--primary)]" />
          Visible en la tienda
        </label>
        {error && <p className="text-sm text-risk sm:col-span-2">{error}</p>}
        <div className="flex gap-3 sm:col-span-2">
          <Boton type="submit" disabled={guardando || subiendo}>
            {guardando ? "Guardando…" : "Guardar producto"}
          </Boton>
          <Boton variant="ghost" onClick={alCancelar}>
            Cancelar
          </Boton>
        </div>
      </div>
    </form>
  );
}
