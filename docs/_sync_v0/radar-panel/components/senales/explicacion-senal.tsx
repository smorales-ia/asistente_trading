import { decimalesDePrecio, formatoNumero } from '@/lib/formato'
import type { Senal } from '@/lib/types'

function explicacionPlantilla(s: Senal): string[] {
  const dec = decimalesDePrecio(s.entrada)
  const largo = s.lado === 'largo'
  return [
    `${s.activo} cumple las condiciones de ${s.estrategia} en el gráfico diario.`,
    `La dirección es ${s.lado}: ${largo ? 'se busca que el precio siga subiendo' : 'se busca que el precio siga bajando'}.`,
    `La orden ${largo ? 'buy-stop' : 'sell-stop'} en ${formatoNumero(s.entrada, dec)} solo se activa si el precio llega a ese nivel.`,
    `El stop en ${formatoNumero(s.stop, dec)} limita la pérdida a ${formatoNumero(s.riesgo_real_pct, 2)} % del capital.`,
    `El objetivo en ${formatoNumero(s.objetivo, dec)} está calculado sobre la misma distancia de riesgo.`,
  ]
}

export function ExplicacionSenal({ senal }: { senal: Senal }) {
  const lineas = (senal.explicacion ?? explicacionPlantilla(senal)).slice(0, 5)
  return (
    <section aria-labelledby="titulo-explicacion" className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <h3 id="titulo-explicacion" className="text-sm font-medium">
          Explicación
        </h3>
        <span className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
          Redactado a partir de las cifras; no cambia ningún número
        </span>
      </div>
      <ol className="flex flex-col gap-1 text-sm leading-relaxed text-pretty">
        {lineas.map((linea, i) => (
          <li key={i} className="tabular-nums">
            {linea}
          </li>
        ))}
      </ol>
    </section>
  )
}
