"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { Boton, Card, Cargando } from "@/components/kit";
import { ALERGIAS, INTOLERANCIAS, PATRONES, PERSONAS_CASA, PRESUPUESTOS, TIEMPOS_COCINA } from "@/data/alimentacion";
import { CONDICIONES, MAX_METAS, MEDICAMENTOS, METAS, SECCIONES } from "@/data/cuestionario";
import { edadEnAnios, parseNumero } from "@/lib/calculos";
import { guardarHabitos, guardarPerfil, useDatos } from "@/lib/store";
import type { Alimentacion, Datos, Habitos, Sexo } from "@/lib/tipos";

type Basicos = { nombre: string; fechaNacimiento: string; sexo: Sexo | ""; peso: string; estatura: string };

const PASOS = ["Datos básicos", "Tu salud", "Tus metas", "Tu alimentación", ...SECCIONES.map((s) => s.nombre)];
/** Índice del paso de alimentación y del primer paso de hábitos. */
const PASO_ALIMENTACION = 3;
const PRIMERA_SECCION = 4;

export default function CuestionarioPage() {
  const datos = useDatos();
  if (!datos) return <Cargando />;
  // Remount the form once stored data is available so fields start pre-filled.
  return <Formulario inicial={datos} />;
}

function Formulario({ inicial }: { inicial: Datos }) {
  const router = useRouter();
  const p = inicial.perfil;
  const [paso, setPaso] = useState(0);
  const [basicos, setBasicos] = useState<Basicos>({
    nombre: p?.nombre ?? "",
    fechaNacimiento: p?.fechaNacimiento ?? "",
    sexo: p?.sexo ?? "",
    peso: p ? String(p.pesoKg) : "",
    estatura: p ? String(p.estaturaCm) : "",
  });
  const [condiciones, setCondiciones] = useState<string[]>(p?.condiciones ?? []);
  const [medicamentos, setMedicamentos] = useState<string[]>(p?.medicamentos ?? []);
  const [metas, setMetas] = useState<string[]>(p?.metas ?? []);
  const [habitos, setHabitos] = useState<Habitos>(inicial.habitos ?? {});
  const [alimentacion, setAlimentacion] = useState<Alimentacion>(
    p?.alimentacion ?? { patron: "", alergias: [], intolerancias: [], noCome: "" },
  );
  const cambiarAlimentacion = (x: Partial<Alimentacion>) => setAlimentacion({ ...alimentacion, ...x });

  const peso = parseNumero(basicos.peso);
  const estatura = parseNumero(basicos.estatura);
  const edad = basicos.fechaNacimiento ? edadEnAnios(basicos.fechaNacimiento) : undefined;
  const errores = {
    fecha: edad === undefined ? "Escribe tu fecha de nacimiento" : edad < 18 || edad > 110 ? "La app es para personas de 18 años o más" : null,
    sexo: basicos.sexo ? null : "Elige una opción",
    peso: peso === undefined ? "Escribe tu peso" : peso < 30 || peso > 350 ? "Revisa el peso (en kg)" : null,
    estatura: estatura === undefined ? "Escribe tu estatura" : estatura < 120 || estatura > 230 ? "Revisa la estatura (en cm)" : null,
  };
  const [mostrarErrores, setMostrarErrores] = useState(false);

  const seccion = paso >= PRIMERA_SECCION ? SECCIONES[paso - PRIMERA_SECCION] : null;
  const seccionCompleta = seccion ? seccion.preguntas.every((q) => habitos[q.id]) : paso === PASO_ALIMENTACION ? !!alimentacion.patron : true;
  const esUltimo = paso === PASOS.length - 1;

  function siguiente() {
    if (paso === 0 && Object.values(errores).some(Boolean)) {
      setMostrarErrores(true);
      return;
    }
    if (paso >= 1 && paso <= PASO_ALIMENTACION) {
      guardarPerfil({
        // Lo que no se edita aquí (preferencias de ejercicio) se conserva.
        ...(p?.entrenamiento ? { entrenamiento: p.entrenamiento } : {}),
        nombre: basicos.nombre.trim(),
        fechaNacimiento: basicos.fechaNacimiento,
        sexo: basicos.sexo as Sexo,
        pesoKg: peso!,
        estaturaCm: estatura!,
        condiciones,
        medicamentos,
        metas,
        ...(alimentacion.patron ? { alimentacion: { ...alimentacion, noCome: alimentacion.noCome.trim() } } : {}),
      });
    }
    if (esUltimo) {
      guardarHabitos(habitos);
      router.push(inicial.mediciones.length ? "/inicio" : "/resultados/capturar");
      return;
    }
    setPaso(paso + 1);
    window.scrollTo({ top: 0 });
  }

  const alternar = (lista: string[], set: (x: string[]) => void, id: string) => set(lista.includes(id) ? lista.filter((x) => x !== id) : [...lista, id]);

  return (
    <div className="mx-auto max-w-2xl">
      <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
        Paso {paso + 1} de {PASOS.length}
      </p>
      <h1 className="mt-1 font-heading font-medium text-4xl tracking-tight md:text-5xl">{PASOS[paso]}</h1>
      <div className="mt-4 flex gap-1.5" aria-hidden>
        {PASOS.map((_, i) => (
          <span key={i} className={`h-1 flex-1 rounded-full transition-colors ${i <= paso ? "bg-primary" : "bg-border"}`} />
        ))}
      </div>

      <div className="mt-8 space-y-4">
        {paso === 0 && (
          <Card className="space-y-5">
            <Campo label="¿Cómo te llamas? (opcional)">
              <input className={INPUT} value={basicos.nombre} onChange={(e) => setBasicos({ ...basicos, nombre: e.target.value })} autoComplete="given-name" />
            </Campo>
            <Campo label="Fecha de nacimiento" error={mostrarErrores ? errores.fecha : null}>
              <input type="date" className={INPUT} value={basicos.fechaNacimiento} onChange={(e) => setBasicos({ ...basicos, fechaNacimiento: e.target.value })} />
            </Campo>
            <Campo grupo label="Sexo biológico" ayuda="Lo usamos porque los rangos normales de varios análisis cambian entre hombres y mujeres." error={mostrarErrores ? errores.sexo : null}>
              <div className="grid grid-cols-2 gap-2">
                {(["F", "M"] as const).map((s) => (
                  <Opcion key={s} activa={basicos.sexo === s} onClick={() => setBasicos({ ...basicos, sexo: s })}>
                    {s === "F" ? "Mujer" : "Hombre"}
                  </Opcion>
                ))}
              </div>
            </Campo>
            <div className="grid grid-cols-2 gap-4">
              <Campo label="Peso (kg)" error={mostrarErrores ? errores.peso : null}>
                <input inputMode="decimal" className={INPUT} value={basicos.peso} onChange={(e) => setBasicos({ ...basicos, peso: e.target.value })} placeholder="70" />
              </Campo>
              <Campo label="Estatura (cm)" error={mostrarErrores ? errores.estatura : null}>
                <input inputMode="decimal" className={INPUT} value={basicos.estatura} onChange={(e) => setBasicos({ ...basicos, estatura: e.target.value })} placeholder="170" />
              </Campo>
            </div>
          </Card>
        )}

        {paso === 1 && (
          <>
            <Card>
              <h2 className="font-semibold">¿Tienes o has tenido alguna de estas condiciones?</h2>
              <p className="mt-1 text-sm text-muted-foreground">Es clave para saber qué NO te conviene. Si ninguna aplica, sigue al siguiente paso.</p>
              <div className="mt-4 grid gap-2">
                {CONDICIONES.map((c) => (
                  <Casilla key={c.id} activa={condiciones.includes(c.id)} onClick={() => alternar(condiciones, setCondiciones, c.id)}>
                    {c.texto}
                  </Casilla>
                ))}
              </div>
            </Card>
            <Card>
              <h2 className="font-semibold">¿Tomas alguno de estos medicamentos?</h2>
              <p className="mt-1 text-sm text-muted-foreground">Algunos suplementos y péptidos interactúan con ellos.</p>
              <div className="mt-4 grid gap-2">
                {MEDICAMENTOS.map((m) => (
                  <Casilla key={m.id} activa={medicamentos.includes(m.id)} onClick={() => alternar(medicamentos, setMedicamentos, m.id)}>
                    {m.texto}
                  </Casilla>
                ))}
              </div>
            </Card>
          </>
        )}

        {paso === 2 && (
          <Card>
            <h2 className="font-semibold">¿Qué quieres lograr?</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Elige hasta {MAX_METAS}. Pondremos primero lo que te ayude con tus metas, siempre que tus datos lo permitan.
            </p>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {METAS.map((m) => {
                const activa = metas.includes(m.id);
                const lleno = !activa && metas.length >= MAX_METAS;
                return (
                  <Casilla key={m.id} activa={activa} deshabilitada={lleno} onClick={() => !lleno && alternar(metas, setMetas, m.id)}>
                    {m.texto}
                  </Casilla>
                );
              })}
            </div>
            <p className="mt-3 text-sm text-muted-foreground">
              {metas.length} de {MAX_METAS} elegidas
            </p>
          </Card>
        )}

        {paso === PASO_ALIMENTACION && (
          <>
            <p className="text-muted-foreground">Así tu plan de nutrición no te sugiere nada que no puedas o no quieras comer.</p>
            <Card>
              <h2 className="font-semibold">¿Cómo comes?</h2>
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {PATRONES.map((o) => (
                  <Opcion key={o.id} activa={alimentacion.patron === o.id} onClick={() => cambiarAlimentacion({ patron: o.id })}>
                    {o.texto}
                  </Opcion>
                ))}
              </div>
            </Card>
            <Card>
              <h2 className="font-semibold">¿Tienes alguna alergia a alimentos?</h2>
              <p className="mt-1 text-sm text-muted-foreground">Solo alergias diagnosticadas o que te den reacción. Si no tienes, sigue.</p>
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {ALERGIAS.map((o) => (
                  <Casilla
                    key={o.id}
                    activa={alimentacion.alergias.includes(o.id)}
                    onClick={() => alternar(alimentacion.alergias, (alergias) => cambiarAlimentacion({ alergias }), o.id)}
                  >
                    {o.texto}
                  </Casilla>
                ))}
              </div>
            </Card>
            <Card>
              <h2 className="font-semibold">¿Alguna intolerancia?</h2>
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {INTOLERANCIAS.map((o) => (
                  <Casilla
                    key={o.id}
                    activa={alimentacion.intolerancias.includes(o.id)}
                    onClick={() => alternar(alimentacion.intolerancias, (intolerancias) => cambiarAlimentacion({ intolerancias }), o.id)}
                  >
                    {o.texto}
                  </Casilla>
                ))}
              </div>
            </Card>
            <Card>
              <Campo label="¿Hay algo que no comas o no te guste? (opcional)" ayuda="Por ejemplo: cilantro, hígado, picante.">
                <input
                  className={INPUT}
                  value={alimentacion.noCome}
                  maxLength={200}
                  onChange={(e) => cambiarAlimentacion({ noCome: e.target.value })}
                />
              </Campo>
            </Card>
            <Card className="space-y-5">
              <div>
                <h2 className="font-semibold">Para armarte menús a tu medida (opcional)</h2>
                <p className="mt-1 text-sm text-muted-foreground">Nos ayuda a proponerte comidas que sí puedas preparar.</p>
              </div>
              <Campo grupo label="Tiempo para cocinar cada comida">
                <div className="grid gap-2 sm:grid-cols-3">
                  {TIEMPOS_COCINA.map((o) => (
                    <Opcion key={o.id} activa={alimentacion.tiempoCocina === o.id} onClick={() => cambiarAlimentacion({ tiempoCocina: o.id })}>
                      {o.texto}
                    </Opcion>
                  ))}
                </div>
              </Campo>
              <Campo grupo label="Presupuesto para la comida">
                <div className="grid grid-cols-3 gap-2">
                  {PRESUPUESTOS.map((o) => (
                    <Opcion key={o.id} activa={alimentacion.presupuesto === o.id} onClick={() => cambiarAlimentacion({ presupuesto: o.id })}>
                      {o.texto}
                    </Opcion>
                  ))}
                </div>
              </Campo>
              <Campo grupo label="¿Cuántas personas comen en tu casa?">
                <div className="grid grid-cols-5 gap-2">
                  {PERSONAS_CASA.map((n) => (
                    <Opcion key={n} activa={alimentacion.personas === n} onClick={() => cambiarAlimentacion({ personas: n })}>
                      <span className="block text-center">{n}</span>
                    </Opcion>
                  ))}
                </div>
              </Campo>
            </Card>
          </>
        )}

        {seccion && (
          <>
            <p className="text-muted-foreground">{seccion.descripcion}</p>
            {seccion.preguntas.map((q) => (
              <Card key={q.id}>
                <h2 className="font-semibold">{q.texto}</h2>
                {q.ayuda && <p className="mt-1 text-sm text-muted-foreground">{q.ayuda}</p>}
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  {q.opciones.map((o) => (
                    <Opcion key={o.id} activa={habitos[q.id] === o.id} onClick={() => setHabitos({ ...habitos, [q.id]: o.id })}>
                      {o.texto}
                    </Opcion>
                  ))}
                </div>
              </Card>
            ))}
          </>
        )}
      </div>

      <div className="mt-8 flex items-center justify-between gap-3">
        {paso > 0 ? (
          <Boton variant="secondary" onClick={() => setPaso(paso - 1)}>
            <ArrowLeft className="size-4" aria-hidden /> Atrás
          </Boton>
        ) : (
          <span />
        )}
        <Boton onClick={siguiente} disabled={!seccionCompleta}>
          {esUltimo ? (
            <>
              Guardar <Check className="size-4" aria-hidden />
            </>
          ) : (
            <>
              Siguiente <ArrowRight className="size-4" aria-hidden />
            </>
          )}
        </Boton>
      </div>
      {!seccionCompleta && (
        <p className="mt-3 text-right text-sm text-muted-foreground">
          {paso === PASO_ALIMENTACION ? "Elige cómo comes para continuar." : "Responde todas las preguntas para continuar."}
        </p>
      )}
    </div>
  );
}

