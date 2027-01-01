// Menú de la Consola de Backtest (IF-01 · Spec §3.2 · INT-1): las cuatro pantallas de nivel superior; el Detalle de una
// corrida se abre desde sus enlaces. Server Component, sin estado ni eventos (Spec §8.1).
import Link from 'next/link'

/** Pantallas de la consola, con los nombres y las rutas de Spec §3.2. */
const PANTALLAS = [
  { href: '/backtest', rotulo: 'Corridas' },
  { href: '/backtest/combinaciones', rotulo: 'Estrategias y combinaciones' },
  { href: '/backtest/preregistro', rotulo: 'Pre-registro' },
  { href: '/backtest/datos', rotulo: 'Datos' },
] as const

export function NavegacionBacktest() {
  // El enlace a la otra consola (Spec §4.6 INT-1 P5) va fuera del `<nav>`: el menú sigue con sus cuatro pantallas.
  return (
    <div className="border-b border-neutral-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-6 py-3 text-sm">
        <nav aria-label="Consola de Backtest">
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
            {PANTALLAS.map((p) => (
              <li key={p.href}>
                <Link href={p.href} className="font-medium text-neutral-700 hover:text-acento-hover hover:underline">
                  {p.rotulo}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <Link href="/radar" className="text-acento hover:text-acento-hover hover:underline">
          Dashboard del Radar
        </Link>
      </div>
    </div>
  )
}
