import { type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useBranding } from '@/lib/branding'

/** Marco de las páginas sueltas sin sesión: la marca arriba y el contenido centrado. */
export function PaginaPublica({ children }: { children: ReactNode }) {
  const branding = useBranding()
  return (
    <div className="min-h-dvh bg-background">
      <header className="flex h-16 items-center border-b border-slate-200 bg-white px-4 sm:px-8">
        <img src={branding.logoUrl} alt={branding.appName} className="h-7 w-auto object-contain" />
      </header>
      <main className="mx-auto max-w-xl px-4 py-10">{children}</main>
    </div>
  )
}

/** Un enlace vencido o que no existe: qué pasó y por dónde seguir. */
export function EnlaceNoDisponible({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <PaginaPublica>
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-7 text-center">
        <h1 className="text-xl font-bold text-slate-900">{titulo}</h1>
        <div className="text-sm text-slate-600">{children}</div>
        <Link to="/" className="inline-block text-sm font-bold text-brand hover:underline">
          Ir a la página principal
        </Link>
      </div>
    </PaginaPublica>
  )
}
