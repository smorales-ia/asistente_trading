import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

/** Mensaje canónico de error al usuario (skill reglas-proyecto §Mensajes): nunca el detalle técnico. */
export const MENSAJE_ERROR = 'No pudimos completar la acción. Intenta nuevamente en unos segundos.'

/** Une clases de Tailwind sin duplicados (convención de shadcn/ui). */
export function cn(...entradas: ClassValue[]): string {
  return twMerge(clsx(entradas))
}
