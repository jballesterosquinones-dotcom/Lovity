"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, FileUp, LoaderCircle, Lock } from "lucide-react";
import { Boton, Card, Cargando, PageHeader, SinPerfil } from "@/components/kit";
import { BIOMARCADORES, CATEGORIAS } from "@/data/biomarcadores";
import { fechaLarga, hoyISO, parseNumero, plural } from "@/lib/calculos";
import { leerPdfLaboratorio } from "@/lib/leer-pdf";
import { Badge } from "@/components/kit";
import { guardarMediciones, useDatos } from "@/lib/store";
import type { Datos } from "@/lib/tipos";

export default function CapturarPage() {
  return (
    <Suspense fallback={<Cargando />}>
      <Contenido />
    </Suspense>
  );
}

function Contenido() {
  const datos = useDatos();
  const fechaParam = useSearchParams().get("fecha");
  if (!datos) return <Cargando />;
  if (!datos.perfil)
    return (
      <>
        <PageHeader title="Capturar resultados" />
        <SinPerfil mensaje="Primero completa tu perfil: los rangos normales dependen de tu edad y sexo." />
      </>
    );
  const fechaValida = fechaParam && /^\d{4}-\d{2}-\d{2}$/.test(fechaParam) && fechaParam <= hoyISO() ? fechaParam : hoyISO();
  return <Formulario datos={datos} fechaInicial={fechaValida} />;
}

