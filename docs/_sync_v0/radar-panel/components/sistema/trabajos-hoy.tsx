import { Semaforo, type NivelSemaforo } from '@/components/semaforo'
import { formatoHora } from '@/lib/formato'
import { DESCRIPCION_TRABAJO, NOMBRE_TRABAJO, type EstadoTrabajo, type TrabajoDelDia } from '@/lib/sistema'
import { cn } from '@/lib/utils'

const estadoVisual: Record<EstadoTrabajo, { nivel: NivelSemaforo; texto: string }> = {
  ok: { nivel: 'senal', texto: 'Ok' },
  error: { nivel: 'sistema', texto: 'Error' },
  omitido: { nivel: 'neutro', texto: 'Omitido' },
}

function formatoSegundos(segundos: number) {
  if (segundos < 60) return `${segundos} s`
  const m = Math.floor(segundos / 60)
  const s = segundos % 60
  return s === 0 ? `${m} min` : `${m} min ${s} s`
}

export function TrabajosHoy({ trabajos }: { trabajos: TrabajoDelDia[] }) {
  return (
    <section id="trabajos" aria-labelledby="titulo-trabajos" className="flex scroll-mt-20 flex-col gap-2">
      <h2 id="titulo-trabajos" className="text-base font-semibold">
        Trabajos de hoy
      </h2>
      <ul className="flex flex-col divide-y rounded-xl border bg-card">
        {trabajos.map((t) => {
          const visual = estadoVisual[t.estado]
          return (
            <li
              key={t.nombre}
              className={cn('flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3', t.estado === 'error' && 'bg-sistema/5')}
            >
              <div className="flex min-w-40 flex-1 flex-col">
                <span className="text-sm font-semibold">{NOMBRE_TRABAJO[t.nombre]}</span>
                <span className="text-xs text-muted-foreground">{t.detalle ?? DESCRIPCION_TRABAJO[t.nombre]}</span>
              </div>
              <dl className="flex items-center gap-4 text-sm tabular-nums">
                <div className="flex flex-col">
                  <dt className="text-xs text-muted-foreground">Inicio</dt>
                  <dd>{t.inicio ? formatoHora(t.inicio) : '—'}</dd>
                </div>
                <div className="flex w-20 flex-col">
                  <dt className="text-xs text-muted-foreground">Duración</dt>
                  <dd>{t.duracion_s === null ? '—' : formatoSegundos(t.duracion_s)}</dd>
                </div>
              </dl>
              <Semaforo nivel={visual.nivel} className="w-20 justify-end">
                {visual.texto}
              </Semaforo>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
