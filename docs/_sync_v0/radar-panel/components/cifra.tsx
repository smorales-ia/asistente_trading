import { cn } from '@/lib/utils'
import { formatoNumero } from '@/lib/formato'

type CifraProps = {
  valor: number
  decimales?: number
  signo?: boolean
  sufijo?: '' | ' %' | 'R' | ' USD' | string
  className?: string
}

export function Cifra({ valor, decimales = 1, signo = false, sufijo = '', className }: CifraProps) {
  return (
    <span className={cn('tabular-nums', className)}>
      {formatoNumero(valor, decimales, { signo })}
      {sufijo}
    </span>
  )
}
