"use client";

import { Pencil, Trash2 } from "lucide-react";
import { Boton, BotonLink, Card, Cargando, Cifra, Confirmar, DatoChip, EstadoBadge, MetaBadge, PageHeader, SinPerfil } from "@/components/kit";
import { resumenAlimentacion } from "@/data/alimentacion";
import { CONDICIONES, MEDICAMENTOS, METAS } from "@/data/cuestionario";
import { edadEnAnios, estadoImc, formatoNumero, imc, puntajesHabitos } from "@/lib/calculos";
import { borrarTodo, useDatos } from "@/lib/store";
import { useNube } from "@/lib/nube";
import Link from "next/link";
import { calcularCompletitud } from "@/lib/completitud";
import { DatosCompletos } from "@/components/datos-completos";

export default function PerfilPage() {
  const datos = useDatos();
  const nube = useNube();
  if (!datos) return <Cargando />;
  const p = datos.perfil;

  return (
    <>
      <PageHeader eyebrow="Tu información" title="Mi perfil" description="Tus datos básicos, tus metas y tus hábitos. Con esto personalizamos todo lo demás.">
        {p && (
          <BotonLink href="/perfil/cuestionario" variant="secondary">
            <Pencil className="size-4" aria-hidden /> Editar
          </BotonLink>
        )}
      </PageHeader>

      {!p ? (
        <SinPerfil mensaje="Aún no tienes perfil. Toma 5 minutos y es la base de todas tus recomendaciones." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          <DatosCompletos c={calcularCompletitud(datos)} className="md:col-span-2" />
          <Card>
            <h2 className="font-semibold">Datos básicos</h2>
            <dl className="mt-4 grid grid-cols-2 gap-4 text-sm">
              {p.nombre && <Dato label="Nombre" valor={p.nombre} />}
              <Dato label="Edad" valor={`${edadEnAnios(p.fechaNacimiento)} años`} />
              <Dato label="Sexo" valor={p.sexo === "F" ? "Mujer" : "Hombre"} />
              <Dato label="Peso y estatura" valor={`${p.pesoKg} kg · ${p.estaturaCm} cm`} />
              <div>
                <dt className="text-muted-foreground">IMC</dt>
                <dd className="mt-1 flex flex-wrap items-center gap-2 font-semibold">
                  {formatoNumero(imc(p))} <EstadoBadge estado={estadoImc(imc(p)).estado}>{estadoImc(imc(p)).etiqueta}</EstadoBadge>
                </dd>
              </div>
            </dl>
          </Card>

          <Card>
            <h2 className="font-semibold">Salud y medicamentos</h2>
            <Lista titulo="Condiciones" items={p.condiciones.map((id) => CONDICIONES.find((c) => c.id === id)?.texto ?? id)} vacio="Ninguna registrada" />
            <Lista titulo="Medicamentos" items={p.medicamentos.map((id) => MEDICAMENTOS.find((m) => m.id === id)?.texto ?? id)} vacio="Ninguno registrado" />
          </Card>

          <Card>
            <h2 className="font-semibold">Tus metas</h2>
            {p.metas?.length ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {p.metas.map((id) => (
                  <MetaBadge key={id} meta={METAS.find((m) => m.id === id)?.texto ?? id} />
                ))}
              </div>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">Aún no eliges metas. Edita tu perfil para agregarlas.</p>
            )}
          </Card>

          <Card>
            <h2 className="font-semibold">Tu alimentación</h2>
            {p.alimentacion ? (
              <>
                <div className="mt-3 flex flex-wrap gap-2">
                  {resumenAlimentacion(p.alimentacion).map((t) => (
                    <DatoChip key={t}>{t}</DatoChip>
                  ))}
                </div>
                {p.alimentacion.noCome && <p className="mt-3 text-sm text-muted-foreground">No come: {p.alimentacion.noCome}</p>}
              </>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">
                Aún no nos cuentas cómo comes.{" "}
                <Link href="/perfil/cuestionario" className="font-semibold text-primary">
                  Agrégalo
                </Link>{" "}
                para que tu plan no te sugiera nada que no puedas comer.
              </p>
            )}
          </Card>

          <Card className="md:col-span-2">
            <h2 className="font-semibold">Tus hábitos</h2>
            {datos.habitos ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {puntajesHabitos(datos.habitos).map((s) => (
                  <div key={s.id} className="rounded-xl bg-muted/60 p-4">
                    <p className="text-sm text-muted-foreground">{s.nombre}</p>
                    <Cifra valor={formatoNumero(s.puntaje)} unidad="/ 5" className="mt-3 text-4xl" />
                    <div className="mt-3">
                      <EstadoBadge estado={s.estado}>{s.etiqueta}</EstadoBadge>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">Aún no contestas el cuestionario de hábitos.</p>
            )}
          </Card>

          <Card className="md:col-span-2">
            <h2 className="font-semibold">Tus datos y tu privacidad</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {nube.usuario ? (
                <>Tus datos están en este dispositivo y guardados en tu cuenta ({nube.usuario.correo}). Solo tú puedes verlos.</>
              ) : (
                <>
                  Tus datos se guardan solo en este dispositivo. Si borras el navegador o cambias de celular, se pierden.{" "}
                  <Link href="/cuenta" className="font-semibold text-primary">
                    Guárdalos en la nube
                  </Link>
                  .
                </>
              )}{" "}
              <Link href="/privacidad" className="underline underline-offset-2">
                Aviso de privacidad
              </Link>
            </p>
            <Confirmar
              titulo="¿Borrar todos tus datos?"
              descripcion={nube.usuario ? "Se borrarán tu perfil, tus metas, tus hábitos y todos tus resultados de este dispositivo y de tu cuenta en la nube. Esta acción no se puede deshacer." : "Se borrarán tu perfil, tus metas, tus hábitos y todos tus resultados de este dispositivo. Esta acción no se puede deshacer."}
              accion="Borrar todo"
              onConfirmar={borrarTodo}
              trigger={
                <Boton variant="danger" className="mt-5">
                  <Trash2 className="size-4" aria-hidden /> Borrar todos mis datos
                </Boton>
              }
            />
          </Card>
        </div>
      )}
    </>
  );
}

function Dato({ label, valor }: { label: string; valor: string }) {
  return (
    <div>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="mt-1 font-semibold">{valor}</dd>
    </div>
  );
}

function Lista({ titulo, items, vacio }: { titulo: string; items: string[]; vacio: string }) {
  return (
    <div className="mt-4 text-sm">
      <p className="text-muted-foreground">{titulo}</p>
      {items.length ? (
        <ul className="mt-1 space-y-1">
          {items.map((i) => (
            <li key={i} className="font-medium">
              {i}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 font-medium">{vacio}</p>
      )}
    </div>
  );
}
