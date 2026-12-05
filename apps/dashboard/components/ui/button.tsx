import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'
import { cn } from '../../lib/utils'

const variantes = cva(
  'inline-flex items-center justify-center gap-2 rounded-md text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acento',
  {
    variants: {
      variant: {
        default: 'bg-acento text-white hover:bg-acento-hover',
        outline: 'border border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-100',
      },
      size: {
        default: 'h-9 px-4',
        sm: 'h-8 px-3',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

/** Botón (shadcn/ui, sin primitivos de terceros): un `<button>` nativo con las variantes de la paleta del Radar. El estilo
 *  de deshabilitado va solo cuando lo está (Regla D: en vuelo, `disabled`). */
export function Button({ className, variant, size, type = 'button', ...props }: ComponentProps<'button'> & VariantProps<typeof variantes>) {
  return (
    <button
      data-slot="button"
      type={type}
      className={cn(variantes({ variant, size }), props.disabled && 'pointer-events-none opacity-60', className)}
      {...props}
    />
  )
}
