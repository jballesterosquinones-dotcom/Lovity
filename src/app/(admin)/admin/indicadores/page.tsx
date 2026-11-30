"use client";

import { useEffect, useState } from "react";
import { Barras, compacto, GraficaLinea, Indicador } from "@/components/graficas";
import { Card, Cargando, PageHeader, SeccionTitulo } from "@/components/kit";
import { cliente } from "@/lib/nube";
import { formatoNumero } from "@/lib/calculos";
import { pesos } from "@/lib/tienda";
import { cn } from "@/lib/utils";

type Uso = {
  visitantes: number;
  usuarios: number;
  nuevos: number;
  sesiones: number;
  vistas: number;
  segundos_promedio: number;
  vistas_por_sesion: number;
  dau: number;
  wau: number;
  mau: number;
  dau_usuarios: number;
  mau_usuarios: number;
  serie: { fecha: string; visitantes: number; usuarios: number }[];
  por_area: { area: string; visitantes: number; vistas: number }[];
  rutas: { ruta: string; vistas: number }[];
  dispositivos: { dispositivo: string; visitantes: number }[];
  referentes: { referente: string; visitantes: number }[];
};
type Negocio = {
  embudo: { paso: string; n: number }[];
  ingresos_periodo: number;
  pedidos_periodo: number;
  ticket_promedio: number;
  clientes: number;
  ltv: number;
  pedidos_por_cliente: number;
  recompra: number;
  pacientes: number;
  medicos_activos: number;
  citas_periodo: number;
};

const PERIODOS = [7, 30, 90] as const;
const AREA: Record<string, string> = { landing: "Landing", app: "App del paciente", medico: "Portal médico", admin: "Gestión", publico: "Acceso y avisos" };
const DISPOSITIVO: Record<string, string> = { movil: "Celular", tableta: "Tableta", escritorio: "Computadora" };
const RUTA: Record<string, string> = {
  "/": "Landing", "/inicio": "Inicio de la app", "/marketplace": "Marketplace", "/marketplace/carrito": "Carrito", "/marketplace/pedidos": "Mis pedidos",
  "/entrar": "Iniciar sesión", "/resultados": "Resultados", "/plan": "Mi plan", "/progreso": "Mi progreso", "/peptidos": "Péptidos", "/longevidad": "Longevidad",
  "/perfil": "Perfil", "/especialistas": "Especialistas", "/mi-medico": "Mi médico", "/consultas": "Consultas", "/medico": "Portal médico: pacientes",
  "/medico/agenda": "Portal médico: agenda", "/privacidad": "Aviso de privacidad", "/plan/ejercicio": "Plan de ejercicio", "/plan/menu": "Menú de la semana",
  "/diabetes": "Control de diabetes", "/composicion": "Composición corporal", "/comida": "Analizar comida", "/membresia": "Membresía",
  "/historia-clinica": "Historia clínica", "/cuenta": "Tu cuenta", "/medico/invitar": "Portal médico: invitar", "/profesionales": "Para especialistas",
  "/resultados/capturar": "Capturar estudio", "/peptidos/conoce": "Conoce los péptidos", "/especialistas/resumen": "Resumen para el especialista",
};
const nombreRuta = (r: string) => RUTA[r] ?? (r.startsWith("/admin") ? "Gestión" : r.startsWith("/medico/pacientes") ? "Portal médico: expediente" : r.startsWith("/consulta/") ? "Videoconsulta" : r);
const duracion = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")} min`;
const porcentaje = (a: number, b: number) => (b ? `${formatoNumero((a / b) * 100, a / b < 0.1 ? 1 : 0)}%` : "—");

