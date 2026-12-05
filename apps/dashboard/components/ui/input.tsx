import type { ComponentProps } from 'react'
import { cn } from '../../lib/utils'

/** Campo de texto (shadcn/ui, sin Radix): un `<input>` nativo. */
export function Input({ className, ...props }: ComponentProps<'input'>) {
  return (
    <input
      data-slot="input"
      className={cn(
        'h-9 w-full rounded-md border border-neutral-300 bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-acento',
        props.disabled && 'cursor-not-allowed opacity-60',
        className,
      )}
      {...props}
    />
  )
}
