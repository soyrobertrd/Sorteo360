import { Link, useParams } from 'react-router-dom'
import { NotFoundPage } from '@/features/errors/NotFoundPage'
import { useSeo } from '@/lib/seo'
import { config } from '@/lib/config'
import {
  BoletoGanador,
  ctaClaro,
  ctaContorno,
  LlamadaDemo,
  Preguntas,
  SitioLayout,
} from './SitioLayout'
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
    <SitioLayout
      portada={
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 pt-6 pb-16 sm:px-6 lg:grid-cols-[1.25fr_0.75fr]">
          <div>
            <nav aria-label="Migas de pan" className="mb-5 text-sm text-white/70">
              <ol className="flex flex-wrap gap-1.5">
                <li>
                  <Link to="/" className="hover:text-white">
                    Inicio
                  </Link>
                  <span aria-hidden> /</span>
                </li>
                <li>
                  <Link to="/sorteos" className="hover:text-white">
                    Sorteos
                  </Link>
                  <span aria-hidden> /</span>
                </li>
                <li aria-current="page" className="font-semibold text-white">
                  {pagina.nombre}
                </li>
              </ol>
            </nav>
            <h1 className="text-3xl font-black tracking-tight text-balance sm:text-5xl">
              {pagina.titulo}
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-relaxed text-pretty text-white/80">
              {pagina.respuesta}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/?demo=1" className={ctaClaro}>
                Solicitar una demo
              </Link>
              <Link to="/sorteo-gratis" className={ctaContorno}>
                Hacer un sorteo gratis
              </Link>
            </div>
          </div>
          <BoletoGanador />
        </div>
      }
    >
      <article>
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <h2 className="text-3xl font-black tracking-tight">Lo que suele complicarse</h2>
          <ul className="mt-6 grid gap-4 md:grid-cols-3">
            {pagina.retos.map(([titulo, texto]) => (
              <li key={titulo} className="rounded-2xl border border-border bg-card p-6">
                <h3 className="font-black tracking-tight">{titulo}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{texto}</p>
              </li>
            ))}
          </ul>
        </div>

        <div className="border-y border-border bg-card">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 sm:px-6 lg:grid-cols-[1fr_1.6fr]">
            <h2 className="text-3xl font-black tracking-tight">Cómo se hace con Sorteo360</h2>
            <ol className="divide-y divide-border">
              {PASOS.map(([titulo, texto], i) => (
                <li key={titulo} className="flex gap-5 py-5">
                  <span
                    aria-hidden
                    className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-accent font-black text-brand-night"
                  >
                    {i + 1}
                  </span>
                  <div>
                    <h3 className="font-black tracking-tight">{titulo}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{texto}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>

        <Preguntas items={pagina.preguntas} />
      </article>

      <aside aria-labelledby="mas-sorteos" className="mx-auto max-w-6xl px-4 pb-14 sm:px-6">
        <h2 id="mas-sorteos" className="text-lg font-black">
          También te puede servir
        </h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {relacionadas.map((p) => (
            <li key={p.slug}>
              <Link
                to={rutaSorteo(p.slug)}
                className="block h-full rounded-2xl border border-border bg-card p-5 transition-colors hover:border-brand/40"
              >
                <span className="font-black tracking-tight">{p.titulo}</span>
                <span className="mt-1 block text-sm text-muted-foreground">{p.descripcion}</span>
              </Link>
            </li>
          ))}
        </ul>
      </aside>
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
