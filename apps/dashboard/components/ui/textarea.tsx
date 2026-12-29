import type { ComponentProps } from 'react'
import { cn } from '../../lib/utils'

/** Área de texto (shadcn/ui, sin Radix): un `<textarea>` nativo con el estilo de `Input`. */
export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        'w-full rounded-md border border-neutral-300 bg-white px-3 py-2 font-mono text-sm focus-visible:outline-2 focus-visible:outline-acento',
        props.disabled && 'cursor-not-allowed opacity-60',
        className,
      )}
      {...props}
    />
  )
}
