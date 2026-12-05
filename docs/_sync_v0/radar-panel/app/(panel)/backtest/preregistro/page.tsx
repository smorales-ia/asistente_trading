import Link from 'next/link'
import { CircleCheck, CircleDashed, GitMerge, Lock } from 'lucide-react'
import { BotonCopiar } from '@/components/backtest/boton-copiar'
import { formatoFecha, formatoHora } from '@/lib/formato'
import { PREREGISTRO } from '@/lib/preregistro'

export const metadata = { title: 'Pre-registro · Radar de Oportunidades' }

const DIA_MS = 86_400_000

export default function PreregistroPage() {
  const p = PREREGISTRO
  const oos = p.fuera_de_muestra
  const diasDespues = Math.round((Date.parse(oos.fecha) - Date.parse(p.firmado)) / DIA_MS)

  return (
    <section aria-labelledby="titulo-preregistro" className="flex flex-col gap-5">
      <div className="flex flex-col gap-0.5">
        <h1 id="titulo-preregistro" className="text-xl font-semibold">
          Pre-registro
        </h1>
        <p className="text-sm text-muted-foreground">Las reglas del backtest, fijadas antes de mirar el fuera de muestra · solo lectura</p>
      </div>

      <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
        <article aria-labelledby="titulo-documento" className="flex min-w-0 flex-col gap-5 rounded-xl border bg-card p-5 lg:flex-1">
          <header className="flex flex-col gap-1 border-b pb-4">
            <h2 id="titulo-documento" className="text-lg font-semibold">
              {p.titulo}
            </h2>
            <p className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
              <Lock className="size-3.5" aria-hidden="true" />
              {`Firmado el ${formatoFecha(p.firmado)}. Este texto no se edita.`}
            </p>
          </header>
          {p.secciones.map((s, i) => (
            <section key={s.titulo} className="flex flex-col gap-2">
              <h3 className="text-sm font-semibold">{`${i + 1}. ${s.titulo}`}</h3>
              {s.parrafos?.map((t) => (
                <p key={t} className="text-sm leading-relaxed text-pretty">
                  {t}
                </p>
              ))}
              {s.lista && (
                <ul className="flex list-disc flex-col gap-1 pl-5 text-sm leading-relaxed marker:text-muted-foreground">
                  {s.lista.map((t) => (
                    <li key={t} className="text-pretty">
                      {t}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </article>

        <aside aria-labelledby="titulo-firma" className="flex flex-col gap-3 lg:sticky lg:top-20 lg:w-80 lg:shrink-0">
          <div className="flex flex-col gap-4 rounded-xl border bg-card p-4">
            <h2 id="titulo-firma" className="text-sm font-semibold">
              Firma
            </h2>
            <dl className="flex flex-col gap-3 text-sm">
              <div className="flex flex-col gap-0.5">
                <dt className="text-xs text-muted-foreground">Hash sha256 del texto</dt>
                <dd className="flex items-start gap-1">
                  <code className="min-w-0 break-all font-mono text-xs leading-relaxed">{p.hash}</code>
                  <BotonCopiar texto={p.hash} etiqueta="el hash del pre-registro" />
                </dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="text-xs text-muted-foreground">Tag de git</dt>
                <dd>
                  <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">{p.tag}</code>
                </dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="text-xs text-muted-foreground">Fecha de firma</dt>
                <dd className="font-medium tabular-nums">{`${formatoFecha(p.firmado)}, ${formatoHora(p.firmado)}`}</dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="text-xs text-muted-foreground">Firmó</dt>
                <dd className="flex flex-col gap-0.5">
                  <span className="font-medium">{p.firmante}</span>
                  <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <GitMerge className="size-3.5" aria-hidden="true" />
                    {`Merge del PR #${p.merge.pr} en ${p.merge.rama} · `}
                    <code className="font-mono" title={p.merge.commit}>
                      {p.merge.commit.slice(0, 7)}
                    </code>
                  </span>
                </dd>
              </div>
            </dl>
          </div>

          <div className="flex flex-col gap-2 rounded-xl border bg-card p-4">
            <h2 className="text-sm font-semibold">Fuera de muestra</h2>
            {oos.corrido ? (
              <>
                <p className="inline-flex items-center gap-1.5 text-sm font-medium text-senal-texto">
                  <CircleCheck className="size-4" aria-hidden="true" />
                  Ya se corrió
                </p>
                <p className="text-sm text-muted-foreground">
                  {`El ${formatoFecha(oos.fecha)}, ${diasDespues} días después de la firma. No se vuelve a correr.`}
                </p>
                <ul className="flex flex-col gap-1 text-sm">
                  {oos.corridas.map((codigo) => (
                    <li key={codigo}>
                      <Link
                        href={`/backtest/corridas/${codigo}`}
                        className="rounded-sm font-mono text-xs font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        {codigo}
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                <CircleDashed className="size-4" aria-hidden="true" />
                Aún no se corre
              </p>
            )}
          </div>
        </aside>
      </div>
    </section>
  )
}
