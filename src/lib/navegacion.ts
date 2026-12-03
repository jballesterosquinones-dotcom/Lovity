import {
  Camera,
  PersonStanding,
  ChartNoAxesColumnIncreasing,
  ClipboardList,
  Droplet,
  FlaskConical,
  Crown,
  HeartHandshake,
  Video,
  House,
  ShoppingBag,
  Stethoscope,
  Syringe,
  Target,
  TrendingUp,
  UserRound,
  type LucideIcon,
} from "lucide-react";

/**
 * `corto`: etiqueta para la barra inferior del celular, donde hay menos espacio.
 * `soloEscritorio`: no va en la barra del celular (ahí se llega desde el encabezado).
 */
export type NavItem = { href: string; label: string; icon: LucideIcon; corto?: string; soloEscritorio?: boolean };

export const NAV_ITEMS: NavItem[] = [
  { href: "/inicio", label: "Inicio", icon: House },
  { href: "/resultados", label: "Resultados", icon: FlaskConical },
  { href: "/plan", label: "Mi plan", icon: Target },
  { href: "/diabetes", label: "Control de diabetes", icon: Droplet, soloEscritorio: true },
  { href: "/composicion", label: "Composición corporal", icon: PersonStanding, soloEscritorio: true },
  { href: "/comida", label: "Analizar comida", icon: Camera, soloEscritorio: true },
  { href: "/progreso", label: "Mi progreso", icon: ChartNoAxesColumnIncreasing, corto: "Progreso" },
  { href: "/evolucion", label: "Mi evolución", icon: TrendingUp, soloEscritorio: true },
  { href: "/peptidos", label: "Péptidos", icon: Syringe },
  { href: "/especialistas", label: "Especialistas", icon: Stethoscope },
  { href: "/mi-medico", label: "Mi especialista", icon: HeartHandshake, soloEscritorio: true },
  { href: "/historia-clinica", label: "Historia clínica", icon: ClipboardList, soloEscritorio: true },
  { href: "/consultas", label: "Consultas", icon: Video, soloEscritorio: true },
  { href: "/membresia", label: "Membresía", icon: Crown, soloEscritorio: true },
  { href: "/marketplace", label: "Marketplace", icon: ShoppingBag, soloEscritorio: true },
  { href: "/perfil", label: "Perfil", icon: UserRound, soloEscritorio: true },
];