/** Tablero de Dirección: uso de la landing y del software, y salud del negocio. */
export default function IndicadoresPage() {
  const [dias, setDias] = useState<(typeof PERIODOS)[number]>(30);
  const [datos, setDatos] = useState<{ dias: number; uso: Uso; negocio: Negocio } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vigente = true;
    void Promise.all([cliente().rpc("metricas_uso", { p_dias: dias }), cliente().rpc("metricas_negocio", { p_dias: dias })]).then(([u, n]) => {
      if (!vigente) return;
      if (u.error || n.error) return setError("No se pudieron cargar los indicadores.");
      setDatos({ dias, uso: u.data as Uso, negocio: n.data as Negocio });
    });
    return () => {
      vigente = false;
    };
  }, [dias]);

  if (error) return <Card className="text-risk">{error}</Card>;
  if (!datos) return <Cargando />;
  const { uso, negocio } = datos;
  const cargando = datos.dias !== dias;
  const embudo = negocio.embudo;

  return (
    <>
      <PageHeader eyebrow="Dirección" title="Indicadores" description="Uso de la landing y del software, y salud del negocio. La medición empezó el 25 de octubre de 2026: los indicadores se llenan conforme llegan visitas.">
        <div className="flex gap-1 rounded-xl bg-muted p-1 text-sm" role="group" aria-label="Periodo">
          {PERIODOS.map((p) => (
            <button key={p} type="button" onClick={() => setDias(p)} className={cn("rounded-lg px-3 py-1.5 font-medium", dias === p ? "bg-card shadow-card" : "text-muted-foreground")}>
              {p} días
            </button>
          ))}
        </div>
      </PageHeader>

      <div className={cn("space-y-10 transition-opacity", cargando && "opacity-50")}>
        <section>
          <SeccionTitulo>Uso de la plataforma</SeccionTitulo>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Indicador etiqueta="Usuarios activos hoy (DAU)" valor={compacto(uso.dau)} nota={`${uso.dau_usuarios} con cuenta`} />
            <Indicador etiqueta="Activos en 7 días (WAU)" valor={compacto(uso.wau)} />
            <Indicador etiqueta="Activos en 30 días (MAU)" valor={compacto(uso.mau)} nota={`${uso.mau_usuarios} con cuenta`} />
            <Indicador etiqueta="Recurrencia (DAU / MAU)" valor={porcentaje(uso.dau, uso.mau)} nota="Qué tanto regresan día a día" />
            <Indicador etiqueta="Tiempo promedio por sesión" valor={duracion(uso.segundos_promedio)} />
            <Indicador etiqueta="Páginas por sesión" valor={String(uso.vistas_por_sesion)} />
            <Indicador etiqueta="Sesiones" valor={compacto(uso.sesiones)} nota={`${compacto(uso.vistas)} páginas vistas`} />
            <Indicador etiqueta="Visitantes nuevos" valor={compacto(uso.nuevos)} nota={`de ${compacto(uso.visitantes)} en el periodo`} />
          </div>
        </section>

        <GraficaLinea titulo="Visitantes por día" subtitulo={`Últimos ${dias} días · hora del centro de México`} unidad="visitantes" datos={uso.serie.map((d) => ({ fecha: d.fecha, valor: d.visitantes }))} />

        <div className="grid gap-6 lg:grid-cols-2">
          <Barras titulo="Páginas más vistas" columna="Vistas" datos={uso.rutas.map((r) => ({ etiqueta: nombreRuta(r.ruta), valor: r.vistas }))} />
          <Barras titulo="Visitantes por sección" columna="Visitantes" datos={uso.por_area.map((a) => ({ etiqueta: AREA[a.area] ?? a.area, valor: a.visitantes, nota: `${a.vistas} páginas vistas` }))} />
          <Barras titulo="Dispositivos" columna="Visitantes" datos={uso.dispositivos.map((d) => ({ etiqueta: DISPOSITIVO[d.dispositivo] ?? d.dispositivo, valor: d.visitantes }))} />
          <Barras titulo="De dónde llegan" subtitulo="Sitio de origen o campaña" columna="Visitantes" datos={uso.referentes.map((r) => ({ etiqueta: r.referente, valor: r.visitantes }))} />
        </div>

        <section>
          <SeccionTitulo>Negocio</SeccionTitulo>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Indicador etiqueta={`Ingresos de la tienda (${dias} días)`} valor={pesos(Number(negocio.ingresos_periodo))} nota={`${negocio.pedidos_periodo} pedidos pagados`} />
            <Indicador etiqueta="Ticket promedio" valor={pesos(Number(negocio.ticket_promedio))} />
            <Indicador etiqueta="Valor de vida del cliente (LTV)" valor={pesos(Number(negocio.ltv))} nota={`${negocio.clientes} clientes · ${negocio.pedidos_por_cliente} pedidos por cliente`} />
            <Indicador etiqueta="Clientes que recompran" valor={`${negocio.recompra}%`} />
            <Indicador etiqueta="Pacientes con perfil" valor={compacto(negocio.pacientes)} />
            <Indicador etiqueta="Médicos activos en la red" valor={compacto(negocio.medicos_activos)} />
            <Indicador etiqueta={`Consultas agendadas (${dias} días)`} valor={compacto(negocio.citas_periodo)} />
            <Indicador etiqueta="Ingreso por usuario activo (ARPU)" valor={pesos(uso.mau ? Number(negocio.ingresos_periodo) / uso.mau : 0)} nota="Ingresos del periodo / MAU" />
          </div>
        </section>

        <Barras
          titulo="Embudo de conversión"
          subtitulo={`De la visita a la compra · últimos ${dias} días`}
          columna="Personas"
          formato={(n) => String(n)}
          datos={embudo.map((p, i) => ({ etiqueta: p.paso, valor: p.n, nota: i ? `${porcentaje(p.n, embudo[i - 1].n)} del paso anterior · ${porcentaje(p.n, embudo[0].n)} del total` : undefined }))}
        />
      </div>
    </>
  );
}
