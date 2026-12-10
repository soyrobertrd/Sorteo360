import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { SaltarAlContenido } from '@/components/ui/SaltarAlContenido'
import { PAGINAS_SORTEO, rutaSorteo } from './sorteosData'

/** Clases de los botones de llamada a la acción de las páginas públicas (las del landing). */
export const ctaPrimario =
  'inline-flex items-center justify-center rounded-xl bg-brand px-6 py-3 font-bold text-(--brand-primary-contrast) shadow-sm transition-all hover:bg-brand-deep hover:shadow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand'
export const ctaSecundario =
  'inline-flex items-center justify-center rounded-xl border border-border bg-card px-6 py-3 font-bold shadow-xs transition-all hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand'

const enlace =
  'rounded-sm transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand'

/** El marco de las páginas públicas de captación: anónimo, con el mismo enlazado interno en cabecera y pie. */
export function SitioLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <SaltarAlContenido destino="contenido-principal" />
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link to="/" aria-label="Sorteo360, página principal">
            <img
              src="/Sorteo360-logos/SVG/sorteo360-logo-horizontal-color-claro.svg"
              alt="Sorteo360"
              width={160}
              height={36}
              className="h-9 w-auto dark:hidden"
            />
            <img
              src="/Sorteo360-logos/SVG/sorteo360-logo-horizontal-color-oscuro.svg"
              alt="Sorteo360"
              width={160}
              height={36}
              className="hidden h-9 w-auto dark:block"
            />
          </Link>
          <nav aria-label="Principal" className="flex items-center gap-4 text-sm font-medium">
            <Link to="/sorteos" className={`hidden text-muted-foreground sm:inline ${enlace}`}>
              Sorteos por tipo de evento
            </Link>
            <Link to="/sorteo-gratis" className={`text-muted-foreground ${enlace}`}>
              Sorteo gratis
            </Link>
            <Link to="/app" className={`font-bold ${enlace}`}>
              Entrar
            </Link>
          </nav>
        </div>
      </header>
      <main id="contenido-principal" className="mx-auto max-w-5xl px-4 py-10 sm:px-6 md:py-14">
        {children}
      </main>
      <footer className="border-t border-border">
        <div className="mx-auto grid max-w-5xl gap-8 px-4 py-8 text-sm text-muted-foreground sm:px-6 md:grid-cols-3">
          <div>
            <p className="font-bold text-foreground">Sorteos por tipo de evento</p>
            <ul className="mt-2 space-y-1">
              {PAGINAS_SORTEO.filter((p) => p.grupo === 'tipo').map((p) => (
                <li key={p.slug}>
                  <Link to={rutaSorteo(p.slug)} className={enlace}>
                    {p.nombre}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="font-bold text-foreground">Formatos de sorteo</p>
            <ul className="mt-2 space-y-1">
              {PAGINAS_SORTEO.filter((p) => p.grupo === 'formato').map((p) => (
                <li key={p.slug}>
                  <Link to={rutaSorteo(p.slug)} className={enlace}>
                    {p.nombre}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="font-bold text-foreground">Sorteo360</p>
            <ul className="mt-2 space-y-1">
              <li>
                <Link to="/sorteo-gratis" className={enlace}>
                  Sorteo gratis online
                </Link>
              </li>
              <li>
                <Link to="/?demo=1" className={enlace}>
                  Solicitar una demo
                </Link>
              </li>
              <li>
                <Link to="/terminos" className={enlace}>
                  Términos de uso
                </Link>
              </li>
              <li>
                <Link to="/privacidad" className={enlace}>
                  Privacidad
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </footer>
    </div>
  )
}
