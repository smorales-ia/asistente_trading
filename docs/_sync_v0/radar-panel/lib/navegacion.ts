import {
  BookOpenText,
  ChartColumn,
  ClipboardCheck,
  Combine,
  Database,
  HeartPulse,
  History,
  Layers,
  Radar,
  SlidersHorizontal,
  type LucideIcon,
} from 'lucide-react'

export type ItemNav = { titulo: string; href: string; icono: LucideIcon }

export const NAV_RADAR: ItemNav[] = [
  { titulo: 'Señales', href: '/radar', icono: Radar },
  { titulo: 'Posiciones', href: '/radar/posiciones', icono: Layers },
  { titulo: 'Journal', href: '/radar/journal', icono: BookOpenText },
  { titulo: 'Métricas', href: '/radar/metricas', icono: ChartColumn },
  { titulo: 'Sistema', href: '/radar/sistema', icono: HeartPulse },
  { titulo: 'Parámetros', href: '/radar/parametros', icono: SlidersHorizontal },
]

export const NAV_BACKTEST: ItemNav[] = [
  { titulo: 'Corridas', href: '/backtest', icono: History },
  { titulo: 'Combinaciones', href: '/backtest/combinaciones', icono: Combine },
  { titulo: 'Pre-registro', href: '/backtest/preregistro', icono: ClipboardCheck },
  { titulo: 'Datos', href: '/backtest/datos', icono: Database },
]

export function esRutaActiva(pathname: string, href: string) {
  if (href === '/backtest') return pathname === href || pathname.startsWith('/backtest/corridas/')
  return pathname === href
}
