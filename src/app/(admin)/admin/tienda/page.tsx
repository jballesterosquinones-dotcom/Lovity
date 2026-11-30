"use client";

import { useEffect, useState } from "react";
import { Boton, Card, Cargando, PageHeader, SeccionTitulo } from "@/components/kit";
import { configTienda, guardarConfigTienda, type ConfigTienda } from "@/lib/tienda";

const CAMPO = "mt-1 h-10 w-full rounded-xl border border-input bg-card px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";
const PAQUETERIAS = [
  { id: "fedex", nombre: "FedEx" },
  { id: "dhl", nombre: "DHL" },
  { id: "estafeta", nombre: "Estafeta" },
  { id: "paquetexpress", nombre: "Paquetexpress" },
  { id: "redpack", nombre: "Redpack" },
];
const CAMPOS_ORIGEN: [string, string][] = [
  ["company", "Empresa"],
  ["name", "Responsable"],
  ["phone", "Teléfono (10 dígitos)"],
  ["email", "Correo"],
  ["street", "Calle"],
  ["number", "Número"],
  ["district", "Colonia"],
  ["city", "Ciudad"],
  ["state", "Estado (clave, p. ej. JA)"],
  ["postalCode", "Código postal"],
];

/** Dirección de la bodega, tamaño de la caja y paqueterías con las que se cotiza el envío (envia.com). */
export default function ConfigTiendaPage() {
  const [c, setC] = useState<ConfigTienda | null>(null);
  const [estado, setEstado] = useState<{ ok: boolean; texto: string } | null>(null);

  useEffect(() => {
    let vigente = true;
    void configTienda().then((x) => vigente && setC(x));
    return () => {
      vigente = false;
    };
  }, []);

  if (!c) return <Cargando />;

  return (
    <>
      <PageHeader eyebrow="Tienda" title="Envíos" description="Desde aquí salen tus pedidos. Con estos datos se cotiza cada envío en tiempo real con envia.com." />
      <form
        className="space-y-8"
        onSubmit={async (e) => {
          e.preventDefault();
          setEstado(null);
          try {
            await guardarConfigTienda(c);
            setEstado({ ok: true, texto: "Configuración guardada." });
          } catch {
            setEstado({ ok: false, texto: "No se pudo guardar." });
          }
        }}
      >
        <section>
          <SeccionTitulo>Bodega de origen</SeccionTitulo>
          <Card className="grid gap-3 sm:grid-cols-2">
            {CAMPOS_ORIGEN.map(([k, etiqueta]) => (
              <label key={k} className="text-sm">
                {etiqueta}
                <input required className={CAMPO} value={c.origen[k] ?? ""} onChange={(e) => setC({ ...c, origen: { ...c.origen, [k]: k === "state" ? e.target.value.toUpperCase().slice(0, 2) : e.target.value } })} />
              </label>
            ))}
          </Card>
        </section>
        <section>
          <SeccionTitulo>Caja estándar (cm)</SeccionTitulo>
          <Card className="grid gap-3 sm:grid-cols-3">
            {(["length", "width", "height"] as const).map((k, i) => (
              <label key={k} className="text-sm">
                {["Largo", "Ancho", "Alto"][i]}
                <input required type="number" min={1} className={CAMPO} value={c.empaque[k]} onChange={(e) => setC({ ...c, empaque: { ...c.empaque, [k]: Number(e.target.value) } })} />
              </label>
            ))}
          </Card>
        </section>
        <section>
          <SeccionTitulo>Paqueterías que se cotizan</SeccionTitulo>
          <Card className="flex flex-wrap gap-4">
            {PAQUETERIAS.map((p) => (
              <label key={p.id} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="size-4 accent-[var(--primary)]"
                  checked={c.paqueterias.includes(p.id)}
                  onChange={(e) => setC({ ...c, paqueterias: e.target.checked ? [...c.paqueterias, p.id] : c.paqueterias.filter((x) => x !== p.id) })}
                />
                {p.nombre}
              </label>
            ))}
          </Card>
        </section>
        <div className="flex items-center gap-4">
          <Boton type="submit">Guardar configuración</Boton>
          {estado && <p className={estado.ok ? "text-sm text-ok" : "text-sm text-risk"}>{estado.texto}</p>}
        </div>
      </form>
    </>
  );
}
