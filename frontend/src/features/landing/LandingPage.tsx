import { useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Building2, Plus, Scale, Smartphone, Timer, Truck, WifiOff } from 'lucide-react'
import {
  IconoActa,
  IconoCheckInQr,
  IconoImportar,
  IconoMarca,
  IconoProyector,
} from '@/components/icons/sorteo360'
import { Modal } from '@/components/ui/Modal'
import { Field, TextArea, TextInput } from '@/components/ui/Field'
import { useMutation } from '@tanstack/react-query'
import { api } from '@/api'
import { ErrorNote } from '@/components/ui/Feedback'
import { PREGUNTAS } from './preguntas'
import { PASOS } from '@/features/sorteos/sorteosData'
import { useSeo } from '@/lib/seo'
import { config } from '@/lib/config'
import { cn } from '@/lib/utils'
import { VIDEO } from '@/lib/mediaSeo'
import { PAGINAS_SORTEO, rutaSorteo } from '@/features/sorteos/sorteosData'
import { MovilPuerta, MovilSortea, TombolaIlustrada } from './Ilustraciones'

/**
 * La página pública de Sorteo360, en `/`: para que nos encuentren. No hay registro propio: el
 * llamado es "Solicitar una demo" y la cuenta de cada cliente la crea la plataforma. Las imágenes
 * son ilustraciones, nunca capturas de la app ni datos de un cliente.
 */

type GrupoFuncionId = 'preparacion' | 'envivo' | 'cierre'

interface FuncionItem {
  icono: ReactNode
  titulo: string
  texto: string
  grupo: GrupoFuncionId
}

const GRUPOS_FUNCIONES: { id: GrupoFuncionId; etiqueta: string }[] = [
  { id: 'preparacion', etiqueta: 'Preparación y acceso' },
  { id: 'envivo', etiqueta: 'Sorteo en vivo' },
  { id: 'cierre', etiqueta: 'Reglas y cierre' },
]

const FUNCIONES: FuncionItem[] = [
  {
    grupo: 'preparacion',
    icono: <IconoImportar size={20} aria-hidden />,
    titulo: 'La lista de participantes como la tengas',
    texto:
      'Excel, CSV o TXT, a mano, por API, por webhook o con un enlace a tu sistema de personal. Cada fila con problema se informa sin frenar la carga.',
  },
  {
    grupo: 'preparacion',
    icono: <IconoCheckInQr size={20} aria-hidden />,
    titulo: 'Puertas y entrada',
    texto:
      'Puertas con nombre, lectura de QR o código de barras con el móvil o un lector, búsqueda por ID, cédula o nombre, y quién registró cada entrada.',
  },
  {
    grupo: 'preparacion',
    icono: <Building2 size={20} aria-hidden />,
    titulo: 'Eventos con varios sorteos',
    texto:
      'Una fiesta con tres sorteos o un congreso con diez conferencias: la lista se carga una vez y cada sorteo decide quién participa.',
  },
  {
    grupo: 'preparacion',
    icono: <Truck size={20} aria-hidden />,
    titulo: 'Proveedores',
    texto:
      'Cada proveedor registra a su personal, tú lo apruebas y cada persona recibe su credencial con QR y su horario de acceso.',
  },
  {
    grupo: 'envivo',
    icono: <IconoProyector size={20} aria-hidden />,
    titulo: 'Diez formas de mostrar el sorteo',
    texto:
      'Ruleta, nombres pasando, tablero de ganadores, libreta, bombo, rodillos, cartas, letrero de estación, sobre dorado o cuadrícula. Cada sorteo elige la suya.',
  },
  {
    grupo: 'envivo',
    icono: <IconoMarca size={20} aria-hidden />,
    titulo: 'Con tu diseño',
    texto:
      'Tus colores, tu tipografía, tu logo y el marco de tu evento en la pantalla, los gafetes y los certificados.',
  },
  {
    grupo: 'envivo',
    icono: <Smartphone size={20} aria-hidden />,
    titulo: 'Control remoto',
    texto:
      'El presentador sortea desde su teléfono y una segunda pantalla muestra el premio en juego.',
  },
  {
    grupo: 'cierre',
    icono: <Timer size={20} aria-hidden />,
    titulo: 'Presencia del ganador',
    texto:
      'Una cuenta de hasta 5 minutos en pantalla para que el ganador se presente. Quien no llega queda aparte, con su nota, para confirmarlo o descartarlo.',
  },
  {
    grupo: 'cierre',
    icono: <Scale size={20} aria-hidden />,
    titulo: 'Reglas que se cumplen solas',
    texto:
      'Un premio por persona en todo el evento, uno por departamento, rondas por segmento, suplentes y exclusiones con motivo.',
  },
  {
    grupo: 'cierre',
    icono: <IconoActa size={20} aria-hidden />,
    titulo: 'Acta, certificados y entrega',
    texto:
      'Acta notarial en PDF, certificado para cada ganador, entrega con firma y código de canje, e informe en Excel.',
  },
]

