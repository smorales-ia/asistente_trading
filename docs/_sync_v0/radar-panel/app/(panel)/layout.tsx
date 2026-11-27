import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import { AppSidebar } from '@/components/panel/app-sidebar'
import { BarraSuperior } from '@/components/panel/barra-superior'
import { MenuInferior } from '@/components/panel/menu-inferior'

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset className="min-w-0 bg-background">
        <BarraSuperior />
        <div className="mx-auto w-full max-w-6xl flex-1 px-4 pt-5 pb-24 md:px-6 md:pb-8">{children}</div>
      </SidebarInset>
      <MenuInferior />
    </SidebarProvider>
  )
}
