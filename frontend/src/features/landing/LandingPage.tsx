import { useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Building2, Plus, Scale, Smartphone, Timer, Truck, WifiOff } from 'lucide-react'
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
import { MiniaturaFormato, MovilPuerta, MovilSortea, TombolaIlustrada } from './Ilustraciones'

/**
 * La página pública de Sorteo360, en `/`: para que nos encuentren. No hay registro propio: el
 * llamado es "Solicitar una demo" y la cuenta de cada cliente la crea la plataforma. Las imágenes
 * son ilustraciones, nunca capturas de la app ni datos de un cliente.
 */

const FUNCIONES: { icono: ReactNode; titulo: string; texto: string }[] = [
  {
    icono: <IconoProyector size={22} />,
    titulo: 'Diez formas de mostrar el sorteo',
    texto:
      'Ruleta, nombres pasando, tablero de ganadores, libreta, bombo, rodillos, cartas, letrero de estación, sobre dorado o cuadrícula. Cada sorteo elige la suya.',
  },
  {
    icono: <IconoMarca size={22} />,
    titulo: 'Con tu diseño',
    texto:
      'Tus colores, tu tipografía, tu logo y el marco de tu evento en la pantalla, los gafetes y los certificados.',
  },
  {
    icono: <IconoImportar size={22} />,
    titulo: 'La lista de participantes como la tengas',
    texto:
      'Excel, CSV o TXT, a mano, por API, por webhook o con un enlace a tu sistema de personal. Cada fila con problema se informa sin frenar la carga.',
  },
  {
    icono: <IconoCheckInQr size={22} />,
    titulo: 'Puertas y entrada',
    texto:
      'Puertas con nombre, lectura de QR o código de barras con el móvil o un lector, búsqueda por ID, cédula o nombre, y quién registró cada entrada.',
  },
  {
    icono: <Building2 size={22} />,
    titulo: 'Eventos con varios sorteos',
    texto:
      'Una fiesta con tres sorteos o un congreso con diez conferencias: la lista se carga una vez y cada sorteo decide quién participa.',
  },
  {
    icono: <Timer size={22} />,
    titulo: 'Presencia del ganador',
    texto:
      'Una cuenta de hasta 5 minutos en pantalla para que el ganador se presente. Quien no llega queda aparte, con su nota, para confirmarlo o descartarlo.',
  },
  {
    icono: <Smartphone size={22} />,
    titulo: 'Control remoto',
    texto:
      'El presentador sortea desde su teléfono y una segunda pantalla muestra el premio en juego.',
  },
  {
    icono: <Scale size={22} />,
    titulo: 'Reglas que se cumplen solas',
    texto:
      'Un premio por persona en todo el evento, uno por departamento, rondas por segmento, suplentes y exclusiones con motivo.',
  },
  {
    icono: <IconoActa size={22} />,
    titulo: 'Acta, certificados y entrega',
    texto:
      'Acta notarial en PDF, certificado para cada ganador, entrega con firma y código de canje, e informe en Excel.',
  },
  {
    icono: <Truck size={22} />,
    titulo: 'Proveedores',
    texto:
      'Cada proveedor registra a su personal, tú lo apruebas y cada persona recibe su credencial con QR y su horario de acceso.',
  },
]

const FORMATOS = [
  ['ruleta', 'Ruleta'],
  ['nombres', 'Nombres pasando'],
  ['tablero', 'Tablero de ganadores'],
  ['libreta', 'Libreta'],
  ['bombo', 'Bombo'],
  ['rodillos', 'Rodillos'],
  ['cartas', 'Cartas'],
  ['letrero', 'Letrero de estación'],
  ['sobre', 'Sobre dorado'],
  ['cuadricula', 'Cuadrícula que se apaga'],
] as const

const PASOS = [
  ['Prepara', 'Crea el evento, sus sorteos y premios, y carga la lista de participantes.'],
  ['Recibe', 'En la puerta se lee el QR, el código de barras o el ID de cada invitado.'],
  ['Sortea', 'Cada premio se sortea en vivo, desde la consola o el teléfono del presentador.'],
  ['Entrega', 'El ganador confirma su presencia, firma al recibir y el acta queda lista.'],
] as const

