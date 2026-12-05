'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Radar } from 'lucide-react'
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from '@/components/ui/sidebar'
import { NAV_BACKTEST, NAV_RADAR, esRutaActiva, type ItemNav } from '@/lib/navegacion'

function GrupoNav({ etiqueta, items, pathname }: { etiqueta: string; items: ItemNav[]; pathname: string }) {
  return (
    <SidebarGroup>
      <SidebarGroupLabel>{etiqueta}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {items.map((item) => {
            const activo = esRutaActiva(pathname, item.href)
            return (
              <SidebarMenuItem key={item.href}>
                <SidebarMenuButton
                  isActive={activo}
                  tooltip={item.titulo}
                  className="data-active:bg-primary data-active:text-primary-foreground data-active:hover:bg-primary-hover data-active:hover:text-primary-foreground"
                  render={<Link href={item.href} aria-current={activo ? 'page' : undefined} />}
                >
                  <item.icono aria-hidden="true" />
                  <span>{item.titulo}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            )
          })}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )
}

export function AppSidebar() {
  const pathname = usePathname()
  return (
    <Sidebar collapsible="icon" aria-label="Navegación principal">
      <SidebarHeader>
        <Link
          href="/radar"
          className="flex h-10 items-center gap-2 rounded-md px-1.5 outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
        >
          <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Radar className="size-4" aria-hidden="true" />
          </span>
          <span className="truncate text-sm font-semibold group-data-[collapsible=icon]:hidden">
            Radar de Oportunidades
          </span>
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <GrupoNav etiqueta="Radar" items={NAV_RADAR} pathname={pathname} />
        <GrupoNav etiqueta="Backtest" items={NAV_BACKTEST} pathname={pathname} />
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  )
}
