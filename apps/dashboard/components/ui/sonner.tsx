'use client'

import { Toaster as Sonner, type ToasterProps } from 'sonner'

/** Avisos con sonner (Spec §8.1: resultado por toast). Sin `next-themes`: tema claro fijo. */
export function Toaster(props: ToasterProps) {
  return <Sonner theme="light" position="top-right" richColors {...props} />
}
