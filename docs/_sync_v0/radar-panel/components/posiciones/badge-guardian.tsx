import { ShieldAlert, ShieldCheck, ShieldMinus } from 'lucide-react'
import { cn } from '@/lib/utils'
import { reglasGuardian, type ReglaGuardian } from '@/lib/guardian'

export function BadgeGuardian({ regla, className }: { regla: ReglaGuardian; className?: string }) {
  const { texto, aviso } = reglasGuardian[regla]
  const Icono = aviso ? ShieldAlert : regla === 'be' ? ShieldCheck : ShieldMinus
  return (
    <span
      className={cn(
        'inline-flex h-6 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2 text-xs font-medium',
        aviso ? 'border-atencion/40 bg-atencion/10 text-atencion-texto' : 'border-border bg-muted text-muted-foreground',
        className,
      )}
    >
      <Icono className="size-3.5" aria-hidden="true" />
      {texto}
    </span>
  )
}
