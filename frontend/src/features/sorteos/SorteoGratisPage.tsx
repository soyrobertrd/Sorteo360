import { Link } from 'react-router-dom'
import {
  QUICK_RAFFLE_MAX_PARTICIPANTS as MAX_PERSONAS,
  QUICK_RAFFLE_MAX_PRIZES as MAX_PREMIOS,
} from '@/api/types'
import { useSeo } from '@/lib/seo'
import { SitioLayout } from './SitioLayout'
import { SorteoRapido } from './SorteoRapido'

const PREGUNTAS: [string, string][] = [
  [
    '¿Es gratis y necesito registrarme?',
    'Es gratis y no pide registro ni correo. Escribes los participantes y los premios, y el servidor sortea.',
  ],
  [
    '¿Cuántas personas y premios admite?',
    `Hasta ${MAX_PERSONAS} participantes y ${MAX_PREMIOS} premios, y nunca más premios que participantes. Cada persona gana como máximo un premio.`,
  ],
  [
    '¿Por qué solo puedo sortear una vez al día?',
    'Para mantenerlo gratis, cada conexión puede hacer un sorteo cada 24 horas. Para sortear sin ese límite, con entrada por QR y acta notarial, pide una demo de Sorteo360.',
  ],
  [
    '¿Es justo el sorteo?',
    'Sí. El ganador de cada premio lo elige el servidor al azar con un generador criptográfico, no el navegador, y todos los participantes tienen la misma probabilidad.',
  ],
]

/** `/sorteo-gratis`: la herramienta gratuita y sin registro (30 personas, 20 premios, una vez al día por IP). */
export function SorteoGratisPage() {
  useSeo({
    title: 'Sorteo gratis online: hasta 30 participantes y 20 premios · Sorteo360',
    description:
      'Haz un sorteo gratis sin registrarte: escribe hasta 30 participantes y 20 premios y el servidor sortea al azar. Un sorteo cada 24 horas.',
    path: '/sorteo-gratis',
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebApplication',
          name: 'Sorteo gratis de Sorteo360',
          applicationCategory: 'UtilitiesApplication',
          operatingSystem: 'Web',
          inLanguage: 'es',
          isAccessibleForFree: true,
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'DOP' },
          description:
            'Sortea hasta 20 premios entre hasta 30 participantes, sin registro. El sorteo lo hace el servidor al azar.',
        },
        {
          '@type': 'FAQPage',
          mainEntity: PREGUNTAS.map(([q, a]) => ({
            '@type': 'Question',
            name: q,
            acceptedAnswer: { '@type': 'Answer', text: a },
          })),
        },
      ],
    },
  })

  return (
    <SitioLayout>
      <h1 className="max-w-3xl text-3xl font-black tracking-tight text-balance sm:text-4xl">
        Sorteo gratis online, sin registro
      </h1>
      <p className="mt-4 max-w-3xl text-lg leading-relaxed text-muted-foreground">
        Escribe hasta {MAX_PERSONAS} participantes y hasta {MAX_PREMIOS} premios, uno por línea. El
        servidor sortea al azar y cada persona gana como máximo un premio.
      </p>

      <SorteoRapido />

      <section className="mt-16 border-t border-border pt-10">
        <h2 className="text-2xl font-black tracking-tight">Preguntas frecuentes</h2>
        <dl className="mt-5 space-y-6">
          {PREGUNTAS.map(([q, a]) => (
            <div key={q}>
              <dt className="font-bold">{q}</dt>
              <dd className="mt-1.5 max-w-3xl leading-relaxed text-muted-foreground">{a}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-8 text-sm text-muted-foreground">
          ¿Buscas una guía para tu tipo de evento? Mira los{' '}
          <Link to="/sorteos" className="font-semibold underline">
            sorteos por tipo de evento y formato
          </Link>
          .
        </p>
      </section>
    </SitioLayout>
  )
}
