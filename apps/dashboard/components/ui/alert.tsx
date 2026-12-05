import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'
import { cn } from '../../lib/utils'

const variantes = cva('relative w-full rounded-lg border px-4 py-3 text-sm', {
  variants: {
    variant: {
      default: 'border-neutral-200 bg-white text-neutral-900',
      destructive: 'border-semaforo-rojo/40 bg-white text-semaforo-rojo',
    },
  },
  defaultVariants: { variant: 'default' },
})

/** Aviso (shadcn/ui, sin Radix). La variante `destructive` es la de los errores (Spec §8.1). */
export function Alert({ className, variant, ...props }: ComponentProps<'div'> & VariantProps<typeof variantes>) {
  return <div role="alert" data-slot="alert" className={cn(variantes({ variant }), className)} {...props} />
}

export function AlertTitle({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="alert-title" className={cn('mb-1 font-medium', className)} {...props} />
}

export function AlertDescription({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="alert-description" className={cn('text-sm', className)} {...props} />
}
