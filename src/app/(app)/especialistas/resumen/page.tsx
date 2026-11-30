"use client";

import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";
import { Boton, Cargando, PageHeader, SinPerfil } from "@/components/kit";
import { BIOMARCADORES } from "@/data/biomarcadores";
import { resumenAlimentacion } from "@/data/alimentacion";
import { CONDICIONES, MEDICAMENTOS, METAS } from "@/data/cuestionario";
import { APP_NAME } from "@/lib/config";
import { edadEnAnios, estadoImc, evaluarBiomarcador, fechaLarga, formatoNumero, hoyISO, valoresActuales } from "@/lib/calculos";
import { crearContexto } from "@/lib/motor";
import { cumplimientoAplicaciones, dosisActual, semanaDeTratamiento, sumarDias } from "@/lib/registro";
import { useDatos } from "@/lib/store";
import { cn } from "@/lib/utils";

const TONO = { ok: "", warn: "text-warn", risk: "text-risk font-semibold" };

/**
 * Hoja para llevar a la consulta: datos, análisis, tratamientos y plan. Se genera en el navegador y se descarga o
 * imprime desde ahí; EleviaMD no la envía a nadie.
 */
export default function ResumenConsultaPage() {
  const datos = useDatos();
  if (!datos) return <Cargando />;
  const ctx = crearContexto(datos);
  if (!ctx)
    return (
      <>
        <PageHeader title="Resumen para tu consulta" />
        <SinPerfil mensaje="Completa tu perfil para generar tu resumen." />
      </>
    );
  const p = ctx.perfil;
  const hoy = hoyISO();
  const valores = valoresActuales(datos.mediciones, p);
  const analisis = BIOMARCADORES.filter((b) => valores[b.clave]).map((b) => {
    const v = valores[b.clave];
    return { b, v, tramo: evaluarBiomarcador(b, v.valor, p.sexo) };
  });
  const fueraDeRango = analisis.filter((a) => a.tramo.estado !== "ok");
  const registro = datos.registro;
  const tratamientos = (registro?.tratamientos ?? []).filter((t) => t.estado !== "terminado");
  const pesos = (registro?.medidas ?? []).filter((m) => m.pesoKg);
  const imc = estadoImc(ctx.imc);
  const texto = <T extends { id: string; texto: string }>(lista: readonly T[], ids: string[]) =>
    ids.map((id) => lista.find((x) => x.id === id)?.texto ?? id);

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href="/especialistas" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden /> Especialistas
        </Link>
        <Boton onClick={() => window.print()}>
          <Printer className="size-4" aria-hidden /> Descargar PDF o imprimir
        </Boton>
      </div>
      <p className="mb-6 rounded-xl bg-muted/60 px-4 py-3 text-sm text-muted-foreground print:hidden">
        En la ventana de impresión elige “Guardar como PDF” para descargarlo. Revisa que la información esté completa antes de compartirla.
      </p>

      <article className="space-y-8 rounded-2xl border bg-card p-6 shadow-card sm:p-8 print:border-0 print:p-0 print:shadow-none">
        <header className="border-b pb-5">
          <p className="text-xs font-semibold tracking-[0.16em] text-primary uppercase">{APP_NAME} · Resumen para consulta</p>
          <h1 className="mt-1 font-heading text-3xl font-medium">{p.nombre || "Paciente"}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {edadEnAnios(p.fechaNacimiento)} años · {p.sexo === "F" ? "Mujer" : "Hombre"} · {formatoNumero(p.pesoKg)} kg · {p.estaturaCm} cm · índice
            de masa corporal {formatoNumero(ctx.imc)} ({imc.etiqueta.toLowerCase()})
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Generado el {fechaLarga(hoy)}</p>
        </header>

        <Bloque titulo="Antecedentes">
          <Lista etiqueta="Condiciones" items={texto(CONDICIONES, p.condiciones)} vacio="Ninguna registrada" />
          <Lista etiqueta="Medicamentos" items={texto(MEDICAMENTOS, p.medicamentos)} vacio="Ninguno registrado" />
          <Lista etiqueta="Metas" items={texto(METAS, p.metas ?? [])} vacio="Sin metas registradas" />
          {p.alimentacion && <Lista etiqueta="Alimentación" items={resumenAlimentacion(p.alimentacion)} vacio="" />}
        </Bloque>

        <Bloque titulo={`Análisis de laboratorio${fueraDeRango.length ? ` · ${fueraDeRango.length} fuera de rango` : ""}`}>
          {analisis.length ? (
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr className="border-b">
                  <th className="py-1.5 pr-2 font-medium">Análisis</th>
                  <th className="py-1.5 pr-2 font-medium">Valor</th>
                  <th className="py-1.5 pr-2 font-medium">Interpretación</th>
                  <th className="py-1.5 font-medium">Fecha</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {[...fueraDeRango, ...analisis.filter((a) => a.tramo.estado === "ok")].map(({ b, v, tramo }) => (
                  <tr key={b.clave}>
                    <td className="py-1.5 pr-2">{b.nombre.split(" (")[0]}</td>
                    <td className="py-1.5 pr-2 tabular-nums">
                      {formatoNumero(v.valor, 2)} {b.unidad}
                    </td>
                    <td className={cn("py-1.5 pr-2", TONO[tramo.estado])}>{tramo.etiqueta}</td>
                    <td className="py-1.5 text-muted-foreground tabular-nums">{v.calculado ? "calculado con la creatinina" : fechaLarga(v.fecha)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="text-sm text-muted-foreground">Sin análisis capturados.</p>
          )}
        </Bloque>

        <Bloque titulo="Tratamientos (péptidos y suplementos)">
          {tratamientos.length ? (
            <ul className="space-y-4 text-sm">
              {tratamientos.map((t) => {
                const c = cumplimientoAplicaciones(t, hoy);
                const sintomas = t.efectos.filter((e) => e.fecha >= sumarDias(hoy, -30));
                return (
                  <li key={t.id}>
                    <p className="font-semibold">
                      {t.nombre}{" "}
                      <span className="font-normal text-muted-foreground">
                        · {t.indicadoPorMedico ? "indicado por un médico" : "sin indicación médica"}
                      </span>
                    </p>
                    <p className="text-muted-foreground">
                      {t.estado === "planeado"
                        ? `Planea empezar el ${fechaLarga(t.inicio)}`
                        : `Desde el ${fechaLarga(t.inicio)} (semana ${semanaDeTratamiento(t, hoy)})`}
                      {dosisActual(t) && ` · dosis actual: ${dosisActual(t)}`}
                      {c.porcentaje !== null && ` · constancia: ${c.hechas} de ${c.esperadas} aplicaciones (${c.porcentaje}%)`}
                    </p>
                    {t.dosis.length > 1 && (
                      <p className="text-muted-foreground">
                        Cambios de dosis: {t.dosis.map((d) => `${d.cantidad} desde el ${fechaLarga(d.desde)}`).join("; ")}
                      </p>
                    )}
                    {sintomas.length > 0 && (
                      <p className="text-muted-foreground">
                        Síntomas en los últimos 30 días:{" "}
                        {sintomas.map((e) => `${e.lista.join(", ").toLowerCase()} (${e.intensidad}, ${fechaLarga(e.fecha)})`).join("; ")}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Sin tratamientos registrados.</p>
          )}
        </Bloque>

        {pesos.length >= 2 && (
          <Bloque titulo="Peso">
            <p className="text-sm">
              {formatoNumero(pesos[0].pesoKg!)} kg el {fechaLarga(pesos[0].fecha)} → {formatoNumero(pesos.at(-1)!.pesoKg!)} kg el{" "}
              {fechaLarga(pesos.at(-1)!.fecha)} ({formatoNumero(pesos.at(-1)!.pesoKg! - pesos[0].pesoKg!)} kg)
            </p>
          </Bloque>
        )}

        <Bloque titulo="Plan en EleviaMD">
          <Lista
            etiqueta="Alimentación"
            items={datos.menu ? [`Menú semanal de la semana del ${fechaLarga(datos.menu.semana)}`] : []}
            vacio="Sin menú creado"
          />
          <Lista
            etiqueta="Ejercicio"
            items={datos.entrenamiento ? [`${datos.entrenamiento.dias.filter((d) => d.tipo !== "descanso").length} sesiones por semana`] : []}
            vacio="Sin plan de ejercicio creado"
          />
        </Bloque>

        <footer className="border-t pt-4 text-xs leading-relaxed text-muted-foreground">
          Información registrada por la persona en {APP_NAME} y recomendaciones de apoyo basadas en estudios científicos. No sustituye la valoración
          ni el diagnóstico médico. Los valores de laboratorio provienen de sus estudios; verifíquelos contra el reporte original.
        </footer>
      </article>
    </div>
  );
}

function Bloque({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="break-inside-avoid">
      <h2 className="mb-2 text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">{titulo}</h2>
      <div className="space-y-1.5">{children}</div>
    </section>
  );
}

function Lista({ etiqueta, items, vacio }: { etiqueta: string; items: string[]; vacio: string }) {
  return (
    <p className="text-sm">
      <span className="text-muted-foreground">{etiqueta}: </span>
      {items.length ? items.join(", ") : vacio}
    </p>
  );
}
