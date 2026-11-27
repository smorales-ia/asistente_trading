import { formatoFecha } from '@/lib/formato'
import { CAMPOS, GRUPOS, formatoValor, type VersionParametros } from '@/lib/parametros'
import { BadgeEmergencia } from './badge-emergencia'

export function VersionVigente({ version }: { version: VersionParametros }) {
  return (
    <section aria-labelledby="titulo-vigente" className="flex flex-col gap-2">
      <h2 id="titulo-vigente" className="text-base font-semibold">
        Versión vigente
      </h2>
      <div className="flex flex-col gap-4 rounded-xl border bg-card p-4">
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-2xl font-semibold tabular-nums">{`v${version.version}`}</span>
            <span className="text-sm text-muted-foreground">
              {`Publicada el ${formatoFecha(version.publicada_en)} por ${version.autor}`}
            </span>
            {version.emergencia && <BadgeEmergencia />}
          </div>
          <p className="text-sm text-pretty">
            <span className="font-medium">Motivo: </span>
            {version.motivo}
          </p>
        </div>

        <div className="grid gap-x-6 gap-y-4 border-t pt-4 md:grid-cols-2">
          {GRUPOS.map((grupo) => (
            <div key={grupo.id} className="flex flex-col gap-1.5">
              <h3 className="text-sm font-semibold">{grupo.titulo}</h3>
              <dl className="flex flex-col divide-y rounded-lg border">
                {CAMPOS.filter((c) => c.grupo === grupo.id).map((campo) => (
                  <div key={campo.clave} className="flex items-center justify-between gap-4 px-3 py-2 text-sm">
                    <dt className="text-muted-foreground">{campo.etiqueta}</dt>
                    <dd className="shrink-0 font-medium tabular-nums">
                      {formatoValor(campo, version.valores[campo.clave])}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
