// Cliente de Supabase del navegador (RF-32 · Spec §6.1 · skill plataforma-datos): solo para Realtime en Señales. Usa la
// URL y la clave `publishable` que la página le pasa por props (S6); lee bajo RLS con la sesión de las cookies.
import { createBrowserClient } from '@supabase/ssr'
import type { SupabaseClient } from '@supabase/supabase-js'

export type ClienteNavegador = SupabaseClient

export function crearClienteNavegador(url: string, clave: string): ClienteNavegador {
  return createBrowserClient(url, clave)
}
