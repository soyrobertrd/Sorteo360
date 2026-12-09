import { Link } from 'react-router-dom'
import { useSeo } from '@/lib/seo'
import { SitioLayout } from './SitioLayout'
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
    <SitioLayout>
      <h1 className="max-w-3xl text-3xl font-black tracking-tight text-balance sm:text-4xl">
        Sorteos para eventos
      </h1>
      <p className="mt-4 max-w-3xl text-lg leading-relaxed text-muted-foreground">
        Guías para sortear en cada tipo de evento y para elegir cómo se ve el sorteo en la pantalla
        grande.
      </p>
      {GRUPOS.map(([grupo, titulo]) => (
        <section key={grupo} className="mt-12">
          <h2 className="text-2xl font-black tracking-tight">{titulo}</h2>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2">
            {PAGINAS_SORTEO.filter((p) => p.grupo === grupo).map((p) => (
              <li key={p.slug}>
                <Link
                  to={rutaSorteo(p.slug)}
                  className="block h-full rounded-lg border border-border p-4 transition-colors hover:border-brand/40"
                >
                  <span className="font-bold">{p.titulo}</span>
                  <span className="mt-1 block text-sm text-muted-foreground">{p.descripcion}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </SitioLayout>
  )
}
