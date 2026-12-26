// Menú del Dashboard del Radar (IF-02 · Spec §4.3 · §4.4): las seis pantallas de `/radar/**`. Server Component, sin
// estado ni eventos (Spec §8.1). Toques de 44 px para el celular (RNF-10).
import Link from 'next/link'

/** Pantallas del radar, con los nombres y las rutas de Spec §4.3 y §4.4. */
const PANTALLAS = [
  { href: '/radar', rotulo: 'Señales' },
  { href: '/radar/posiciones', rotulo: 'Posiciones' },
  { href: '/radar/journal', rotulo: 'Journal' },
  { href: '/radar/metricas', rotulo: 'Métricas' },
  { href: '/radar/sistema', rotulo: 'Sistema' },
  { href: '/radar/parametros', rotulo: 'Parámetros' },
] as const

export function NavegacionRadar() {
  return (
    <nav aria-label="Dashboard del Radar" className="border-b border-neutral-200 bg-white">
      <ul className="mx-auto flex max-w-7xl flex-wrap gap-x-6 px-4 text-sm sm:px-6">
        {PANTALLAS.map((p) => (
          <li key={p.href}>
            <Link
              href={p.href}
              className="flex min-h-11 items-center font-medium text-neutral-700 hover:text-acento-hover hover:underline"
            >
              {p.rotulo}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