const FORMATOS = [
  ['ruleta', 'Ruleta', 'Disco giratorio clásico que frena sobre el nombre ganador.'],
  ['nombres', 'Nombres pasando', 'Carrusel rápido de participantes hasta detenerse en el elegido.'],
  [
    'tablero',
    'Tablero de ganadores',
    'Mural en vivo que acumula a todos los ganadores de la jornada.',
  ],
  ['libreta', 'Libreta', 'Páginas que pasan hasta revelar el boleto premiado.'],
  ['bombo', 'Bombo', 'Tómbola con bolas numeradas que suelta el número ganador.'],
  ['rodillos', 'Rodillos', 'Tres columnas giratorias que se alinean con el ganador.'],
  ['cartas', 'Cartas', 'Baraja en pantalla que voltea la carta premiada.'],
  ['letrero', 'Letrero de estación', 'Tablero mecánico de letras que gira hasta formar el nombre.'],
  ['sobre', 'Sobre dorado', 'Sobre cerrado que se abre en pantalla para anunciar el premio.'],
  [
    'cuadricula',
    'Cuadrícula que se apaga',
    'Mosaico de nombres que descarta casillas hasta dejar una.',
  ],
] as const

const TIPOS_DE_EVENTO = [
  'Fiesta de empresa',
  'Congreso o convención',
  'Feria o exposición',
  'Aniversario o lanzamiento',
  'Otro',
] as const

interface DemoButtonProps {
  onClick: () => void
  variant?: 'primary' | 'header' | 'inverted'
  children?: string
  className?: string
}

function DemoButton({
  onClick,
  variant = 'primary',
  children = 'Solicitar una demo',
  className = '',
}: DemoButtonProps) {
  const base =
    'inline-flex items-center justify-center rounded-xl font-bold transition-all focus-visible:outline-2 focus-visible:outline-offset-2'
  const variants: Record<NonNullable<DemoButtonProps['variant']>, string> = {
    primary:
      'bg-brand px-6 py-3 text-(--brand-primary-contrast) shadow-sm hover:bg-brand-deep hover:shadow focus-visible:outline-brand',
    header:
      'hidden bg-brand px-4 py-2 text-sm text-(--brand-primary-contrast) shadow-xs hover:bg-brand-deep focus-visible:outline-brand sm:inline-flex',
    inverted:
      'self-start bg-white px-6 py-3 text-brand-deep shadow-sm hover:bg-white/95 hover:shadow focus-visible:outline-white md:self-center',
  }
  return (
    <button type="button" onClick={onClick} className={cn(base, variants[variant], className)}>
      {children}
    </button>
  )
}

interface LandingSectionHeaderProps {
  title: string
  description?: string
}

function LandingSectionHeader({ title, description }: LandingSectionHeaderProps) {
  return (
    <div>
      <h2 className="max-w-2xl text-3xl font-black tracking-tight text-balance">{title}</h2>
      {description && (
        <p className="mt-3 max-w-2xl leading-relaxed text-muted-foreground">{description}</p>
      )}
    </div>
  )
}