const INPUT =
  "w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";

/** Campo con etiqueta. Con `grupo` se vuelve un grupo de opciones (fieldset), para que la etiqueta no se pegue al primer botón. */
function Campo({ label, ayuda, error, grupo, children }: { label: string; ayuda?: string; error?: string | null; grupo?: boolean; children: React.ReactNode }) {
  const contenido = (
    <>
      {grupo ? <legend className="text-sm font-semibold">{label}</legend> : <span className="text-sm font-semibold">{label}</span>}
      {ayuda && <span className="mt-0.5 block text-xs text-muted-foreground">{ayuda}</span>}
      <div className="mt-2">{children}</div>
      {error && <span className="mt-1 block text-sm text-risk">{error}</span>}
    </>
  );
  return grupo ? <fieldset className="block">{contenido}</fieldset> : <label className="block">{contenido}</label>;
}

function Opcion({ activa, onClick, children }: { activa: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={activa}
      className={`rounded-xl border px-4 py-3 text-left text-sm font-medium transition ${
        activa ? "border-primary bg-primary-soft text-primary ring-1 ring-primary" : "border-border bg-surface hover:border-input"
      }`}
    >
      {children}
    </button>
  );
}

function Casilla({ activa, deshabilitada, onClick, children }: { activa: boolean; deshabilitada?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={activa}
      aria-disabled={deshabilitada}
      onClick={onClick}
      className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition ${
        activa ? "border-primary bg-primary-soft" : deshabilitada ? "cursor-not-allowed border-border bg-surface opacity-50" : "border-border bg-surface hover:border-input"
      }`}
    >
      <span className={`grid size-5 shrink-0 place-items-center rounded-md border ${activa ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}>
        {activa && <Check className="size-3.5" aria-hidden />}
      </span>
      {children}
    </button>
  );
}
