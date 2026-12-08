// Configuración mínima de Next.js para el dashboard del Radar (Spec §2.2 · §8.1): sin imágenes remotas ni
// redirecciones; la sesión la exige cada página con `exigirSesion()` (lib/supabase/servidor.ts).
import type { NextConfig } from 'next'

const config: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
}

export default config
