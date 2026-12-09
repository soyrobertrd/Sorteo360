import { Link, useParams } from 'react-router-dom'
import { NotFoundPage } from '@/features/errors/NotFoundPage'
import { useSeo } from '@/lib/seo'
import { config } from '@/lib/config'
import { ctaPrimario, ctaSecundario, SitioLayout } from './SitioLayout'
import { PASOS, PAGINAS_SORTEO, rutaSorteo } from './sorteosData'

/** `/sorteos/:slug`: una página por tipo de evento o formato, armada desde `sorteosData.ts`. */
export function SorteoPaginaPage() {
  const { slug = '' } = useParams()
  const pagina = PAGINAS_SORTEO.find((p) => p.slug === slug)
  const path = rutaSorteo(slug)

  useSeo({
    title: pagina ? `${pagina.titulo} · Sorteo360` : 'Sorteo360',
    description: pagina?.descripcion ?? '',
    path,
    jsonLd: pagina && {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            ['Inicio', '/'],
            ['Sorteos', '/sorteos'],
            [pagina.nombre, path],
          ].map(([name, p], i) => ({
            '@type': 'ListItem',
            position: i + 1,
            name,
            item: config.siteUrl + p,
          })),
        },
        {
          '@type': 'FAQPage',
          mainEntity: pagina.preguntas.map(([q, a]) => ({
            '@type': 'Question',
            name: q,
            acceptedAnswer: { '@type': 'Answer', text: a },
          })),
        },
      ],
    },
  })

  if (!pagina) return <NotFoundPage />
  const relacionadas = PAGINAS_SORTEO.filter((p) => p.slug !== slug)
    .sort((a, b) => Number(b.grupo === pagina.grupo) - Number(a.grupo === pagina.grupo))
    .slice(0, 4)

  return (
    <SitioLayout>
      <nav aria-label="Migas de pan" className="mb-6 text-sm text-muted-foreground">
        <ol className="flex flex-wrap gap-1.5">
          <li>
            <Link to="/" className="hover:text-foreground">
              Inicio
            </Link>
            <span aria-hidden> /</span>
          </li>
          <li>
            <Link to="/sorteos" className="hover:text-foreground">
              Sorteos
            </Link>
            <span aria-hidden> /</span>
          </li>
          <li aria-current="page" className="font-semibold text-foreground">
            {pagina.nombre}
          </li>
        </ol>
      </nav>

      <article>
        <h1 className="max-w-3xl text-3xl font-black tracking-tight text-balance sm:text-4xl">
          {pagina.titulo}
        </h1>
        <p className="mt-5 max-w-3xl text-lg leading-relaxed text-pretty">{pagina.respuesta}</p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link to="/sorteo-gratis" className={ctaPrimario}>
            Hacer un sorteo gratis
          </Link>
          <Link to="/?demo=1" className={ctaSecundario}>
            Solicitar una demo
          </Link>
        </div>

        <h2 className="mt-14 text-2xl font-black tracking-tight">Lo que suele complicarse</h2>
        <ul className="mt-5 grid gap-4 md:grid-cols-3">
          {pagina.retos.map(([titulo, texto]) => (
            <li key={titulo} className="rounded-lg border border-border bg-card p-5">
              <h3 className="font-bold">{titulo}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{texto}</p>
            </li>
          ))}
        </ul>

        <h2 className="mt-14 text-2xl font-black tracking-tight">Cómo se hace con Sorteo360</h2>
        <ol className="mt-5 grid gap-4 sm:grid-cols-2">
          {PASOS.map(([titulo, texto], i) => (
            <li key={titulo} className="rounded-lg border border-border p-5">
              <p className="text-sm font-bold text-brand-deep dark:text-brand-accent">
                Paso {i + 1}
              </p>
              <h3 className="mt-1 font-bold">{titulo}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{texto}</p>
            </li>
          ))}
        </ol>

        <h2 className="mt-14 text-2xl font-black tracking-tight">Preguntas frecuentes</h2>
        <dl className="mt-5 space-y-6">
          {pagina.preguntas.map(([q, a]) => (
            <div key={q}>
              <dt className="font-bold">{q}</dt>
              <dd className="mt-1.5 max-w-3xl leading-relaxed text-muted-foreground">{a}</dd>
            </div>
          ))}
        </dl>
      </article>

      <aside aria-labelledby="mas-sorteos" className="mt-14 border-t border-border pt-8">
        <h2 id="mas-sorteos" className="text-lg font-black">
          También te puede servir
        </h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {relacionadas.map((p) => (
            <li key={p.slug}>
              <Link
                to={rutaSorteo(p.slug)}
                className="block rounded-lg border border-border p-4 transition-colors hover:border-brand/40"
              >
                <span className="font-bold">{p.titulo}</span>
                <span className="mt-1 block text-sm text-muted-foreground">{p.descripcion}</span>
              </Link>
            </li>
          ))}
        </ul>
      </aside>
    </SitioLayout>
  )
}
