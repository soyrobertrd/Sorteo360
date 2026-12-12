import { Link, useLocation, useParams } from 'react-router-dom'
import {
  QUICK_RAFFLE_MAX_PARTICIPANTS as MAX_PERSONAS,
  QUICK_RAFFLE_MAX_PRIZES as MAX_PREMIOS,
  type QuickSplitMode,
} from '@/api/types'
import { NotFoundPage } from '@/features/errors/NotFoundPage'
import { config } from '@/lib/config'
import { useSeo } from '@/lib/seo'
import { cn } from '@/lib/utils'
import { HERRAMIENTAS_GRATIS, rutaGratis } from './herramientasGratis'
import { Reparto, RepartoCompartido } from './HerramientasReparto'
import { RuletaLibre } from './RuletaLibre'
import { ctaClaro, LlamadaDemo, Preguntas, SitioLayout } from './SitioLayout'
import { SorteoRapido } from './SorteoRapido'

/** `/sorteo-gratis` y `/sorteo-gratis/:herramienta`: una URL por herramienta, para que cada una se indexe. */
export function SorteoGratisPage() {
  const { herramienta: slug = '' } = useParams()
  const { hash } = useLocation()
  const actual = HERRAMIENTAS_GRATIS.find((h) => h.slug === slug)
  // El enlace de un resultado: `#angelito=<id>` o `#reparto=<id>`.
  const compartido = /^#(angelito|reparto)=(\w+)$/.exec(hash)
  const path = actual ? rutaGratis(actual) : '/sorteo-gratis'
  useSeo({
    title: actual ? `${actual.titulo} · Sorteo360` : 'Sorteo360',
    description: actual?.descripcion ?? '',
    path,
    jsonLd: actual && {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            ['Inicio', '/'],
            ['Sorteo gratis', '/sorteo-gratis'],
            ...(actual.slug ? [[actual.nombre, path]] : []),
          ].map(([name, p], i) => ({
            '@type': 'ListItem',
            position: i + 1,
            name,
            item: config.siteUrl + p,
          })),
        },
        {
          '@type': 'WebApplication',
          name: actual.titulo,
          applicationCategory: 'UtilitiesApplication',
          operatingSystem: 'Web',
          inLanguage: 'es',
          isAccessibleForFree: true,
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'DOP' },
          description: actual.descripcion,
        },
        {
          '@type': 'FAQPage',
          mainEntity: actual.preguntas.map(([q, a]) => ({
            '@type': 'Question',
            name: q,
            acceptedAnswer: { '@type': 'Answer', text: a },
          })),
        },
      ],
    },
  })
  if (!actual) return <NotFoundPage />

  return (
    <SitioLayout
      portada={
        <div className="mx-auto max-w-6xl px-4 pt-8 pb-24 text-center sm:px-6">
          <h1 className="text-3xl font-black tracking-tight text-balance sm:text-5xl">
            {!compartido
              ? actual.titulo
              : compartido[1] === 'angelito'
                ? 'Tu amigo secreto'
                : 'Resultado del sorteo'}
          </h1>
          {!compartido && (
            <p className="mx-auto mt-4 max-w-3xl text-lg text-white/80">{actual.respuesta}</p>
          )}
        </div>
      }
    >
      <div className="mx-auto -mt-14 max-w-6xl px-4 sm:px-6">
        {compartido ? (
          <div className="rounded-2xl border border-border bg-card p-4 pb-8 sm:p-8">
            <RepartoCompartido
              key={compartido[2]}
              id={compartido[2]}
              secreto={compartido[1] === 'angelito'}
            />
          </div>
        ) : (
          <>
            <nav
              aria-label="Modos de sorteo gratis"
              className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6"
            >
              {HERRAMIENTAS_GRATIS.map((h, i) => (
                <Link
                  key={h.key}
                  to={rutaGratis(h)}
                  aria-current={h === actual ? 'page' : undefined}
                  className={cn(
                    'flex flex-col items-start rounded-2xl border-3 bg-card p-4 text-left shadow-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand',
                    h === actual
                      ? 'border-brand-accent shadow-lg'
                      : 'border-transparent hover:border-brand/30',
                  )}
                >
                  <span
                    aria-hidden
                    className="flex size-8 items-center justify-center rounded-full bg-brand-accent text-sm font-black text-brand-night"
                  >
                    {i + 1}
                  </span>
                  <span className="mt-3 block font-black tracking-tight">{h.nombre}</span>
                  <span className="mt-1 hidden text-sm text-muted-foreground sm:block">
                    {h.resumen}
                  </span>
                </Link>
              ))}
            </nav>
            <div className="mt-5 rounded-2xl border border-border bg-card p-4 sm:p-8">
              <h2 className="text-2xl font-black tracking-tight">{actual.nombre}</h2>
              {actual.key === 'premios' ? (
                <>
                  <p className="mt-2 max-w-3xl text-muted-foreground">
                    Hasta {MAX_PERSONAS} participantes y {MAX_PREMIOS} premios, uno por línea. El
                    servidor sortea al azar y cada persona gana como máximo un premio.
                  </p>
                  <SorteoRapido />
                </>
              ) : actual.key === 'ruleta' ? (
                <RuletaLibre />
              ) : (
                <Reparto key={actual.key} modo={actual.key as QuickSplitMode} />
              )}
            </div>
          </>
        )}
      </div>

      <Preguntas items={actual.preguntas} />
      <p className="mx-auto max-w-6xl px-4 pb-12 text-sm text-muted-foreground sm:px-6">
        ¿Buscas una guía para tu tipo de evento? Mira los{' '}
        <Link to="/sorteos" className="font-semibold underline">
          sorteos por tipo de evento y formato
        </Link>
        .
      </p>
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
