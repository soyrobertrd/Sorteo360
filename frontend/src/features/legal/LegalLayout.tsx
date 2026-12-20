import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useSeo } from '@/lib/seo'
import { ES_BORRADOR, VIGENTE_DESDE } from './legalDatos'

/** El marco de los textos legales: anónimo, legible y con el enlace al otro texto. */
export function LegalLayout({
  titulo,
  otro,
  children,
}: {
  titulo: string
  otro: { to: string; label: string }
  children: ReactNode
}) {
  const { pathname } = useLocation()
  useSeo({
    title: `${titulo} · Sorteo360`,
    description: `${titulo} de Sorteo360, la plataforma de sorteos en vivo para fiestas y eventos corporativos.`,
    path: pathname,
  })
  // El índice sale de los h2 del propio texto: no hay una segunda lista que se desfase.
  const texto = useRef<HTMLDivElement>(null)
  const [indice, setIndice] = useState<[string, string][]>([])
  useEffect(() => {
    const titulos = [...(texto.current?.querySelectorAll('h2') ?? [])]
    setIndice(
      titulos.map((h, i) => {
        h.id = `apartado-${i + 1}`
        return [h.id, h.textContent ?? '']
      }),
    )
  }, [pathname])
  return (
    <div className="min-h-dvh bg-stone-50 text-foreground dark:bg-background">
      <header>
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-5 sm:px-6">
          <Link to="/" aria-label="Sorteo360, página principal">
            <img
              src="/Sorteo360-logos/SVG/sorteo360-logo-horizontal-color-claro.svg"
              alt="Sorteo360"
              className="h-9 w-auto dark:hidden"
            />
            <img
              src="/Sorteo360-logos/SVG/sorteo360-logo-horizontal-color-oscuro.svg"
              alt="Sorteo360"
              className="hidden h-9 w-auto dark:block"
            />
          </Link>
          <nav
            aria-label="Textos legales"
            className="flex items-center gap-2 text-sm font-semibold"
          >
            <span
              aria-current="page"
              className="rounded-full bg-brand-night px-4 py-1.5 text-white"
            >
              {titulo}
            </span>
            <Link
              to={otro.to}
              className="rounded-full bg-card px-4 py-1.5 text-muted-foreground shadow-sm hover:text-foreground"
            >
              {otro.label}
            </Link>
          </nav>
        </div>
      </header>
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[240px_1fr]">
        <nav aria-label="En esta página" className="hidden self-start lg:sticky lg:top-6 lg:block">
          <p className="mb-3 font-bold">En esta página</p>
          <ul className="space-y-1">
            {indice.map(([id, nombre]) => (
              <li key={id}>
                <a
                  href={`#${id}`}
                  className="block border-l-3 border-border py-1.5 pl-3 text-sm text-muted-foreground hover:border-brand hover:text-foreground"
                >
                  {nombre}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <main className="min-w-0 rounded-3xl bg-card p-6 shadow-sm sm:p-12">
          {ES_BORRADOR && (
            <p className="mb-6 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              Borrador: faltan los datos del titular y la revisión legal antes de publicarlo.
            </p>
          )}
          <h1 className="text-4xl font-bold tracking-tight text-balance">{titulo}</h1>
          <p className="mt-2 text-sm text-muted-foreground">Vigente desde el {VIGENTE_DESDE}.</p>
          <div
            ref={texto}
            className="mt-8 space-y-4 text-[15px] leading-relaxed [&_h2]:mt-10 [&_h2]:scroll-mt-6 [&_h2]:text-xl [&_h2]:font-bold [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1.5"
          >
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}