export function LandingPage() {
  useSeo({
    title: 'Sorteo360 · Sorteos en vivo para fiestas, congresos y eventos',
    description:
      'Sorteo360 lleva la rifa de tu evento de principio a fin: lista de participantes, entrada con QR, sorteo en pantalla grande, entrega con firma y acta notarial en PDF.',
    path: '/',
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'FAQPage',
          mainEntity: PREGUNTAS.map(([q, a]) => ({
            '@type': 'Question',
            name: q,
            acceptedAnswer: { '@type': 'Answer', text: a },
          })),
        },
        // Google pide URL absolutas en el video: sin dominio configurado no se declara.
        ...(config.siteUrl
          ? [
              {
                '@type': 'VideoObject',
                name: VIDEO.nombre,
                description: VIDEO.descripcion,
                thumbnailUrl: config.siteUrl + VIDEO.poster,
                contentUrl: config.siteUrl + VIDEO.src,
                uploadDate: VIDEO.subido,
                duration: VIDEO.duracion,
                inLanguage: 'es',
              },
            ]
          : []),
      ],
    },
  })
  // Las páginas de captación enlazan a `/?demo=1` para caer directo en el formulario.
  const [demo, setDemo] = useState(() => new URLSearchParams(window.location.search).has('demo'))
  const [grupoActivo, setGrupoActivo] = useState<GrupoFuncionId>('preparacion')
  const funcionesVisibles = FUNCIONES.filter((f) => f.grupo === grupoActivo)

  const focusLink =
    'rounded-sm transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand'

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <a
        href="#contenido-principal"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-brand focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-(--brand-primary-contrast) focus:outline-2 focus:outline-offset-2 focus:outline-brand"
      >
        Saltar al contenido
      </a>

      <header className="sticky top-0 z-20 border-b border-border/80 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link
            to="/"
            className="flex items-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            aria-label="Sorteo360, inicio"
          >
            <img
              src="/Sorteo360-logos/SVG/sorteo360-logo-horizontal-color-claro.svg"
              alt=""
              width={160}
              height={36}
              className="h-9 w-auto dark:hidden"
            />
            <img
              src="/Sorteo360-logos/SVG/sorteo360-logo-horizontal-color-oscuro.svg"
              alt=""
              width={160}
              height={36}
              className="hidden h-9 w-auto dark:block"
            />
          </Link>
          <nav
            aria-label="Secciones"
            className="hidden gap-6 text-sm font-medium text-muted-foreground md:flex"
          >
            <a href="#pantallas" className={focusLink}>
              Pantallas
            </a>
            <a href="#funciones" className={focusLink}>
              Funciones
            </a>
            <a href="#como-funciona" className={focusLink}>
              Cómo funciona
            </a>
            <a href="#preguntas" className={focusLink}>
              Preguntas
            </a>
            <Link to="/sorteo-gratis" className={focusLink}>
              Sorteo gratis
            </Link>
          </nav>
          <div className="flex items-center gap-2">
            <Link
              to="/app"
              className="rounded-md px-4 py-2 text-sm font-bold transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              Entrar
            </Link>
            <DemoButton variant="header" onClick={() => setDemo(true)} />
          </div>
        </div>
      </header>

      <main id="contenido-principal">
        <section className="relative overflow-hidden">
          <div
            aria-hidden
            className="pointer-events-none absolute -top-24 left-1/2 -z-10 h-80 w-full max-w-4xl -translate-x-1/2 rounded-full bg-gradient-to-r from-brand/14 via-brand-accent/18 to-brand/10 blur-3xl dark:from-brand/18 dark:via-brand-accent/10 dark:to-brand/10"
          />
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 md:py-24 lg:grid-cols-[1.08fr_0.92fr]">
            <div>
              <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-brand/20 bg-brand/8 px-3.5 py-1 text-xs font-semibold text-brand-deep dark:border-brand/30 dark:bg-brand/15 dark:text-brand-accent">
                <span className="h-1.5 w-1.5 rounded-full bg-brand dark:bg-brand-accent" />
                Plataforma de sorteos y control de acceso
              </span>
              <h1 className="text-4xl font-black leading-[1.06] tracking-tight text-balance lg:text-5xl">
                Sorteos en vivo, de la puerta al acta notarial
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-pretty text-muted-foreground sm:text-lg">
                Carga la lista de invitados, valida entradas con QR, proyecta el sorteo en pantalla
                grande y genera el acta notarial en PDF.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <DemoButton variant="primary" onClick={() => setDemo(true)} />
                <a
                  href="#pantallas"
                  className="inline-flex items-center rounded-xl border border-border bg-card px-6 py-3 font-bold shadow-xs transition-all hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                >
                  Ver las pantallas
                </a>
              </div>
              <div className="mt-6 flex flex-wrap items-center gap-2 text-xs font-medium text-muted-foreground">
                <span className="rounded-full border border-border bg-card px-3 py-1">
                  10 formatos en pantalla
                </span>
                <span className="rounded-full border border-border bg-card px-3 py-1">
                  Funciona sin internet
                </span>
                <span className="rounded-full border border-border bg-card px-3 py-1">
                  Demo con tu tipo de evento
                </span>
              </div>
            </div>
            <TombolaIlustrada />
          </div>
        </section>

        <section id="pantallas" className="scroll-mt-20 border-y border-border bg-card">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-20">
            <LandingSectionHeader
              title="Diez formas de mostrar al ganador"
              description="Todas muestran el nombre, el ID (completo o los últimos cuatro), la empresa, el departamento o la ubicación, y el premio. Se eligen al crear cada sorteo, con tus colores y tu tipografía."
            />
            <ul className="mt-10 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {FORMATOS.map(([clave, nombre, descripcion]) => (
                <li
                  key={clave}
                  className="rounded-lg border border-border bg-background p-4 transition-colors hover:border-brand/40"
                >
                  <p className="text-sm font-bold text-foreground">{nombre}</p>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                    {descripcion}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 md:grid-cols-2 md:py-20">
          <div className="flex justify-center gap-3 rounded-lg border border-border bg-card p-4 sm:gap-6 sm:p-8">
            <MovilSortea />
            <MovilPuerta />
          </div>
          <LandingSectionHeader
            title="El teléfono sortea y el teléfono recibe"
            description="El presentador lleva el control en la mano: elige el premio, sortea y pasa al siguiente mientras el salón lo ve en la pantalla grande. En la puerta, cualquier teléfono lee el QR o el código de barras y dice al instante si la persona entró, por qué puerta y a qué hora."
          />
        </section>

        <section id="funciones" className="scroll-mt-20 border-t border-border bg-card">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-20">
            <LandingSectionHeader title="Todo lo que pasa entre la lista de invitados y el último premio" />
            <div
              role="tablist"
              aria-label="Categorías de capacidades"
              className="mt-8 flex flex-wrap gap-2 border-b border-border pb-3"
            >
              {GRUPOS_FUNCIONES.map((g) => {
                const activo = g.id === grupoActivo
                return (
                  <button
                    key={g.id}
                    type="button"
                    role="tab"
                    id={`tab-func-${g.id}`}
                    aria-selected={activo}
                    aria-controls={`panel-func-${g.id}`}
                    onClick={() => setGrupoActivo(g.id)}
                    className={`rounded-md px-4 py-2 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                      activo
                        ? 'bg-brand text-(--brand-primary-contrast)'
                        : 'bg-background text-muted-foreground hover:bg-muted hover:text-foreground'
                    }`}
                  >
                    {g.etiqueta}
                  </button>
                )
              })}
            </div>
            <ul
              role="tabpanel"
              id={`panel-func-${grupoActivo}`}
              aria-labelledby={`tab-func-${grupoActivo}`}
              className={`mt-6 grid gap-4 sm:grid-cols-2 ${
                funcionesVisibles.length === 4 ? 'lg:grid-cols-2' : 'lg:grid-cols-3'
              }`}
            >
              {funcionesVisibles.map((f) => (
                <li
                  key={f.titulo}
                  className="rounded-lg border border-border bg-background p-6 transition-colors hover:border-brand/40"
                >
                  <span className="inline-flex text-brand dark:text-brand-accent">{f.icono}</span>
                  <h3 className="mt-3 text-base font-bold tracking-tight">{f.titulo}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.texto}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="como-funciona" className="scroll-mt-20">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-20">
            <LandingSectionHeader title="Cómo funciona" />
            <ol className="mt-10 grid gap-6 md:grid-cols-4">
              {PASOS.map(([titulo, texto], i) => (
                <li key={titulo} className="border-t border-border pt-5">
                  <span className="text-sm font-semibold text-brand dark:text-brand-accent">
                    Paso {i + 1}
                  </span>
                  <h3 className="mt-1 text-lg font-bold tracking-tight">{titulo}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{texto}</p>
                </li>
              ))}
            </ol>

            <div className="mt-14 flex flex-col gap-6 rounded-lg bg-brand-deep p-8 text-white md:flex-row md:items-center md:p-10">
              <WifiOff size={24} aria-hidden className="shrink-0 text-white/90" />
              <div className="flex-1">
                <h2 className="text-2xl font-black tracking-tight sm:text-3xl">
                  Listo aunque falle el internet
                </h2>
                <p className="mt-2 max-w-2xl text-white/90">
                  La puerta, la consola y el proyector siguen funcionando dentro de la red local del
                  salón y sincronizan cuando vuelve la conexión.
                </p>
              </div>
              <DemoButton variant="inverted" onClick={() => setDemo(true)} />
            </div>
          </div>
        </section>

        <section id="prueba" className="scroll-mt-20 border-t border-border bg-card">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 sm:px-6 md:py-20 lg:grid-cols-2">
            <div className="space-y-4">
              <LandingSectionHeader
                title="Haz un sorteo ahora, gratis y sin registro"
                description="Escribe hasta 30 participantes y 20 premios y el servidor sortea al azar. Un sorteo cada 24 horas por conexión; para sortear sin límite, con QR en la puerta y acta notarial, pide una demo."
              />
              <Link
                to="/sorteo-gratis"
                className="inline-flex items-center justify-center rounded-xl bg-brand px-6 py-3 font-bold text-(--brand-primary-contrast) shadow-sm transition-all hover:bg-brand-deep hover:shadow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                Probar el sorteo gratis
              </Link>
            </div>
            <figure>
              <video
                controls
                muted
                playsInline
                preload="none"
                poster={VIDEO.poster}
                width={1280}
                height={720}
                aria-describedby="video-descripcion"
                className="aspect-video w-full rounded-lg border border-border bg-muted"
              >
                <source src={VIDEO.src} type="video/webm" />
                Tu navegador no reproduce este video: {VIDEO.descripcion}
              </video>
              <figcaption id="video-descripcion" className="mt-3 text-sm text-muted-foreground">
                <strong className="font-semibold text-foreground">{VIDEO.nombre}.</strong>{' '}
                {VIDEO.descripcion}
              </figcaption>
            </figure>
          </div>
        </section>

        <section id="guias" className="scroll-mt-20 border-t border-border">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-20">
            <LandingSectionHeader
              title="Sorteos para cada tipo de evento"
              description="Guías para sortear en fiestas de empresa, congresos, ferias y lanzamientos, y para elegir cómo se ve el sorteo en la pantalla grande."
            />
            <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {PAGINAS_SORTEO.map((p) => (
                <li key={p.slug}>
                  <Link
                    to={rutaSorteo(p.slug)}
                    className="block h-full rounded-lg border border-border bg-card p-4 transition-colors hover:border-brand/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                  >
                    <span className="font-bold">{p.titulo}</span>
                    <span className="mt-1 block text-sm text-muted-foreground">
                      {p.descripcion}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="preguntas" className="scroll-mt-20 border-t border-border">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 md:py-20 lg:grid-cols-[1fr_1.6fr]">
            <div className="space-y-4">
              <LandingSectionHeader title="Preguntas frecuentes" />
              <p className="text-sm leading-relaxed text-muted-foreground">
                ¿Tienes un evento en puerta y quieres verlo con tus propias reglas y premios?
              </p>
              <DemoButton variant="primary" onClick={() => setDemo(true)} />
            </div>
            <div className="divide-y divide-border border-y border-border">
              {PREGUNTAS.map(([pregunta, respuesta]) => (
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
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-6 text-sm text-muted-foreground sm:px-6">
          <span>© {new Date().getFullYear()} Sorteo360</span>
          <nav aria-label="Legal" className="flex flex-wrap gap-4">
            <Link to="/sorteo-gratis" className={focusLink}>
              Sorteo gratis
            </Link>
            <Link to="/sorteos" className={focusLink}>
              Sorteos por tipo de evento
            </Link>
            <Link to="/terminos" className={focusLink}>
              Términos de uso
            </Link>
            <Link to="/privacidad" className={focusLink}>
              Privacidad
            </Link>
          </nav>
        </div>
      </footer>

      {demo && <SolicitarDemoModal onClose={() => setDemo(false)} />}
    </div>
  )
}

function SolicitarDemoModal({ onClose }: { onClose: () => void }) {
  const [form, setForm] = useState({
    nombre: '',
    empresa: '',
    correo: '',
    telefono: '',
    tipo: TIPOS_DE_EVENTO[0] as string,
    fecha: '',
    personas: '',
    mensaje: '',
  })
  // La trampa para bots: un campo que una persona no ve; si viene lleno, no se guarda.
  const [website, setWebsite] = useState('')
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))
  const enviar = useMutation({
    mutationFn: () =>
      api.createDemoRequest({
        fullName: form.nombre,
        company: form.empresa,
        email: form.correo,
        phone: form.telefono.trim() || null,
        eventType: form.tipo,
        eventDate: form.fecha || null,
        attendees: form.personas ? Number(form.personas) : null,
        message: form.mensaje.trim() || null,
        website,
      }),
  })
  const enviada = enviar.isSuccess

  const submit = (e: FormEvent) => {
    e.preventDefault()
    enviar.mutate()
  }

  return (
    <Modal title="Solicitar una demo" onClose={onClose} width="sm:max-w-lg">
      {enviada ? (
        <div role="status" className="space-y-3 text-sm">
          <p className="font-semibold">Recibimos tu solicitud.</p>
          <p className="text-muted-foreground">
            Te escribimos a <span className="font-medium text-foreground">{form.correo}</span> en
            menos de 24 horas hábiles para coordinar la demo.
          </p>
          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md bg-brand px-5 py-2 text-sm font-bold text-(--brand-primary-contrast) transition-colors hover:bg-brand-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              Cerrar
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Cuéntanos sobre tu próximo evento y coordinamos una demo en vivo de 20 minutos.
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Nombre" required>
              <TextInput
                value={form.nombre}
                onChange={set('nombre')}
                placeholder="Ej. Carla Méndez"
                required
                disabled={enviar.isPending}
                autoComplete="name"
              />
            </Field>
            <Field label="Empresa" required>
              <TextInput
                value={form.empresa}
                onChange={set('empresa')}
                placeholder="Ej. Hotel del Mar"
                required
                disabled={enviar.isPending}
                autoComplete="organization"
              />
            </Field>
            <Field label="Correo" required>
              <TextInput
                type="email"
                value={form.correo}
                onChange={set('correo')}
                placeholder="nombre@empresa.com"
                required
                disabled={enviar.isPending}
                autoComplete="email"
              />
            </Field>
            <Field label="Teléfono">
              <TextInput
                type="tel"
                value={form.telefono}
                onChange={set('telefono')}
                placeholder="+1 (809) 555-0123"
                disabled={enviar.isPending}
                autoComplete="tel"
              />
            </Field>
          </div>
          <div className="space-y-3 border-t border-border pt-3">
            <p className="text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">
              Sobre tu evento (opcional)
            </p>
            <Field label="Tipo de evento" required>
              <select
                aria-label="Tipo de evento"
                value={form.tipo}
                onChange={set('tipo')}
                disabled={enviar.isPending}
                className="select-chevron h-10 w-full rounded-md border border-border bg-card px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                {TIPOS_DE_EVENTO.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </Field>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Fecha aproximada">
                <TextInput
                  type="date"
                  value={form.fecha}
                  onChange={set('fecha')}
                  disabled={enviar.isPending}
                />
              </Field>
              <Field label="Personas">
                <TextInput
                  type="number"
                  min={1}
                  inputMode="numeric"
                  placeholder="Ej. 250"
                  value={form.personas}
                  onChange={set('personas')}
                  disabled={enviar.isPending}
                />
              </Field>
            </div>
            <Field label="Algo más que debamos saber">
              <TextArea
                rows={3}
                value={form.mensaje}
                onChange={set('mensaje')}
                placeholder="Cantidad de sorteos, control de entrada en puerta o si requieren acta notarial."
                disabled={enviar.isPending}
              />
            </Field>
          </div>
          <input
            type="text"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            className="sr-only"
          />
          {enviar.error != null && <ErrorNote error={enviar.error} />}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-border px-4 py-2 text-sm font-bold transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={enviar.isPending}
              className="rounded-md bg-brand px-5 py-2 text-sm font-bold text-(--brand-primary-contrast) transition-colors hover:bg-brand-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-50"
            >
              {enviar.isPending ? 'Enviando…' : 'Enviar solicitud'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  )
}
