"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Check, Copy, FileUp, Home, MapPin, MessageCircle, Receipt, ShoppingBag, TestTubes } from "lucide-react";
import { Badge, Card, Cargando, PageHeader, SeccionTitulo, SinPerfil } from "@/components/kit";
import { BotonCarrito, MOTIVO_MEDICO, ProductoCard } from "@/components/tienda";
import { BUSCAR_CERCA, BUSCAR_DOMICILIO, estudiosParaTi, LABORATORIOS, textoParaLaboratorio, type EstadoEstudio } from "@/lib/estudios";
import { crearContexto, recomendacionesSuplementos } from "@/lib/motor";
import { useDatos } from "@/lib/store";
import { catalogo, CATEGORIAS, indicacionesActivas, miPlan, type Categoria, type MiPlan, type Producto } from "@/lib/tienda";
import { cn } from "@/lib/utils";

const ESTADO: Record<EstadoEstudio, { texto: string; tono: "risk" | "warn" | "primary" | "neutral" }> = {
  falta: { texto: "Te falta", tono: "primary" },
  fuera: { texto: "Fuera de rango", tono: "warn" },
  meta: { texto: "Por tus metas", tono: "primary" },
  actualizar: { texto: "Para actualizar", tono: "neutral" },
};

const BOTON = "inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold";
const PRIMARIO = `${BOTON} bg-primary text-primary-foreground hover:bg-primary/90`;
const SECUNDARIO = `${BOTON} border bg-card hover:bg-muted`;