function Formulario({ datos, fechaInicial }: { datos: Datos; fechaInicial: string }) {
  const router = useRouter();
  const [fecha, setFecha] = useState(fechaInicial);
  const deFecha = (f: string) => Object.fromEntries(datos.mediciones.filter((m) => m.fecha === f).map((m) => [m.clave, String(m.valor)]));
  const [valores, setValores] = useState<Record<string, string>>(() => deFecha(fechaInicial));
  const [intento, setIntento] = useState(false);
  const [delPdf, setDelPdf] = useState<Set<string>>(new Set());
  const [pdf, setPdf] = useState<{ estado: "leyendo" | "listo" | "error"; mensaje: string } | null>(null);

  async function subirPdf(archivo: File) {
    setPdf({ estado: "leyendo", mensaje: "Leyendo tu estudio…" });
    try {
      const r = await leerPdfLaboratorio(archivo);
      const n = Object.keys(r.valores).length;
      if (r.sinTexto || n === 0) {
        setPdf({
          estado: "error",
          mensaje: r.sinTexto
            ? "Este PDF parece escaneado (es una imagen) y no se puede leer automáticamente. Captura los valores a mano."
            : "No encontramos valores en este PDF. Revisa que sea un estudio de laboratorio o captúralos a mano.",
        });
        return;
      }
      const delPdfTexto = Object.fromEntries(Object.entries(r.valores).map(([k, x]) => [k, String(x)]));
      if (r.fecha && r.fecha !== fecha) {
        // El PDF es de otra fecha: lo prellenado de la fecha anterior no debe guardarse con la nueva.
        setFecha(r.fecha);
        setValores({ ...deFecha(r.fecha), ...delPdfTexto });
      } else {
        setValores((v) => ({ ...v, ...delPdfTexto }));
      }
      setDelPdf(new Set(Object.keys(r.valores)));
      setPdf({
        estado: "listo",
        mensaje: `Encontramos ${n} valores${r.fecha ? ` del ${fechaLarga(r.fecha)}` : ""}. Revísalos contra tu estudio antes de guardar.`,
      });
    } catch {
      setPdf({ estado: "error", mensaje: "No pudimos abrir este archivo. Verifica que sea un PDF." });
    }
  }

  const errores: Record<string, string> = {};
  // Un valor guardado para esa fecha que se deja vacío se borra del estudio (null).
  const numeros: Record<string, number | null> = {};
  const guardadas = new Set(datos.mediciones.filter((m) => m.fecha === fecha).map((m) => m.clave));
  for (const b of BIOMARCADORES) {
    const txt = valores[b.clave];
    if (!txt?.trim()) {
      if (guardadas.has(b.clave)) numeros[b.clave] = null;
      continue;
    }
    const n = parseNumero(txt);
    if (n === undefined) errores[b.clave] = "No es un número";
    else if (n < b.min || n > b.max) errores[b.clave] = `Revisa el valor (esperado entre ${b.min} y ${b.max} ${b.unidad})`;
    else numeros[b.clave] = n;
  }
  const hayErrores = Object.keys(errores).length > 0;
  const capturados = Object.values(numeros).filter((v) => v !== null).length;
  const borrados = Object.values(numeros).filter((v) => v === null).length;
  const fechaMal = !/^\d{4}-\d{2}-\d{2}$/.test(fecha) || fecha > hoyISO();

  function guardar() {
    setIntento(true);
    if (hayErrores || fechaMal || (!capturados && !borrados)) return;
    guardarMediciones(fecha, numeros);
    router.push("/resultados");
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        eyebrow="Nuevo estudio"
        title="Capturar resultados"
        description="Sube el PDF de tu laboratorio o copia los valores a mano. Llena solo los que aparezcan en tu reporte y revisa que la unidad coincida."
      />

      <Card className="mb-4 border-dashed">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-semibold">Sube el PDF de tu laboratorio</h2>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
              <Lock className="size-3.5 shrink-0" aria-hidden /> Se lee en tu dispositivo: el archivo no se envía a ningún lado.
            </p>
          </div>
          <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-sm hover:bg-primary/90">
            {pdf?.estado === "leyendo" ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : <FileUp className="size-4" aria-hidden />}
            Elegir PDF
            <input
              type="file"
              accept="application/pdf"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) subirPdf(f);
                e.target.value = "";
              }}
            />
          </label>
        </div>
        {pdf && pdf.estado !== "leyendo" && (
          <p role="status" className={`mt-4 rounded-xl px-4 py-3 text-sm ${pdf.estado === "listo" ? "bg-ok-soft text-ok" : "bg-warn-soft text-warn"}`}>
            {pdf.mensaje}
          </p>
        )}
      </Card>

      <Card>
        <label className="block max-w-xs">
          <span className="text-sm font-semibold">Fecha en que te tomaron la muestra</span>
          <input
            type="date"
            max={hoyISO()}
            className={`${INPUT} mt-2`}
            value={fecha}
            onChange={(e) => {
              // Lo ya tecleado se conserva; lo guardado en la nueva fecha se muestra donde no haya nada tecleado.
              setFecha(e.target.value);
              setValores((v) => ({ ...deFecha(e.target.value), ...Object.fromEntries(Object.entries(v).filter(([, x]) => x.trim())) }));
            }}
          />
          {intento && fechaMal && <span className="mt-1 block text-xs text-risk">Revisa la fecha: no puede estar vacía ni ser futura.</span>}
        </label>
      </Card>

      <div className="mt-6 space-y-6">
        {CATEGORIAS.map((cat) => (
          <section key={cat.id}>
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">{cat.nombre}</h2>
            <Card className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
              {BIOMARCADORES.filter((b) => b.categoria === cat.id).map((b) => (
                <label key={b.clave} className="block">
                  <span className="flex flex-wrap items-center gap-2 text-sm font-medium">
                    {b.nombre}
                    {delPdf.has(b.clave) && <Badge tone="primary">del PDF</Badge>}
                  </span>
                  <div className="mt-1.5 flex items-center gap-2">
                    <input
                      inputMode="decimal"
                      className={`${INPUT} ${intento && errores[b.clave] ? "border-risk" : ""}`}
                      value={valores[b.clave] ?? ""}
                      onChange={(e) => {
                        setValores({ ...valores, [b.clave]: e.target.value });
                        if (delPdf.has(b.clave)) setDelPdf(new Set([...delPdf].filter((k) => k !== b.clave)));
                      }}
                      placeholder="—"
                    />
                    <span className="w-24 shrink-0 text-xs text-muted-foreground">{b.unidad}</span>
                  </div>
                  {intento && errores[b.clave] && <span className="mt-1 block text-xs text-risk">{errores[b.clave]}</span>}
                  {b.clave === "tfge" && <span className="mt-1 block text-xs text-muted-foreground">Si tu laboratorio no la reporta, la calculamos con tu creatinina.</span>}
                </label>
              ))}
            </Card>
          </section>
        ))}
      </div>

      <div className="sticky bottom-20 mt-8 flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-4 shadow-sm md:bottom-4">
        <p className="text-sm text-muted-foreground">
          {hayErrores ? (
            <span className="text-risk">{intento ? "Revisa los valores marcados en rojo." : "Hay valores que no se entienden: revísalos antes de guardar."}</span>
          ) : (
            `${plural(capturados, "valor capturado", "valores capturados")}${borrados ? ` · ${plural(borrados, "valor", "valores")} por borrar` : ""}`
          )}
        </p>
        <Boton onClick={guardar} disabled={!capturados && !borrados && !hayErrores}>
          Guardar <Check className="size-4" aria-hidden />
        </Boton>
      </div>
    </div>
  );
}

const INPUT =
  "w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";
