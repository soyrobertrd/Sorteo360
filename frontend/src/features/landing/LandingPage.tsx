import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  BadgeCheck,
  Building2,
  DoorOpen,
  Gift,
  Mail,
  MessageSquareHeart,
  QrCode,
  Gamepad2,
  Receipt,
  Scale,
  Smartphone,
  Timer,
  Truck,
  WifiOff,
} from 'lucide-react'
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
import {
  ctaClaro,
  BoletoGanador,
  ctaContorno,
  LlamadaDemo,
  Preguntas,
  SitioLayout,
} from '@/features/sorteos/SitioLayout'
import { PASOS } from '@/features/sorteos/sorteosData'
import { useSeo } from '@/lib/seo'
import { useAbiertoPorParametro } from '@/lib/useAbiertoPorParametro'

/**
 * La página pública de Sorteo360, en `/`: para que nos encuentren. No hay registro propio: el
 * llamado es "Solicitar una demo" y la cuenta de cada cliente la crea la plataforma. Las imágenes
 * son ilustraciones, nunca capturas de la app ni datos de un cliente.
 */

interface FuncionItem {
  icono: ReactNode
  titulo: string
  texto: string
}

const NOVEDADES: (FuncionItem & { nuevo: boolean })[] = [
  {
    icono: <MessageSquareHeart size={20} aria-hidden />,
    titulo: 'Mensajes entre compañeros',
    texto:
      'Cada invitado escanea su pase y deja un mensaje a un compañero. Tú moderas y lo proyectas en el salón.',
    nuevo: true,
  },
  {
    icono: <DoorOpen size={20} aria-hidden />,
    titulo: 'Reglas de puerta',
    texto: 'Quién entra, a qué hora y por cuál puerta; cupos y el registro de cada entrada.',
    nuevo: true,
  },
  {
    icono: <QrCode size={20} aria-hidden />,
    titulo: 'Gafetes con QR real',
    texto: 'PDF listo para imprimir, con el tipo de asistente y un color por categoría.',
    nuevo: true,
  },
  {
    icono: <Gift size={20} aria-hidden />,
    titulo: 'Campañas de puntos',
    texto: 'Puntos por compra, bonos por producto o tarjeta, canje por boletos y premios.',
    nuevo: false,
  },
  {
    icono: <Mail size={20} aria-hidden />,
    titulo: 'Pase por correo',
    texto: 'Cada invitado recibe su QR en el correo antes del evento.',
    nuevo: false,
  },
]

