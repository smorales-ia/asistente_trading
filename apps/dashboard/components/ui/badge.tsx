import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'
import { cn } from '../../lib/utils'

const variantes = cva('inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap', {
  variants: {
    variant: {
      default: 'border-transparent bg-neutral-900 text-white',
      outline: 'border-neutral-300 text-neutral-700',
    },
  },
  defaultVariants: { variant: 'default' },
})

/** Insignia (shadcn/ui, sin Radix). */
export function Badge({ className, variant, ...props }: ComponentProps<'span'> & VariantProps<typeof variantes>) {
  return <span data-slot="badge" className={cn(variantes({ variant }), className)} {...props} />
}
