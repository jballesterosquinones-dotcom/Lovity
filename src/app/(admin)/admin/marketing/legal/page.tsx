"use client";

import { useEffect, useState } from "react";
import { Check, ShieldCheck } from "lucide-react";
import { Badge, Boton, Card, Cargando, PageHeader, SeccionTitulo } from "@/components/kit";
import { datosLegales, guardarDatosLegales, pieLegal, type DatosLegales } from "@/lib/marketing";
import { cn } from "@/lib/utils";

const CAMPO = "mt-1 h-10 w-full rounded-xl border border-input bg-card px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";
type Editable = Omit<DatosLegales, "actualizado">;
const CAMPOS: { id: keyof Editable; etiqueta: string; ayuda?: string; max: number; largo?: boolean; ancho?: boolean }[] = [
  { id: "razon_social", etiqueta: "Razón social del establecimiento", max: 200, ancho: true },
  { id: "medico_responsable", etiqueta: "Médico responsable sanitario", ayuda: "Nombre completo como aparece en su título.", max: 120 },
  { id: "cedula", etiqueta: "Cédula profesional", max: 20 },
  { id: "institucion", etiqueta: "Institución que expidió el título", ayuda: "Obligatoria en la publicidad de profesionales de la salud (RLGSMP art. 19).", max: 200, ancho: true },
  { id: "permiso_publicidad", etiqueta: "Número de permiso de publicidad COFEPRIS", ayuda: "Para anunciar los servicios del establecimiento (RLGSMP art. 79).", max: 60 },
  { id: "aviso_publicidad", etiqueta: "Número de aviso de publicidad", ayuda: "Para anuncios de médicos en lo individual (arts. 86 y 87).", max: 60 },
  { id: "leyenda", etiqueta: "Leyenda obligatoria", max: 300, largo: true, ancho: true },
  { id: "condiciones_suscripcion", etiqueta: "Condiciones de la suscripción", ayuda: "Se muestran siempre que un anuncio mencione un precio (PROFECO, art. 76 Bis).", max: 600, largo: true, ancho: true },
];

// Reglas que revisará el verificador de cada anuncio (fase 2). Deben validarse con un abogado sanitario.
const REGLAS = [
  { tipo: "Nunca", tono: "risk" as const, items: ["Nombres de medicamentos de receta (semaglutida, tirzepatida, GLP-1, Ozempic, Wegovy, Mounjaro…)", "Nombres de péptidos (BPC-157, TB-500, GHK-Cu…)", "«Cura», «garantizado», «sin esfuerzo», «baja X kg en Y días»", "Hablarle a la persona de su condición: «¿Tienes diabetes?», «tu sobrepeso»", "Fotos de antes y después, básculas, cintas métricas, jeringas o plumas", "Cuerpos, pacientes o resultados generados con IA", "«Aprobado por COFEPRIS» como argumento de venta", "Sorteos o regalos ligados a un tratamiento"] },
  { tipo: "Siempre", tono: "ok" as const, items: ["Médico responsable con cédula e institución", "Número de permiso o aviso de COFEPRIS", "Leyenda «Tratamiento sujeto a valoración médica»", "Condiciones de la suscripción cuando hay precio", "Público de 18 años o más"] },
  { tipo: "Con cuidado", tono: "warn" as const, items: ["«Consulta médica en línea»", "«Programa de control de peso supervisado por médicos»", "«Acompañamiento para personas que viven con diabetes tipo 2»", "Fotografías reales de médicos y pacientes, con consentimiento firmado"] },
];

/** Datos legales que acompañan a cada anuncio y reglas de contenido (Marketing y Dirección). */
export default function LegalPage() {
  const [datos, setDatos] = useState<DatosLegales | null>(null);
  const [form, setForm] = useState<Editable | null>(null);
  const [estado, setEstado] = useState<"listo" | "guardando" | "guardado" | string>("listo");

  useEffect(() => {
    let vigente = true;
    void datosLegales().then((d) => {
      if (!vigente || !d) return;
      setDatos(d);
      setForm(Object.fromEntries(CAMPOS.map((c) => [c.id, d[c.id]])) as Editable);
    });
    return () => {
      vigente = false;
    };
  }, []);

  if (!datos || !form) return <Cargando />;
  const faltan = (["medico_responsable", "cedula", "institucion", "permiso_publicidad"] as const).filter((k) => !form[k].trim());

  const guardar = async () => {
    setEstado("guardando");
    try {
      await guardarDatosLegales(Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v.trim()])) as Editable);
      setEstado("guardado");
    } catch (e) {
      setEstado(e instanceof Error ? e.message : "No se pudieron guardar los datos legales.");
    }
  };

  return (
    <>
      <PageHeader eyebrow="Marketing" title="Datos legales" description="Lo que la ley pide en cada anuncio. Se captura una vez y el sistema lo agrega solo a todas las piezas." />

      <Card className="mb-8">
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <ShieldCheck className="size-5 text-primary" aria-hidden />
          <p className="font-semibold">Responsable sanitario y permisos</p>
          {faltan.length ? <Badge tone="warn">Faltan {faltan.length} datos</Badge> : <Badge tone="ok">Completo</Badge>}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {CAMPOS.map((c) => (
            <label key={c.id} className={cn("text-sm font-medium", c.ancho && "sm:col-span-2")}>
              {c.etiqueta}
              {c.largo ? (
                <textarea className={cn(CAMPO, "h-20 py-2")} maxLength={c.max} value={form[c.id]} onChange={(e) => (setForm({ ...form, [c.id]: e.target.value }), setEstado("listo"))} />
              ) : (
                <input className={CAMPO} maxLength={c.max} value={form[c.id]} onChange={(e) => (setForm({ ...form, [c.id]: e.target.value }), setEstado("listo"))} />
              )}
              {c.ayuda && <span className="mt-1 block text-xs font-normal text-muted-foreground">{c.ayuda}</span>}
            </label>
          ))}
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Boton onClick={() => void guardar()} disabled={estado === "guardando"}>
            {estado === "guardando" ? "Guardando…" : "Guardar"}
          </Boton>
          {estado === "guardado" && (
            <span className="flex items-center gap-1.5 text-sm text-ok">
              <Check className="size-4" aria-hidden /> Guardado
            </span>
          )}
          {!["listo", "guardando", "guardado"].includes(estado) && <span className="text-sm text-risk">{estado}</span>}
        </div>
      </Card>

      <SeccionTitulo>Pie legal de cada anuncio</SeccionTitulo>
      <Card className="mb-8">
        <p className="text-sm leading-relaxed">{pieLegal({ ...datos, ...form }) || "Captura los datos de arriba para ver el pie legal."}</p>
        <p className="mt-3 text-xs text-muted-foreground">Cuando el anuncio muestre un precio, se agrega: {form.condiciones_suscripcion}</p>
      </Card>

      <SeccionTitulo>Reglas de contenido</SeccionTitulo>
      <p className="mb-4 max-w-3xl text-sm text-muted-foreground">El verificador de anuncios las aplicará antes de publicar cualquier pieza. Vienen de la Ley General de Salud, su reglamento de publicidad y las políticas de Meta, Google y TikTok; deben validarse con el abogado sanitario.</p>
      <div className="grid gap-4 lg:grid-cols-3">
        {REGLAS.map((r) => (
          <Card key={r.tipo} className="p-5">
            <Badge tone={r.tono}>{r.tipo}</Badge>
            <ul className="mt-3 space-y-2 text-sm">
              {r.items.map((i) => (
                <li key={i}>{i}</li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
    </>
  );
}
