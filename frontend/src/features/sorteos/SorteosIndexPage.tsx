import { Link } from 'react-router-dom'
import { useSeo } from '@/lib/seo'
import { ctaClaro, LlamadaDemo, SitioLayout } from './SitioLayout'
import { PAGINAS_SORTEO, rutaSorteo } from './sorteosData'

const GRUPOS = [
  ['tipo', 'Por tipo de evento'],
  ['formato', 'Por formato en pantalla'],
] as const

/** `/sorteos`: el índice de las páginas programáticas, para que se rastreen y para quien llega buscando. */
export function SorteosIndexPage() {
  useSeo({
    title: 'Sorteos para eventos: por tipo de evento y formato · Sorteo360',
    description:
      'Cómo hacer el sorteo de tu fiesta de empresa, congreso, feria o lanzamiento, y qué formato en pantalla elegir: ruleta, bombo, nombres pasando o tablero.',
    path: '/sorteos',
  })
  return (
    <SitioLayout
      portada={
        <div className="mx-auto max-w-6xl px-4 pt-8 pb-14 sm:px-6">
          <h1 className="text-3xl font-black tracking-tight text-balance sm:text-5xl">
            Sorteos para eventos
          </h1>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-white/80">
            Guías para sortear en cada tipo de evento y para elegir cómo se ve el sorteo en la
            pantalla grande.
          </p>
        </div>
      }
    >
      <div className="mx-auto max-w-6xl space-y-14 px-4 py-14 sm:px-6">
        {GRUPOS.map(([grupo, titulo]) => (
          <section key={grupo}>
            <h2 className="text-3xl font-black tracking-tight">{titulo}</h2>
            <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {PAGINAS_SORTEO.filter((p) => p.grupo === grupo).map((p) => (
                <li key={p.slug}>
                  <Link
                    to={rutaSorteo(p.slug)}
                    className="flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card transition hover:border-brand/40 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                  >
                    <span aria-hidden className="h-20 bg-linear-to-br from-brand-night to-brand" />
                    <span className="flex flex-1 flex-col p-5">
                      <span className="text-lg font-black tracking-tight">{p.titulo}</span>
                      <span className="mt-2 flex-1 text-sm text-muted-foreground">
                        {p.descripcion}
                      </span>
                      <span
                        aria-hidden
                        className="mt-4 text-sm font-bold text-brand dark:text-brand-accent"
                      >
                        Leer la guía →
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <LlamadaDemo
        accion={
          <Link to="/?demo=1" className={ctaClaro}>
            Solicitar una demo
          </Link>
        }
      />
    </SitioLayout>
  )
}