const FUNCIONES: FuncionItem[] = [
  {
    icono: <IconoImportar size={20} aria-hidden />,
    titulo: 'La lista de participantes como la tengas',
    texto:
      'Excel, CSV o TXT, a mano, por API, por webhook o con un enlace a tu sistema de personal. Cada fila con problema se informa sin frenar la carga.',
  },
  {
    icono: <IconoCheckInQr size={20} aria-hidden />,
    titulo: 'Puertas y entrada',
    texto:
      'Puertas con nombre, lectura de QR o código de barras con el móvil o un lector, búsqueda por ID, cédula o nombre, y quién registró cada entrada.',
  },
  {
    icono: <Building2 size={20} aria-hidden />,
    titulo: 'Eventos con varios sorteos',
    texto:
      'Una fiesta con tres sorteos o un congreso con diez conferencias: la lista se carga una vez y cada sorteo decide quién participa.',
  },
  {
    icono: <Truck size={20} aria-hidden />,
    titulo: 'Proveedores',
    texto:
      'Cada proveedor registra a su personal, tú lo apruebas y cada persona recibe su credencial con QR y su horario de acceso.',
  },
  {
    icono: <IconoProyector size={20} aria-hidden />,
    titulo: 'Diez formas de mostrar el sorteo',
    texto:
      'Ruleta, nombres pasando, tablero de ganadores, libreta, bombo, rodillos, cartas, letrero de estación, sobre dorado o cuadrícula. Cada sorteo elige la suya.',
  },
  {
    icono: <IconoMarca size={20} aria-hidden />,
    titulo: 'Con tu diseño, o uno hecho a tu medida',
    texto:
      'Tus colores, tu tipografía, tu logo y el marco de tu evento. Eliges qué muestra cada pantalla y qué dice, y si lo pides, diseñamos una pantalla solo para tu empresa.',
  },
  {
    icono: <Gamepad2 size={20} aria-hidden />,
    titulo: 'Más que una rifa',
    texto:
      'Bingo, trivia en vivo, pasaporte de estaciones, álbum de piezas, pozo acumulado, pronósticos, encuesta que da entrada y amigo secreto con un enlace por persona.',
  },
  {
    icono: <Receipt size={20} aria-hidden />,
    titulo: 'Boletos por compra, factura o puntos',
    texto:
      'Cada factura o compra suma boletos con tu regla y cada boleto queda en el padrón. También hay ruleta de premios instantáneos para el stand.',
  },
  {
    icono: <BadgeCheck size={20} aria-hidden />,
    titulo: 'Verificable por cualquiera',
    texto:
      'Cada sorteo publica un certificado con su huella: cualquier participante comprueba en línea que el resultado es el que se sorteó.',
  },
  {
    icono: <Smartphone size={20} aria-hidden />,
    titulo: 'Control remoto',
    texto:
      'El presentador sortea desde su teléfono y una segunda pantalla muestra el premio en juego.',
  },
  {
    icono: <Timer size={20} aria-hidden />,
    titulo: 'Presencia del ganador',
    texto:
      'Una cuenta de hasta 5 minutos en pantalla para que el ganador se presente. Quien no llega queda aparte, con su nota, para confirmarlo o descartarlo.',
  },
  {
    icono: <Scale size={20} aria-hidden />,
    titulo: 'Reglas que se cumplen solas',
    texto:
      'Un premio por persona en todo el evento, uno por departamento, rondas por segmento, suplentes y exclusiones con motivo.',
  },
  {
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
      ],
    },
  })
  // Las páginas de captación enlazan a `/?demo=1` para caer directo en el formulario.
  const [demo, abrirDemo, cerrarDemo] = useAbiertoPorParametro('demo')
  const { hash } = useLocation()
  // Al llegar con `/#seccion` desde otra página, ScrollRestoration corre antes de que esta exista.
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView()
  }, [hash])

  return (
    <SitioLayout
      portada={
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 pt-10 pb-20 sm:px-6 md:pt-16 md:pb-24 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <p className="inline-block rounded-md border border-brand-accent px-3 py-1 text-xs font-bold text-brand-accent">
              Fiestas y eventos corporativos
            </p>
            <h1 className="mt-5 text-4xl font-bold leading-[1.05] text-balance sm:text-5xl lg:text-6xl">
              Sorteos en vivo, de la puerta al{' '}
              <span className="text-brand-accent">acta notarial</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-pretty text-white/80">
              Carga la lista de invitados, valida entradas con QR, proyecta el sorteo en pantalla
              grande y genera el acta en PDF.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button type="button" onClick={abrirDemo} className={ctaClaro}>
                Solicitar una demo
              </button>
              <Link to="/#como-funciona" className={ctaContorno}>
                Ver cómo funciona
              </Link>
            </div>
          </div>
          <BoletoGanador />
        </div>
      }
    >
      <section id="como-funciona" className="scroll-mt-6">
        <div className={seccion}>
          <h2 className={tituloSeccion}>Una noche de sorteo, de principio a fin</h2>
          <ol className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PASOS.map(([titulo, texto], i) => (
              <li key={titulo} className="rounded-2xl border border-border bg-card p-6">
                <span
                  aria-hidden
                  className="flex size-9 items-center justify-center rounded-full bg-brand-accent font-bold text-brand-night"
                >
                  {i + 1}
                </span>
                <h3 className="mt-4 text-lg font-bold tracking-tight">{titulo}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{texto}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="pantallas" className="scroll-mt-6 border-y border-border bg-card">
        <div className={seccion}>
          <h2 className={tituloSeccion}>Diez formas de mostrar al ganador</h2>
          <p className="mt-3 max-w-2xl leading-relaxed text-muted-foreground">
            Todas muestran el nombre, el ID (completo o los últimos cuatro), la empresa, el
            departamento o la ubicación, y el premio. Se eligen al crear cada sorteo, con tus
            colores y tu tipografía.
          </p>
          <ul className="mt-9 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
            {FORMATOS.map(([clave, nombre, descripcion], i) => (
              <li
                key={clave}
                className="overflow-hidden rounded-2xl border border-border bg-background"
              >
                <div
                  aria-hidden
                  className="flex h-24 items-center justify-center bg-brand-deep text-4xl font-bold tabular-nums text-white/85"
                >
                  {String(i + 1).padStart(2, '0')}
                </div>
                <p className="px-4 pt-3 text-sm font-bold">{nombre}</p>
                <p className="px-4 pt-1 pb-4 text-xs leading-relaxed text-muted-foreground">
                  {descripcion}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="funciones" className="scroll-mt-6">
        <div className={seccion}>
          <h2 className={tituloSeccion}>
            Todo lo que pasa entre la lista de invitados y el último premio
          </h2>
          <ul className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <li className="rounded-2xl bg-brand-accent p-7 text-brand-night sm:col-span-2">
              <WifiOff size={24} aria-hidden />
              <h3 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
                Listo aunque falle el internet
              </h3>
              <p className="mt-2 max-w-xl">
                La puerta, la consola y el proyector siguen funcionando dentro de la red local del
                salón y sincronizan cuando vuelve la conexión.
              </p>
            </li>
            {FUNCIONES.map((f) => (
              <li key={f.titulo} className="rounded-2xl border border-border bg-card p-6">
                <span className="inline-flex text-brand dark:text-brand-accent">{f.icono}</span>
                <h3 className="mt-3 font-bold tracking-tight">{f.titulo}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.texto}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="novedades" className="scroll-mt-6">
        <div className={seccion}>
          <h2 className={tituloSeccion}>Más que sortear: toda la noche en un solo lugar</h2>
          <ul className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {NOVEDADES.map((n) => (
              <li key={n.titulo} className="rounded-2xl bg-card p-6 shadow-sm">
                <span
                  className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    n.nuevo ? 'bg-brand/10 text-brand' : 'bg-muted text-muted-foreground'
                  }`}
                >
                  {n.nuevo ? 'Nuevo' : 'Próximamente'}
                </span>
                <span className="mt-3 flex text-brand dark:text-brand-accent">{n.icono}</span>
                <h3 className="mt-3 font-bold tracking-tight">{n.titulo}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{n.texto}</p>
              </li>
            ))}
            <li className="rounded-2xl bg-brand p-6 text-white">
              <h3 className="font-bold">¿Quieres verlo en tu evento?</h3>
              <p className="mt-2 text-sm">Pide una demostración de 20 minutos.</p>
              <button
                type="button"
                onClick={abrirDemo}
                className="mt-4 rounded-lg bg-brand-accent px-4 py-2 text-sm font-semibold text-brand-night"
              >
                Pedir demo
              </button>
            </li>
          </ul>
        </div>
      </section>

      <section id="gratis" className="scroll-mt-6 border-y border-border bg-card">
        <div className={`${seccion} flex flex-wrap items-center justify-between gap-6`}>
          <div className="max-w-2xl">
            <h2 className={tituloSeccion}>¿Solo necesitas sortear algo ahora?</h2>
            <p className="mt-3 leading-relaxed text-muted-foreground">
              Las herramientas gratis (ruleta, bombo, nombres pasando, amigo secreto y equipos) no
              piden cuenta. Escribes los nombres y sorteas.
            </p>
          </div>
          <Link to="/sorteo-gratis" className={ctaContorno}>
            Probar un sorteo gratis
          </Link>
        </div>
      </section>

      <Preguntas items={PREGUNTAS} />
      <LlamadaDemo
        accion={
          <button type="button" onClick={abrirDemo} className={ctaClaro}>
            Solicitar una demo
          </button>
        }
      />

      {demo && <SolicitarDemoModal onClose={cerrarDemo} />}
    </SitioLayout>
  )
}

const seccion = 'mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-20'
const tituloSeccion = 'max-w-2xl text-3xl font-bold tracking-tight text-balance'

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
            <p className="text-xs font-semibold text-muted-foreground ">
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
