import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { MenuMovil } from '@/components/ui/MenuMovil'
import { SaltarAlContenido } from '@/components/ui/SaltarAlContenido'
import { PAGINAS_SORTEO, rutaSorteo } from './sorteosData'

/** Clases de los botones de llamada a la acción de las páginas públicas. */
const cta =
  'inline-flex items-center justify-center rounded-full px-6 py-3 font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2'
export const ctaPrimario = `${cta} bg-brand text-(--brand-primary-contrast) shadow-sm hover:bg-brand-deep hover:shadow focus-visible:outline-brand`
export const ctaSecundario = `${cta} border border-border bg-card shadow-xs hover:bg-muted focus-visible:outline-brand`
/** Los mismos botones sobre el fondo oscuro de la cabecera y la portada. */
export const ctaClaro = `${cta} bg-brand-accent text-brand-night hover:bg-white focus-visible:outline-white`
export const ctaContorno = `${cta} border border-white/40 text-white hover:bg-white/10 focus-visible:outline-white`

const enlace =
  'rounded-sm transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-accent'

function Logo() {
  return (
    <img
      src="/Sorteo360-logos/SVG/sorteo360-logo-horizontal-color-oscuro.svg"
      alt="Sorteo360"
      width={160}
      height={36}
      className="h-9 w-auto"
    />
  )
}

/**
 * El marco de las páginas públicas de captación: anónimo, con el mismo enlazado interno en cabecera
 * y pie. La `portada` va sobre la franja oscura; cada sección pone su propio ancho.
 */
export function SitioLayout({ children, portada }: { children: ReactNode; portada: ReactNode }) {
  const { pathname } = useLocation()
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <SaltarAlContenido destino="contenido-principal" />
      <header className="bg-brand-night text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link to="/" aria-label="Sorteo360, página principal" className={enlace}>
            <Logo />
          </Link>
          <nav
            aria-label="Principal"
            className="flex items-center gap-4 text-sm font-medium text-white/80 lg:gap-6"
          >
            <Link to="/#funciones" className={`hidden lg:inline ${enlace}`}>
              Funciones
            </Link>
            <Link to="/#como-funciona" className={`hidden lg:inline ${enlace}`}>
              Cómo funciona
            </Link>
            <Link to="/sorteos" className={`hidden lg:inline ${enlace}`}>
              Eventos y formatos
            </Link>
            <Link to="/sorteo-gratis" className={`hidden lg:inline ${enlace}`}>
              Sorteo gratis
            </Link>
            <Link to="/app" className={`font-bold text-white ${enlace}`}>
              Entrar
            </Link>
            <Link
              to="/?demo=1"
              // En el landing el formulario se abre encima: la página no salta arriba.
              preventScrollReset={pathname === '/'}
              className={`${ctaClaro} px-4 py-2 max-sm:hidden`}
            >
              Solicitar una demo
            </Link>
            <MenuMovil className="text-white" />
          </nav>
        </div>
      </header>
      <main id="contenido-principal">
        <div className="bg-brand-night text-white">{portada}</div>
        {children}
      </main>
      <footer className="bg-brand-night text-sm text-white/75">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-x-4 gap-y-8 px-4 py-12 sm:gap-x-8 sm:px-6 lg:grid-cols-4">
          <div className="col-span-2 space-y-3 sm:col-span-1">
            <Logo />
            <p className="max-w-64">Sorteos en vivo, de la puerta al acta notarial.</p>
            <p>© {new Date().getFullYear()} Sorteo360</p>
          </div>
          <div>
            <p className="font-bold text-white">
              <Link to="/sorteos" className={enlace}>
                Sorteos por tipo de evento
              </Link>
            </p>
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
            <p className="font-bold text-white">Formatos de sorteo</p>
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
            <p className="font-bold text-white">Sorteo360</p>
            <ul className="mt-2 space-y-1">
              {[
                ['/sorteo-gratis', 'Sorteo gratis online'],
                ['/?demo=1', 'Solicitar una demo'],
                ['/terminos', 'Términos de uso'],
                ['/privacidad', 'Privacidad'],
              ].map(([to, texto]) => (
                <li key={to}>
                  <Link to={to} className={enlace}>
                    {texto}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </footer>
    </div>
  )
}

/** Preguntas plegadas, con el título a un lado. */
export function Preguntas({ items }: { items: readonly (readonly [string, string])[] }) {
  return (
    <section id="preguntas" className="scroll-mt-6">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-16 sm:px-6 md:py-20 lg:grid-cols-[1fr_1.6fr]">
        <h2 className="text-3xl font-black tracking-tight">Preguntas frecuentes</h2>
        <div className="divide-y divide-border border-y border-border">
          {items.map(([pregunta, respuesta]) => (
            <details key={pregunta} className="group py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-md font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand [&::-webkit-details-marker]:hidden">
                {pregunta}
                <Plus
                  size={18}
                  aria-hidden
                  className="shrink-0 text-muted-foreground transition-transform group-open:rotate-45 motion-reduce:transition-none"
                />
              </summary>
              <p className="mt-3 max-w-[65ch] text-sm leading-relaxed text-muted-foreground">
                {respuesta}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}

/** El cierre con forma de boleto: la acción va en el talón. */
export function LlamadaDemo({ accion }: { accion: ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 md:pb-20">
      <div className="flex flex-col rounded-2xl bg-brand-deep text-white md:flex-row">
        <div className="flex-1 p-8 md:p-11">
          <h2 className="text-3xl font-black tracking-tight">¿Tienes un evento en puerta?</h2>
          <p className="mt-2 text-white/80">Míralo con tus propias reglas y premios.</p>
        </div>
        <div className="relative flex items-center justify-center border-t-2 border-dashed border-white/30 p-8 md:w-72 md:border-t-0 md:border-l-2">
          <span className="absolute -top-2.5 -left-2.5 hidden size-5 rounded-full bg-background md:block" />
          <span className="absolute -bottom-2.5 -left-2.5 hidden size-5 rounded-full bg-background md:block" />
          {accion}
        </div>
      </div>
    </div>
  )
}

/** Un ejemplo ilustrado, sin datos de ningún cliente: el ganador sale en un boleto. */
export function BoletoGanador() {
  return (
    <div
      role="img"
      aria-label="Ejemplo de un boleto al anunciar un ganador de la tómbola"
      className="mx-auto flex w-full max-w-md -rotate-3 rounded-2xl bg-white text-brand-night motion-reduce:rotate-0 lg:justify-self-end"
    >
      <div className="min-w-0 flex-1 p-6 sm:p-8">
        <p className="inline-block rounded-full border border-brand px-3 py-1 text-xs font-bold text-brand">
          Ronda 2 · Grandes premios
        </p>
        <p className="mt-4 text-3xl font-black sm:text-5xl">María Torres</p>
        <p className="mt-2 text-sm text-brand-deep">Viaje para dos · Departamento de Finanzas</p>
      </div>
      <div className="relative flex w-20 items-center justify-center border-l-2 border-dashed border-brand/30">
        <span className="absolute -top-2.5 -left-2.5 size-5 rounded-full bg-brand-night" />
        <span className="absolute -bottom-2.5 -left-2.5 size-5 rounded-full bg-brand-night" />
        <span className="text-xl font-black tracking-widest [writing-mode:vertical-rl]">
          048213
        </span>
      </div>
    </div>
  )
}
