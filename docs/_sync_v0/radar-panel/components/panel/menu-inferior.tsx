'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { Ellipsis } from 'lucide-react'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { NAV_BACKTEST, NAV_RADAR, esRutaActiva, type ItemNav } from '@/lib/navegacion'
import { cn } from '@/lib/utils'

const PRINCIPALES = NAV_RADAR.slice(0, 4)
const SECUNDARIOS: { etiqueta: string; items: ItemNav[] }[] = [
  { etiqueta: 'Radar', items: NAV_RADAR.slice(4) },
  { etiqueta: 'Backtest', items: NAV_BACKTEST },
]

const claseItem =
  'flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-md py-1.5 text-[11px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring'

export function MenuInferior() {
  const pathname = usePathname()
  const [abierto, setAbierto] = useState(false)
  const secundarioActivo = SECUNDARIOS.some((g) => g.items.some((i) => esRutaActiva(pathname, i.href)))

  return (
    <nav
      aria-label="Navegación principal"
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-card pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="flex items-stretch gap-1 px-2 py-1">
        {PRINCIPALES.map((item) => {
          const activo = esRutaActiva(pathname, item.href)
          return (
            <li key={item.href} className="flex flex-1">
              <Link
                href={item.href}
                aria-current={activo ? 'page' : undefined}
                className={cn(claseItem, activo ? 'text-acento-texto' : 'text-muted-foreground')}
              >
                <item.icono className="size-5" aria-hidden="true" />
                <span className="truncate">{item.titulo}</span>
              </Link>
            </li>
          )
        })}
        <li className="flex flex-1">
          <Sheet open={abierto} onOpenChange={setAbierto}>
            <SheetTrigger
              className={cn(claseItem, secundarioActivo ? 'text-acento-texto' : 'text-muted-foreground')}
            >
              <Ellipsis className="size-5" aria-hidden="true" />
              <span>Más</span>
            </SheetTrigger>
            <SheetContent side="bottom" className="rounded-t-xl pb-[calc(env(safe-area-inset-bottom)+1rem)]">
              <SheetHeader>
                <SheetTitle>Más secciones</SheetTitle>
              </SheetHeader>
              <div className="flex flex-col gap-4 px-4">
                {SECUNDARIOS.map((grupo) => (
                  <div key={grupo.etiqueta} className="flex flex-col gap-1">
                    <p className="text-xs font-medium text-muted-foreground">{grupo.etiqueta}</p>
                    <ul className="flex flex-col gap-1">
                      {grupo.items.map((item) => {
                        const activo = esRutaActiva(pathname, item.href)
                        return (
                          <li key={item.href}>
                            <Link
                              href={item.href}
                              onClick={() => setAbierto(false)}
                              aria-current={activo ? 'page' : undefined}
                              className={cn(
                                'flex h-10 items-center gap-2 rounded-md px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring',
                                activo ? 'bg-primary text-primary-foreground' : 'hover:bg-muted',
                              )}
                            >
                              <item.icono className="size-4" aria-hidden="true" />
                              {item.titulo}
                            </Link>
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            </SheetContent>
          </Sheet>
        </li>
      </ul>
    </nav>
  )
}
