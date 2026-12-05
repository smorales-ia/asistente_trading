// Vitest del dashboard (skill stack-app §Tests): entorno `node`, JSX automático para los componentes y sin red. Las
// páginas se prueban pintando HTML con `react-dom/server` (sin dependencias de testing nuevas).
import { defineConfig } from 'vitest/config'

export default defineConfig({
  oxc: { jsx: { runtime: 'automatic' } },
  test: {
    environment: 'node',
    include: ['**/*.test.ts', '**/*.test.tsx'],
    exclude: ['node_modules/**', '.next/**'],
  },
})