/** Tienda EleviaMD (productos propios, recomendados según el plan) y guía de estudios de laboratorio. */
export default function MarketplacePage() {
  const datos = useDatos();
  const [copiado, setCopiado] = useState(false);
  const [productos, setProductos] = useState<Producto[] | null>(null);
  const [indicadas, setIndicadas] = useState<{ ref: string; nombre: string }[]>([]);
  const [categoria, setCategoria] = useState<Categoria | "todas">("todas");
  const [socio, setSocio] = useState<MiPlan>(null);

  useEffect(() => {
    let vigente = true;
    void Promise.all([catalogo(), indicacionesActivas(), miPlan()]).then(([p, i, m]) => {
      if (!vigente) return;
      setProductos(p);
      setIndicadas(i);
      setSocio(m);
    });
    return () => {
      vigente = false;
    };
  }, []);

  const ctx = useMemo(() => (datos ? crearContexto(datos) : null), [datos]);
  // Recomendados: lo que tu médico te indicó y los suplementos que tu plan dice que te pueden ayudar.
  const recomendados = useMemo(() => {
    if (!productos) return [];
    const motivos = new Map<string, string>();
    for (const i of indicadas) {
      const p = productos.find((x) => (x.ref && x.ref === i.ref) || x.nombre.toLowerCase() === i.nombre.toLowerCase());
      if (p) motivos.set(p.id, MOTIVO_MEDICO);
    }
    if (ctx)
      for (const r of recomendacionesSuplementos(ctx).filter((r) => r.veredicto === "recomendado" || r.veredicto === "precaucion")) {
        const p = productos.find((x) => x.ref === r.id);
        if (p && !motivos.has(p.id)) motivos.set(p.id, r.veredicto === "precaucion" ? "Te puede ayudar · platícalo antes con tu médico" : "Tu plan dice que te puede ayudar");
      }
    return [...motivos].map(([id, motivo]) => ({ producto: productos.find((p) => p.id === id)!, motivo }));
  }, [productos, indicadas, ctx]);

  if (!datos || !productos) return <Cargando />;
  const header = (
    <PageHeader eyebrow="Tienda EleviaMD" title="Marketplace" description="Péptidos, proteínas, vitaminas, suplementos y cremas EleviaMD, con envío a todo México. Los productos con receta se habilitan cuando tu médico te los indica.">
      <div className="flex gap-2">
        <Link href="/marketplace/pedidos" className="inline-flex h-10 items-center gap-2 rounded-xl border bg-card px-4 text-sm font-semibold hover:bg-muted">
          <Receipt className="size-4" aria-hidden /> Mis pedidos
        </Link>
        <BotonCarrito />
      </div>
    </PageHeader>
  );
  const visibles = categoria === "todas" ? productos : productos.filter((p) => p.categoria === categoria);
  const tienda = (
    <div className="space-y-12">
      {recomendados.length > 0 && (
        <section aria-labelledby="para-ti">
          <SeccionTitulo id="para-ti" cuenta={recomendados.length}>
            Recomendados para ti
          </SeccionTitulo>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {recomendados.map(({ producto, motivo }) => (
              <ProductoCard key={producto.id} producto={producto} indicadas={indicadas} motivo={motivo} socio={socio} />
            ))}
          </div>
        </section>
      )}
      <section id="tienda" aria-labelledby="catalogo" className="scroll-mt-24">
        <SeccionTitulo id="catalogo" cuenta={visibles.length}>
          Catálogo
        </SeccionTitulo>
        <div className="mb-5 flex flex-wrap gap-1 rounded-xl bg-muted p-1 text-sm">
          {[{ id: "todas" as const, nombre: "Todo" }, ...CATEGORIAS].map((c) => (
            <button key={c.id} type="button" onClick={() => setCategoria(c.id)} className={cn("rounded-lg px-3 py-1.5 font-medium", categoria === c.id ? "bg-card shadow-card" : "text-muted-foreground")}>
              {c.nombre}
            </button>
          ))}
        </div>
        {visibles.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visibles.map((p) => (
              <ProductoCard key={p.id} producto={p} indicadas={indicadas} socio={socio} />
            ))}
          </div>
        ) : (
          <Card className="text-sm text-muted-foreground">Muy pronto tendremos productos en esta categoría.</Card>
        )}
      </section>
    </div>
  );
  if (!ctx)
    return (
      <>
        {header}
        {tienda}
        <div className="mt-12">
          <SinPerfil mensaje="Completa tu perfil para saber qué estudios de laboratorio te convienen." />
        </div>
      </>
    );

  const lista = estudiosParaTi(datos, ctx);
  const texto = textoParaLaboratorio(lista);
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      // Sin permiso para el portapapeles: queda el botón de WhatsApp.
    }
  };

  const accesos = [
    { href: "#tienda", icon: ShoppingBag, titulo: "Tienda EleviaMD", detalle: `${productos.length} productos · envío a todo México` },
    { href: "#estudios", icon: TestTubes, titulo: "Estudios de laboratorio", detalle: `${lista.length} para pedir · Salud Digna, Chopo y más` },
  ];

  return (
    <>
      {header}
      <nav aria-label="Secciones del Marketplace" className="-mt-2 mb-10 grid gap-3 sm:grid-cols-2">
        {accesos.map(({ href, icon: Icon, titulo, detalle }) => (
          <a
            key={href}
            href={href}
            className="group flex items-center gap-4 rounded-2xl border bg-card px-5 py-4 shadow-card transition-colors hover:bg-muted/50"
          >
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
              <Icon className="size-5" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{titulo}</span>
              <span className="block text-sm text-muted-foreground">{detalle}</span>
            </span>
            <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
          </a>
        ))}
      </nav>

      {tienda}

      <div className="mt-12 space-y-12">
        <section id="estudios" aria-labelledby="que-pedir" className="scroll-mt-24">
          <SeccionTitulo id="que-pedir" cuenta={lista.length}>
            Qué pedir en el laboratorio
          </SeccionTitulo>
          <Card className="p-0">
            <ul className="divide-y">
              {lista.map((e) => (
                <li key={e.paquete.id} className="flex gap-4 px-5 py-4 sm:px-6">
                  <TestTubes className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold">{e.paquete.nombre}</p>
                      <Badge tone={ESTADO[e.estado].tono}>{ESTADO[e.estado].texto}</Badge>
                    </div>
                    <p className="mt-0.5 text-sm text-muted-foreground">{e.motivo}</p>
                    {e.paquete.nota && <p className="mt-1 text-xs text-muted-foreground">{e.paquete.nota}</p>}
                  </div>
                </li>
              ))}
            </ul>
            <div className="flex flex-col gap-3 border-t px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <p className="text-sm text-muted-foreground">Ve en ayunas de 8 a 12 horas: la glucosa, la insulina y los lípidos lo necesitan.</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={copiar} className={SECUNDARIO}>
                  {copiado ? <Check className="size-4 text-ok" aria-hidden /> : <Copy className="size-4" aria-hidden />}
                  {copiado ? "Lista copiada" : "Copiar la lista"}
                </button>
                <a href={`https://wa.me/?text=${encodeURIComponent(texto)}`} target="_blank" rel="noopener noreferrer" className={PRIMARIO}>
                  <MessageCircle className="size-4" aria-hidden /> Enviar por WhatsApp
                </a>
              </div>
            </div>
          </Card>
          <p className="mt-2 text-xs text-muted-foreground">
            El mensaje de WhatsApp ya lleva la lista para pedir tu cotización: solo elige a qué laboratorio mandarlo.
          </p>
        </section>

        <section aria-labelledby="donde">
          <SeccionTitulo id="donde">Dónde hacértelos en Guadalajara</SeccionTitulo>
          <div className="grid gap-3 md:grid-cols-2">
            {LABORATORIOS.map((l) => (
              <Card key={l.id} className="flex flex-col">
                <h3 className="font-semibold">{l.nombre}</h3>
                <p className="mt-1 flex-1 text-sm text-muted-foreground">{l.descripcion}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <a href={l.maps} target="_blank" rel="noopener noreferrer" className={PRIMARIO}>
                    <MapPin className="size-4" aria-hidden /> Sucursales en Maps
                  </a>
                  <a href={l.sitio} target="_blank" rel="noopener noreferrer" className={SECUNDARIO}>
                    Sitio oficial <ArrowUpRight className="size-4" aria-hidden />
                  </a>
                </div>
              </Card>
            ))}
            <Card className="flex flex-col">
              <h3 className="font-semibold">Otros laboratorios</h3>
              <p className="mt-1 flex-1 text-sm text-muted-foreground">
                Encuentra los que te quedan más cerca o los que van a tu casa, con horarios y opiniones.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <a href={BUSCAR_CERCA} target="_blank" rel="noopener noreferrer" className={SECUNDARIO}>
                  <MapPin className="size-4" aria-hidden /> Cerca de ti
                </a>
                <a href={BUSCAR_DOMICILIO} target="_blank" rel="noopener noreferrer" className={SECUNDARIO}>
                  <Home className="size-4" aria-hidden /> A domicilio
                </a>
              </div>
            </Card>
            <Card className="flex flex-col">
              <h3 className="font-semibold">¿Ya tienes tus resultados?</h3>
              <p className="mt-1 flex-1 text-sm text-muted-foreground">
                Sube el PDF que te mande el laboratorio: leemos los valores por ti y tu plan se actualiza solo.
              </p>
              <div className="mt-4">
                <Link href="/resultados/capturar" className={SECUNDARIO}>
                  <FileUp className="size-4" aria-hidden /> Subir mis resultados
                </Link>
              </div>
            </Card>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            EleviaMD no tiene convenio con estos laboratorios ni gana comisión: compara precios y elige el que te convenga.
          </p>
        </section>

      </div>
    </>
  );
}
