"use client";

import { useState } from "react";
import { Calculator, CalendarClock, Droplets, Hand, PackageCheck, Refrigerator, Search, Snowflake, SprayCan, Sun, Syringe, Tag, TriangleAlert, Users } from "lucide-react";
import { Card } from "@/components/kit";
import { formatoNumero } from "@/lib/calculos";
import { cn } from "@/lib/utils";

/**
 * Cómo se reconstituye un péptido en polvo: pasos, cuidados y una calculadora de dilución. Es aritmética, no una
 * recomendación: la dosis la define el médico, y los medicamentos aprobados vienen listos en pluma y no se reconstituyen.
 */

const PASOS: { icon: typeof Hand; titulo: string; texto: string }[] = [
  { icon: Hand, titulo: "Lava tus manos", texto: "Con agua y jabón, y trabaja sobre una superficie limpia. La higiene es lo que evita la contaminación." },
  { icon: SprayCan, titulo: "Limpia los frascos", texto: "Desinfecta el tapón de goma del péptido y el del agua con una torunda con alcohol y deja secar unos segundos. Si el frasco estaba en el refrigerador, deja que tome temperatura ambiente." },
  { icon: Syringe, titulo: "Prepara tu jeringa", texto: "Con una jeringa estéril nueva, aspira la cantidad de agua bacteriostática que vas a usar (la que calculaste abajo)." },
  { icon: Droplets, titulo: "Agrega el agua por la pared", texto: "Inserta la aguja en el frasco del péptido e inyecta el agua despacio contra la pared interior, nunca directo sobre el polvo: así no hace espuma." },
  { icon: Snowflake, titulo: "Mezcla con suavidad", texto: "Gira el frasco entre los dedos o déjalo reposar hasta que el polvo se disuelva por completo. No lo agites: agitarlo puede dañar el péptido." },
  { icon: Search, titulo: "Revisa la solución", texto: "Debe verse transparente y sin partículas. Si está turbia o tiene grumos, no la uses." },
  { icon: Refrigerator, titulo: "Guárdalo en el refrigerador", texto: "Entre 2 y 8 °C, bien cerrado y protegido de la luz. No lo congeles." },
  { icon: Tag, titulo: "Etiqueta el frasco", texto: "Anota el nombre, la concentración que calculaste y la fecha en que lo reconstituiste." },
];

const CUIDADOS: { icon: typeof Hand; texto: string }[] = [
  { icon: Syringe, texto: "Usa siempre jeringas estériles y agujas nuevas; nunca reutilices." },
  { icon: Droplets, texto: "Usa únicamente agua bacteriostática (lleva alcohol bencílico como conservador). No uses agua destilada ni de la llave; el agua estéril simple acorta mucho la vida del frasco." },
  { icon: CalendarClock, texto: "Respeta el tiempo de uso una vez reconstituido (por lo general entre 30 y 50 días, según el producto) y la caducidad del fabricante." },
  { icon: Sun, texto: "Mantén el frasco lejos de la luz y del calor, y evita congelarlo y descongelarlo." },
  { icon: Users, texto: "Un frasco reconstituido es de una sola persona: no se comparte." },
];

const JERINGAS = [
  { id: "100", nombre: "1 mL · 100 U", unidades: 100, ml: 1 },
  { id: "50", nombre: "0.5 mL · 50 U", unidades: 50, ml: 0.5 },
  { id: "30", nombre: "0.3 mL · 30 U", unidades: 30, ml: 0.3 },
];

