"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Boxes, ClipboardList, Contact, Crown, Landmark, ListChecks, Megaphone, Package, Receipt, Scale, ShieldAlert, ShoppingCart, Smartphone, Sparkles, Stethoscope, TrendingUp, Truck, UserPlus, Users } from "lucide-react";
import { BotonCerrarSesion } from "@/components/cerrar-sesion";
import { BotonLink, Card } from "@/components/kit";
import { useRol, type RolEquipo } from "@/lib/clinica";
import { cn } from "@/lib/utils";
import logoLight from "../../public/logo-light.png";

type Item = { href: string; label: string; icon: typeof Users; roles: RolEquipo[] };
// Módulos del sistema de gestión y qué roles los ven (Dirección ve todo).
const SECCIONES: { titulo: string; items: Item[] }[] = [
  { titulo: "Dirección", items: [
    { href: "/admin/indicadores", label: "Indicadores", icon: BarChart3, roles: [] },
    { href: "/admin/equipo", label: "Equipo", icon: Users, roles: [] },
  ] },
  { titulo: "Marketing", items: [
    { href: "/admin/marketing", label: "Campañas", icon: Megaphone, roles: ["marketing"] },
    { href: "/admin/marketing/estudio", label: "Estudio creativo", icon: Sparkles, roles: ["marketing"] },
    { href: "/admin/marketing/resultados", label: "Resultados", icon: TrendingUp, roles: ["marketing"] },
    { href: "/admin/marketing/legal", label: "Datos legales", icon: Scale, roles: ["marketing"] },
  ] },
  { titulo: "Comercial", items: [
    { href: "/admin/crm", label: "CRM", icon: Contact, roles: ["ventas"] },
    { href: "/admin/crm/tareas", label: "Tareas", icon: ListChecks, roles: ["ventas"] },
    { href: "/admin", label: "Solicitudes de médicos", icon: UserPlus, roles: ["ventas"] },
    { href: "/admin/pacientes", label: "Solicitudes de pacientes", icon: ClipboardList, roles: ["ventas"] },
    { href: "/admin/medicos", label: "Médicos de la red", icon: Stethoscope, roles: ["ventas"] },
    { href: "/admin/membresias", label: "Membresías", icon: Crown, roles: ["ventas", "contabilidad"] },
  ] },
  { titulo: "Operación", items: [
    { href: "/admin/pedidos", label: "Pedidos", icon: Receipt, roles: ["ventas", "almacen", "contabilidad"] },
    { href: "/admin/productos", label: "Productos", icon: Package, roles: ["almacen"] },
    { href: "/admin/inventario", label: "Inventario", icon: Boxes, roles: ["almacen", "contabilidad"] },
    { href: "/admin/compras", label: "Compras y proveedores", icon: ShoppingCart, roles: ["almacen", "contabilidad"] },
    { href: "/admin/tienda", label: "Envíos", icon: Truck, roles: ["almacen"] },
  ] },
  { titulo: "Finanzas", items: [
    { href: "/admin/finanzas", label: "Estado de resultados y gastos", icon: Landmark, roles: ["contabilidad"] },
  ] },
];
const puedeVer = (rol: RolEquipo | null, item: Item) => rol === "direccion" || (!!rol && item.roles.includes(rol));
/** Primera pantalla a la que puede entrar cada rol. */
export const inicioDeRol = (rol: RolEquipo | null) => SECCIONES.flatMap((s) => s.items).find((i) => puedeVer(rol, i))?.href ?? "/inicio";

