import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { Toaster } from '../components/ui/sonner'
import './globals.css'

export const metadata: Metadata = {
  title: 'Radar de Oportunidades',
  description: 'Consola de Backtest del Radar (IF-01).',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <body className="min-h-screen antialiased">
        {children}
        <Toaster />
      </body>
    </html>
  )
}