const numero = (s: string) => {
  const n = Number(s.replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : null;
};

export function Reconstitucion() {
  return (
    <div className="space-y-6">
      <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {PASOS.map((p, i) => (
          <li key={p.titulo} className="rounded-2xl border bg-card p-4 shadow-card">
            <div className="flex items-center gap-3">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-sidebar text-sm font-semibold text-white">{i + 1}</span>
              <p.icon className="size-5 text-primary" aria-hidden />
            </div>
            <p className="mt-3 font-semibold">{p.titulo}</p>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{p.texto}</p>
          </li>
        ))}
      </ol>

      <Card>
        <p className="flex items-center gap-2 text-sm font-semibold">
          <PackageCheck className="size-4 text-primary" aria-hidden /> Cuidados importantes
        </p>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {CUIDADOS.map((c) => (
            <li key={c.texto} className="flex items-start gap-3 text-sm leading-relaxed text-muted-foreground">
              <c.icon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
              {c.texto}
            </li>
          ))}
        </ul>
      </Card>

      <Calculadora />
    </div>
  );
}

function Calculadora() {
  const [mg, setMg] = useState("5");
  const [ml, setMl] = useState("2");
  const [dosis, setDosis] = useState("");
  const [unidadDosis, setUnidadDosis] = useState<"mg" | "mcg">("mcg");
  const [jeringa, setJeringa] = useState("100");

  const frasco = numero(mg);
  const agua = numero(ml);
  const d = numero(dosis);
  const j = JERINGAS.find((x) => x.id === jeringa)!;
  const concentracion = frasco && agua ? frasco / agua : null; // mg por mL
  const dosisMg = d === null ? null : unidadDosis === "mg" ? d : d / 1000;
  const volumen = concentracion && dosisMg ? dosisMg / concentracion : null; // mL
  const unidades = volumen === null ? null : volumen * 100; // 1 U = 0.01 mL en jeringa de insulina
  const dosisPorFrasco = frasco && dosisMg ? Math.floor(frasco / dosisMg) : null;
  const excede = unidades !== null && unidades > j.unidades;
  const muyPequena = unidades !== null && unidades < 2;

  const campo = "mt-1.5 h-10 w-full rounded-xl border bg-surface px-3 text-sm tabular-nums outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";

  return (
    <Card>
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
          <Calculator className="size-5" aria-hidden />
        </span>
        <div>
          <p className="font-semibold">Calculadora de dilución</p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Cuánta agua agregar y hasta qué marca de la jeringa cargar. Es aritmética: no sugiere dosis; la dosis la define tu médico.
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="block text-sm">
          <span className="font-medium">Péptido en el frasco (mg)</span>
          <input inputMode="decimal" value={mg} onChange={(e) => setMg(e.target.value)} className={campo} aria-describedby="ayuda-mg" />
          <span id="ayuda-mg" className="mt-1 block text-xs text-muted-foreground">Lo dice la etiqueta del polvo.</span>
        </label>
        <label className="block text-sm">
          <span className="font-medium">Agua bacteriostática (mL)</span>
          <input inputMode="decimal" value={ml} onChange={(e) => setMl(e.target.value)} className={campo} aria-describedby="ayuda-ml" />
          <span id="ayuda-ml" className="mt-1 block text-xs text-muted-foreground">Lo habitual es entre 1 y 3 mL.</span>
        </label>
        <div className="text-sm">
          <label htmlFor="dosis" className="font-medium">
            Dosis indicada
          </label>
          <div className="mt-1.5 flex gap-2">
            <input id="dosis" inputMode="decimal" value={dosis} onChange={(e) => setDosis(e.target.value)} placeholder="250" className={cn(campo, "mt-0 flex-1")} />
            <select aria-label="Unidad de la dosis" value={unidadDosis} onChange={(e) => setUnidadDosis(e.target.value as "mg" | "mcg")} className="h-10 rounded-xl border bg-surface px-2 text-sm">
              <option value="mcg">mcg</option>
              <option value="mg">mg</option>
            </select>
          </div>
          <span className="mt-1 block text-xs text-muted-foreground">1 mg = 1,000 mcg.</span>
        </div>
        <label className="block text-sm">
          <span className="font-medium">Jeringa</span>
          <select value={jeringa} onChange={(e) => setJeringa(e.target.value)} className={campo}>
            {JERINGAS.map((x) => (
              <option key={x.id} value={x.id}>
                {x.nombre}
              </option>
            ))}
          </select>
          <span className="mt-1 block text-xs text-muted-foreground">De insulina: cada unidad es 0.01 mL.</span>
        </label>
      </div>

      <dl className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-live="polite">
        <Resultado etiqueta="Concentración" valor={concentracion === null ? "—" : `${formatoNumero(concentracion, 2)} mg/mL`} nota={concentracion === null ? undefined : `${formatoNumero(concentracion * 1000, 0)} mcg por mL`} />
        <Resultado etiqueta="Volumen por dosis" valor={volumen === null ? "—" : `${formatoNumero(volumen, 3)} mL`} />
        <Resultado etiqueta="Marca de la jeringa" valor={unidades === null ? "—" : `${formatoNumero(unidades, 1)} U`} destacado />
        <Resultado etiqueta="Dosis por frasco" valor={dosisPorFrasco === null ? "—" : String(dosisPorFrasco)} />
      </dl>

      {unidades !== null && !excede && (
        <figure className="mt-5">
          <div className="relative h-8 overflow-hidden rounded-full border bg-surface" role="img" aria-label={`Cargar hasta ${formatoNumero(unidades, 1)} de ${j.unidades} unidades`}>
            <div className="absolute inset-y-0 left-0 bg-primary/25" style={{ width: `${(unidades / j.unidades) * 100}%` }} />
            <div className="absolute inset-y-0 w-0.5 bg-primary" style={{ left: `${(unidades / j.unidades) * 100}%` }} />
            {Array.from({ length: 6 }, (_, i) => (
              <span key={i} className="absolute top-0 h-2 w-px bg-border" style={{ left: `${(i / 5) * 100}%` }} aria-hidden />
            ))}
          </div>
          <figcaption className="mt-1 flex justify-between text-[11px] text-muted-foreground tabular-nums" aria-hidden>
            {Array.from({ length: 6 }, (_, i) => (
              <span key={i}>{Math.round((i / 5) * j.unidades)}</span>
            ))}
          </figcaption>
        </figure>
      )}

      {(excede || muyPequena) && (
        <p role="alert" className="mt-4 flex items-start gap-2 text-sm text-warn">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          {excede
            ? `Esa dosis no cabe en una jeringa de ${j.unidades} U. Agrega menos agua al frasco (queda más concentrado) o usa una jeringa más grande.`
            : "Menos de 2 unidades es muy difícil de medir con precisión. Agrega más agua al frasco para que la dosis ocupe más unidades."}
        </p>
      )}

      <p className="mt-5 text-xs leading-relaxed text-muted-foreground">
        Verifica el cálculo dos veces antes de cargar la jeringa; la FDA ha reportado sobredosis por confundir miligramos con unidades. Los medicamentos
        aprobados (semaglutida, tirzepatida, liraglutida) vienen listos en pluma y no se reconstituyen: si alguien te vende uno en polvo, no es el
        producto de farmacia.
      </p>
    </Card>
  );
}

function Resultado({ etiqueta, valor, nota, destacado }: { etiqueta: string; valor: string; nota?: string; destacado?: boolean }) {
  return (
    <div className={cn("rounded-xl p-4", destacado ? "bg-sidebar text-white" : "bg-muted/60")}>
      <dt className={cn("text-xs font-medium", destacado ? "text-white/70" : "text-muted-foreground")}>{etiqueta}</dt>
      <dd className="mt-1 font-heading text-2xl font-medium tabular-nums">{valor}</dd>
      {nota && <dd className={cn("mt-0.5 text-xs", destacado ? "text-white/70" : "text-muted-foreground")}>{nota}</dd>}
    </div>
  );
}
