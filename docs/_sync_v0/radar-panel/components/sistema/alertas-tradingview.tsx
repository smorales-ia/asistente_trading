import { Semaforo, type NivelSemaforo } from '@/components/semaforo'
import type { AlertaEvaluada, EstadoAlerta } from '@/lib/sistema'
import { cn } from '@/lib/utils'

const estadoVisual: Record<EstadoAlerta, { nivel: NivelSemaforo; texto: (a: AlertaEvaluada) => string }> = {
  sana: { nivel: 'senal', texto: () => 'Sana' },
  sin_latido: { nivel: 'sistema', texto: () => 'Sin latido hoy' },
  por_expirar: {
    nivel: 'atencion',
    texto: (a) => `Por expirar · ${a.dias_para_vencer} ${a.dias_para_vencer === 1 ? 'día' : 'días'}`,
  },
  expirada: { nivel: 'sistema', texto: () => 'Expirada' },
}

export function AlertasTradingView({ alertas }: { alertas: AlertaEvaluada[] }) {
  const sanas = alertas.filter((a) => a.estado === 'sana').length
  return (
    <section id="alertas" aria-labelledby="titulo-alertas" className="flex scroll-mt-20 flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 id="titulo-alertas" className="text-base font-semibold">
          Alertas de TradingView
        </h2>
        <p className="text-sm text-muted-foreground">{`${sanas} de ${alertas.length} sanas`}</p>
      </div>
      <div className="overflow-x-auto rounded-xl border bg-card">
        <table className="w-full min-w-[520px] text-sm">
          <thead>
            <tr className="border-b text-left text-xs font-medium text-muted-foreground">
              <th scope="col" className="px-4 py-2.5 font-medium">Activo</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Último latido</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Vence el</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Estado</th>
            </tr>
          </thead>
          <tbody>
            {alertas.map((a) => {
              const visual = estadoVisual[a.estado]
              const enRojo = visual.nivel === 'sistema'
              return (
                <tr key={a.activo} className={cn('border-b last:border-0', enRojo && 'bg-sistema/5')}>
                  <th scope="row" className="px-4 py-3 text-left font-semibold">{a.activo}</th>
                  <td className={cn('px-4 py-3 tabular-nums', a.estado === 'sin_latido' && 'font-medium text-sistema-texto')}>
                    {a.latido_texto}
                  </td>
                  <td className={cn('px-4 py-3 tabular-nums', a.estado !== 'sana' && a.estado !== 'sin_latido' && 'font-medium', a.estado === 'por_expirar' && 'text-atencion-texto', a.estado === 'expirada' && 'text-sistema-texto')}>
                    {a.vence_texto}
                  </td>
                  <td className="px-4 py-3">
                    <Semaforo nivel={visual.nivel} pulsante={enRojo}>
                      {visual.texto(a)}
                    </Semaforo>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}