const PREGUNTAS = [
  [
    '¿Para qué eventos sirve?',
    'Fiestas de empresa, convenciones y congresos con varias conferencias, ferias, aniversarios y lanzamientos: cualquier evento con una lista de personas y premios que sortear.',
  ],
  [
    '¿Qué pasa si se cae el internet en el salón?',
    'Sorteo360 puede correr en una laptop dentro de la red del salón. La puerta guarda las entradas y las envía cuando vuelve la red.',
  ],
  [
    '¿Cómo sé que el sorteo es justo?',
    'Cada ganador lo elige el servidor al azar entre quienes cumplen las reglas y queda en la bitácora con la hora y quién sorteó. El acta en PDF lo lista todo para el notario.',
  ],
  [
    '¿Se conecta con nuestro sistema?',
    'Sí. Puede recibir la lista y las entradas por webhook, consultar tu sistema cuando alguien no está en la lista o traer la lista completa desde un enlace.',
  ],
  [
    '¿Cómo empiezo?',
    'Solicita una demo. Te mostramos la plataforma con tu tipo de evento y, si sigues, te creamos la cuenta con el acceso para tu equipo.',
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
  const [demo, setDemo] = useState(false)
  const botonDemo = (clase: string, texto = 'Solicitar una demo') => (
    <button type="button" onClick={() => setDemo(true)} className={clase}>
      {texto} <ArrowRight size={18} aria-hidden />
    </button>
  )

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="sticky top-0 z-20 border-b border-border bg-background/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link to="/" className="flex items-center" aria-label="Sorteo360, inicio">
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
            aria-label="Secciones"
            className="hidden gap-6 text-sm font-medium text-muted-foreground md:flex"
          >
            <a href="#pantallas" className="hover:text-foreground">
              Pantallas
            </a>
            <a href="#funciones" className="hover:text-foreground">
              Funciones
            </a>
            <a href="#como-funciona" className="hover:text-foreground">
              Cómo funciona
            </a>
            <a href="#preguntas" className="hover:text-foreground">
              Preguntas
            </a>
          </nav>
          <div className="flex items-center gap-2">
            <Link
              to="/app"
              className="rounded-lg px-4 py-2 text-sm font-bold hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              Entrar
            </Link>
            {botonDemo(
              'hidden items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-sm font-bold text-(--brand-primary-contrast) hover:bg-brand-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:inline-flex',
            )}
          </div>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 -top-24 -z-10 h-96 bg-[radial-gradient(ellipse_at_top,color-mix(in_oklab,var(--brand-accent)_16%,transparent),transparent_70%)]"
          />
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 md:py-24 lg:grid-cols-[1.08fr_0.92fr]">
            <div>
              <p className="inline-flex items-center rounded-full border border-border bg-card px-3 py-1 text-xs font-semibold tracking-wide text-brand">
                Plataforma de sorteos y eventos en vivo
              </p>
              <h1 className="mt-5 text-4xl font-black leading-[1.04] tracking-tight text-balance lg:text-6xl">
                Sorteos en vivo para eventos que se recuerdan
              </h1>
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-pretty text-muted-foreground">
                Sorteo360 lleva la rifa de tu evento de principio a fin: la lista de participantes,
                la entrada por la puerta, el sorteo en pantalla grande, la presencia del ganador, la
                entrega y el acta para el notario.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                {botonDemo(
                  'inline-flex items-center gap-2 rounded-lg bg-brand px-6 py-3 font-bold text-(--brand-primary-contrast) shadow-sm transition-colors hover:bg-brand-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand',
                )}
                <a
                  href="#pantallas"
                  className="inline-flex items-center rounded-lg border border-border bg-card px-6 py-3 font-bold transition-colors hover:bg-muted"
                >
                  Ver las pantallas
                </a>
              </div>
            </div>
            <TombolaIlustrada />
          </div>
        </section>

        <section id="pantallas" className="scroll-mt-20 border-y border-border bg-card">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-20">
            <p className="text-xs font-semibold tracking-wider text-brand uppercase">
              Proyección en vivo
            </p>
            <h2 className="mt-2 max-w-2xl text-3xl font-black tracking-tight text-balance">
              Diez formas de mostrar al ganador
            </h2>
            <p className="mt-3 max-w-2xl text-muted-foreground">
              Todas muestran el nombre, el ID (completo o los últimos cuatro), la empresa, el
              departamento o la ubicación, y el premio. Se eligen al crear cada sorteo, con tus
              colores y tu tipografía.
            </p>
            <ul className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
              {FORMATOS.map(([clave, nombre]) => (
                <li
                  key={clave}
                  className="rounded-xl border border-border bg-background p-3 text-center transition-colors hover:border-brand/40"
                >
                  <div className="aspect-[3/2] rounded-lg bg-muted/60 p-2">
                    <MiniaturaFormato formato={clave} />
                  </div>
                  <p className="mt-2.5 text-sm font-semibold">{nombre}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 md:grid-cols-2 md:py-20">
          <div className="flex justify-center gap-6 rounded-2xl border border-border bg-card p-6 sm:p-8">
            <MovilSortea />
            <MovilPuerta />
          </div>
          <div>
            <p className="text-xs font-semibold tracking-wider text-brand uppercase">
              Operación móvil
            </p>
            <h2 className="mt-2 text-3xl font-black tracking-tight text-balance">
              El teléfono sortea y el teléfono recibe
            </h2>
            <p className="mt-4 leading-relaxed text-muted-foreground">
              El presentador lleva el control en la mano: elige el premio, sortea y pasa al
              siguiente mientras el salón lo ve en la pantalla grande. En la puerta, cualquier
              teléfono lee el QR o el código de barras y dice al instante si la persona entró, por
              qué puerta y a qué hora.
            </p>
          </div>
        </section>

        <section id="funciones" className="scroll-mt-20 border-t border-border bg-card">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-20">
            <p className="text-xs font-semibold tracking-wider text-brand uppercase">
              Capacidades
            </p>
            <h2 className="mt-2 max-w-2xl text-3xl font-black tracking-tight text-balance">
              Todo lo que pasa entre la lista de invitados y el último premio
            </h2>
            <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FUNCIONES.map((f) => (
                <li
                  key={f.titulo}
                  className="rounded-xl border border-border bg-background p-6 transition-colors hover:border-brand/40"
                >
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-lg bg-brand/10 text-brand dark:text-brand-accent">
                    {f.icono}
                  </span>
                  <h3 className="mt-4 text-lg font-bold tracking-tight">{f.titulo}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.texto}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="como-funciona" className="scroll-mt-20">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-20">
            <h2 className="text-3xl font-black">Cómo funciona</h2>
            <ol className="mt-10 grid gap-6 md:grid-cols-4">
              {PASOS.map(([titulo, texto], i) => (
                <li key={titulo} className="border-t-4 border-brand pt-5">
                  <span className="text-sm font-bold text-brand">Paso {i + 1}</span>
                  <h3 className="mt-1 text-xl font-bold">{titulo}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{texto}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="px-4 pb-16 sm:px-6 md:pb-24">
          <div className="mx-auto flex max-w-6xl flex-col gap-6 rounded-3xl bg-brand-deep p-8 text-white md:flex-row md:items-center md:p-12">
            <span className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/10">
              <WifiOff size={28} />
            </span>
            <div className="flex-1">
              <h2 className="text-2xl font-black sm:text-3xl">Listo aunque falle el internet</h2>
              <p className="mt-2 max-w-2xl text-white/75">
                La puerta, la consola y el proyector siguen funcionando dentro de la red del salón.
              </p>
            </div>
            {botonDemo(
              'inline-flex items-center gap-2 self-start rounded-lg bg-white px-6 py-3 font-bold text-brand-deep hover:bg-white/90 md:self-center',
            )}
          </div>
        </section>

        <section id="preguntas" className="scroll-mt-20 border-t border-border">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 md:py-20 lg:grid-cols-[1fr_1.6fr]">
            <h2 className="text-3xl font-black text-balance">Preguntas frecuentes</h2>
            <div className="divide-y divide-border border-y border-border">
              {PREGUNTAS.map(([pregunta, respuesta]) => (
                <details key={pregunta} className="group py-5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold [&::-webkit-details-marker]:hidden">
                    {pregunta}
                    <Plus
                      size={18}
                      aria-hidden
                      className="shrink-0 text-muted-foreground transition-transform group-open:rotate-45"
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
          <nav aria-label="Legal" className="flex gap-4">
            <Link to="/terminos" className="hover:text-foreground">
              Términos de uso
            </Link>
            <Link to="/privacidad" className="hover:text-foreground">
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
        <div className="space-y-3 text-sm">
          <p className="font-semibold">Recibimos tu solicitud.</p>
          <p>Te escribimos a {form.correo} para agendar la demo.</p>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-brand px-5 py-2 text-sm font-bold text-(--brand-primary-contrast) hover:bg-brand-deep"
            >
              Cerrar
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Nombre" required>
              <TextInput
                value={form.nombre}
                onChange={set('nombre')}
                required
                autoComplete="name"
              />
            </Field>
            <Field label="Empresa" required>
              <TextInput
                value={form.empresa}
                onChange={set('empresa')}
                required
                autoComplete="organization"
              />
            </Field>
            <Field label="Correo" required>
              <TextInput
                type="email"
                value={form.correo}
                onChange={set('correo')}
                required
                autoComplete="email"
              />
            </Field>
            <Field label="Teléfono">
              <TextInput
                type="tel"
                value={form.telefono}
                onChange={set('telefono')}
                autoComplete="tel"
              />
            </Field>
          </div>
          <Field label="Tipo de evento" required>
            <select
              aria-label="Tipo de evento"
              value={form.tipo}
              onChange={set('tipo')}
              className="select-chevron h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground"
            >
              {TIPOS_DE_EVENTO.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Fecha aproximada">
              <TextInput type="date" value={form.fecha} onChange={set('fecha')} />
            </Field>
            <Field label="Personas">
              <TextInput
                type="number"
                min={1}
                inputMode="numeric"
                value={form.personas}
                onChange={set('personas')}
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
            className="absolute -left-[9999px] h-px w-px opacity-0"
          />
          <Field label="Algo más que debamos saber">
            <TextArea rows={3} value={form.mensaje} onChange={set('mensaje')} />
          </Field>
          {enviar.error != null && <ErrorNote error={enviar.error} />}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-border px-4 py-2 text-sm font-bold hover:bg-muted"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={enviar.isPending}
              className="rounded-lg bg-brand px-5 py-2 text-sm font-bold text-(--brand-primary-contrast) hover:bg-brand-deep disabled:opacity-50"
            >
              {enviar.isPending ? 'Enviando…' : 'Enviar solicitud'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  )
}
