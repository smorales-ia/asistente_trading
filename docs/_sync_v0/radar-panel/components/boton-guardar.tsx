import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'

type BotonGuardarProps = React.ComponentProps<typeof Button> & {
  guardando: boolean
  textoGuardando: string
}

/** Regla D: deshabilitado mientras guarda, con spinner y texto en gerundio. */
export function BotonGuardar({ guardando, textoGuardando, disabled, children, ...props }: BotonGuardarProps) {
  return (
    <Button {...props} disabled={guardando || disabled} aria-busy={guardando || undefined}>
      {guardando ? (
        <>
          <Loader2 className="animate-spin" aria-hidden="true" />
          {textoGuardando}
        </>
      ) : (
        children
      )}
    </Button>
  )
}