/** Marco del panel de administración; solo para cuentas administradoras. */
export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const rol = useRol();

  if (!rol.cargado)
    return (
      <div className="grid min-h-dvh place-items-center" role="status" aria-label="Cargando">
        <span className="h-8 w-40 animate-pulse rounded-lg bg-muted" />
      </div>
    );

  const secciones = SECCIONES.map((s) => ({ ...s, items: s.items.filter((i) => puedeVer(rol.equipo, i)) })).filter((s) => s.items.length);
  const items = secciones.flatMap((s) => s.items);
  // La sección más específica gana (p. ej. /admin/crm/tareas sobre /admin/crm).
  const actual = items
    .filter((i) => (i.href === "/admin" ? pathname === "/admin" : pathname === i.href || pathname.startsWith(`${i.href}/`)))
    .sort((a, b) => b.href.length - a.href.length)[0];

  if (!rol.equipo || !actual)
    return (
      <div className="mx-auto grid min-h-dvh max-w-lg place-items-center px-5">
        <Card className="text-center">
          <ShieldAlert className="mx-auto size-8 text-primary" aria-hidden />
          <h1 className="mt-4 font-heading text-2xl font-medium">{rol.equipo ? "Este módulo no corresponde a tu rol" : "Acceso solo para el equipo EleviaMD"}</h1>
          <BotonLink href={rol.equipo ? inicioDeRol(rol.equipo) : "/inicio"} variant="secondary" className="mt-6">
            {rol.equipo ? "Ir a mis módulos" : "Ir a mi app"}
          </BotonLink>
        </Card>
      </div>
    );

  return (
    <div className="min-h-dvh md:flex">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col bg-sidebar px-4 py-6 text-sidebar-foreground md:flex">
        <Link href={inicioDeRol(rol.equipo)} className="px-3" aria-label="Gestión EleviaMD">
          <Image src={logoLight} alt="EleviaMD" priority className="h-6 w-auto" />
        </Link>
        <p className="mt-2 px-3 text-[11px] font-semibold tracking-[0.2em] text-sidebar-accent uppercase">Gestión</p>
        <nav className="mt-8 flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto" aria-label="Gestión">
          {secciones.map((s) => (
            <div key={s.titulo} className="mb-4">
              <p className="mb-1 px-3 text-[10px] font-semibold tracking-[0.18em] text-sidebar-foreground/50 uppercase">{s.titulo}</p>
          {s.items.map(({ href, label, icon: Icon }) => {
            const a = actual?.href === href;
            return (
              <Link
                key={href}
                href={href}
                aria-current={a ? "page" : undefined}
                className={cn("relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors", a ? "bg-white/[0.07] text-white" : "hover:bg-white/[0.04] hover:text-white")}
              >
                {a && <span className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-sidebar-accent" aria-hidden />}
                <Icon className={cn("size-[18px]", a && "text-sidebar-accent")} aria-hidden />
                {label}
              </Link>
            );
          })}
            </div>
          ))}
        </nav>
        <div className="mt-4 shrink-0 space-y-1 border-t border-white/10 pt-5">
          {rol.medico && (
            <Link href="/medico" className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm hover:text-white">
              <Stethoscope className="size-[18px]" aria-hidden /> Portal médico
            </Link>
          )}
          <Link href="/inicio" className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm hover:text-white">
            <Smartphone className="size-[18px]" aria-hidden /> Mi app de paciente
          </Link>
          <div className="pt-2">
            <BotonCerrarSesion />
          </div>
        </div>
      </aside>

      <header className="sticky top-0 z-20 flex items-center gap-3 bg-sidebar px-5 py-3.5 md:hidden">
        <Link href={inicioDeRol(rol.equipo)} className="shrink-0" aria-label="Gestión EleviaMD">
          <Image src={logoLight} alt="EleviaMD" priority className="h-5 w-auto" />
        </Link>
        {/* Los módulos se desplazan de lado; cerrar sesión queda siempre fijo a la derecha. */}
        <nav className="ml-auto flex min-w-0 gap-1 overflow-x-auto [scrollbar-width:none]" aria-label="Gestión">
          {items.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              aria-label={label}
              aria-current={actual?.href === href ? "page" : undefined}
              className={cn("grid size-9 shrink-0 place-items-center rounded-full ring-1", actual?.href === href ? "bg-sidebar-accent/20 text-sidebar-accent ring-sidebar-accent/50" : "bg-white/5 text-white ring-white/15")}
            >
              <Icon className="size-[18px]" aria-hidden />
            </Link>
          ))}
        </nav>
        <div className="shrink-0">
          <BotonCerrarSesion variante="icono" />
        </div>
      </header>

      <main className="mx-auto w-full min-w-0 max-w-6xl flex-1 animate-entrada px-5 pt-8 pb-16 md:px-10 md:pt-14" key={pathname}>
        {children}
      </main>
    </div>
  );
}
