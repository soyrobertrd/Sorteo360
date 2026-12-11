import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useBranding } from '@/lib/branding'
import { MenuMovil } from './MenuMovil'

/** Las páginas anónimas con formulario: el contexto en la franja oscura y el formulario al lado. */
export function PantallaPartida({
  contexto,
  children,
}: {
  contexto: ReactNode
  children: ReactNode
}) {
  const { logoDarkUrl, organizationName } = useBranding()
  return (
    <div className="min-h-dvh bg-background text-foreground lg:grid lg:grid-cols-[2fr_3fr]">
      <header className="flex flex-col justify-between gap-8 bg-brand-night px-6 py-8 text-white lg:px-14">
        <div className="flex items-center justify-between gap-4">
          <Link to="/" aria-label="Página principal">
            <img src={logoDarkUrl} alt={organizationName} className="h-9 w-auto" />
          </Link>
          <MenuMovil />
        </div>
        <div>{contexto}</div>
        <span aria-hidden className="hidden lg:block" />
      </header>
      <main className="flex items-center justify-center px-4 py-10 sm:px-8">{children}</main>
    </div>
  )
}
