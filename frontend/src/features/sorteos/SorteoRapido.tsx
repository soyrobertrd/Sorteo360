import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api'
import { ApiError } from '@/api/client'
import {
  QUICK_RAFFLE_MAX_PARTICIPANTS as MAX_PERSONAS,
  QUICK_RAFFLE_MAX_PRIZES as MAX_PREMIOS,
  type QuickRaffleResult,
} from '@/api/types'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/CopyButton'
import { ErrorNote } from '@/components/ui/Feedback'
import { Field, TextArea } from '@/components/ui/Field'
import { descargarBlob } from '@/lib/download'
import { useGuardado } from '@/lib/useGuardado'
import { EscenarioSorteo } from './EscenarioSorteo'
import { compartirImagen, imagenResultado } from './imagenResultado'
import { nombresDeArchivo } from './nombresDeArchivo'
import { ctaPrimario } from './SitioLayout'

const MAX_TEXTO = 80
const MAX_ARCHIVO = 100_000

const lineas = (texto: string) =>
  texto
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)

/** Pegar desde WhatsApp o Excel trae viñetas y números: "1. Ana", "- Ana", "• Ana". */
const sinViñeta = (l: string) => l.replace(/^\s*(?:\d{1,3}[.)-]|[-•*·])\s+/, '')

/** "2x Cena" son dos premios iguales: así se escribe una cantidad. */
const conCantidad = (l: string) => {
  const m = /^(\d{1,2})\s*[x×]\s+(.+)$/i.exec(l)
  return m ? Array<string>(Number(m[1])).fill(m[2]) : [l]
}

const faltan = (iso: string) => {
  const min = Math.max(1, Math.ceil((Date.parse(iso) - Date.now()) / 60_000))
  return min >= 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min} min`
}

const reducirMovimiento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

const GUARDADO = 'sorteo360.sorteo-gratis'

/** El último resultado de este navegador: recargar la página no puede perder a los ganadores. */
function resultadoGuardado(): QuickRaffleResult | null {
  try {
    const r = JSON.parse(localStorage.getItem(GUARDADO) ?? 'null') as QuickRaffleResult | null
    return r && Date.parse(r.nextAvailableAt) > Date.now() ? r : null
  } catch {
    return null
  }
}

/** La herramienta de sorteo sin registro de `/sorteo-gratis`. */
export function SorteoRapido() {
  const qc = useQueryClient()
  const [personasTxt, setPersonasTxt] = useGuardado('sorteo360.sorteo-gratis.personas', '')
  const [premiosTxt, setPremiosTxt] = useGuardado('sorteo360.sorteo-gratis.premios', '')
  const [website, setWebsite] = useState('') // trampa para bots
  const [resultado, setResultado] = useState(resultadoGuardado)
  const [escenario, setEscenario] = useState(false)
  const titulo = useRef<HTMLHeadingElement>(null)
  const [errorArchivo, setErrorArchivo] = useState<string | null>(null)

  const personas = lineas(personasTxt)
  const premios = lineas(premiosTxt).flatMap(conCantidad)

  const estado = useQuery({
    queryKey: ['quick-raffle-status'],
    queryFn: () => api.quickRaffleStatus(),
  })
  const sortear = useMutation({
    mutationFn: () =>
      api.drawQuickRaffle({
        participants: personas,
        prizes: premios,
        website,
      }),
    onSuccess: (r) => {
      setResultado(r)
      try {
        localStorage.setItem(GUARDADO, JSON.stringify(r))
      } catch {
        // Sin almacenamiento (modo privado lleno) el resultado solo vive en la pantalla.
      }
      setEscenario(!reducirMovimiento())
      void qc.invalidateQueries({ queryKey: ['quick-raffle-status'] })
    },
    onError: (e) => {
      // Otra pestaña o el mismo cupo ya gastado: el estado dice hasta cuándo.
      if (e instanceof ApiError && e.code === 'QUICK_RAFFLE_LOCKED')
        void qc.invalidateQueries({ queryKey: ['quick-raffle-status'] })
    },
  })

  // El formulario desaparece al sortear: el foco pasa al resultado, no se pierde.
  useEffect(() => {
    if (sortear.isSuccess && !escenario) titulo.current?.focus()
  }, [sortear.isSuccess, escenario])

  const repetidos = new Set(personas.map((n) => n.toLowerCase())).size !== personas.length
  const largo = [...personas, ...premios].some((t) => t.length > MAX_TEXTO)
  const problema =
    personas.length > MAX_PERSONAS
      ? `Máximo ${MAX_PERSONAS} participantes.`
      : premios.length > MAX_PREMIOS
        ? `Máximo ${MAX_PREMIOS} premios.`
        : premios.length > personas.length
          ? 'No puede haber más premios que participantes.'
          : repetidos
            ? 'Hay nombres repetidos: agrega un apellido o una inicial para distinguirlos.'
            : largo
              ? `Cada nombre o premio admite hasta ${MAX_TEXTO} caracteres.`
              : null
  const bloqueado = estado.data?.available === false
  const listo = personas.length > 0 && premios.length > 0 && !problema && !bloqueado

  const enviar = (e: FormEvent) => {
    e.preventDefault()
    if (listo) sortear.mutate()
  }
  const siguiente = estado.data?.nextAvailableAt ?? resultado?.nextAvailableAt
  const hasta = siguiente
    ? new Date(siguiente).toLocaleString('es-DO', {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : null
  const sorteadoEl = resultado
    ? new Date(Date.parse(resultado.nextAvailableAt) - 24 * 3_600_000).toLocaleString('es-DO', {
        dateStyle: 'long',
        timeStyle: 'short',
      })
    : ''
  const textoResultado = resultado
    ? [`Sorteo del ${sorteadoEl}`, ...resultado.winners.map((w) => `${w.prize}: ${w.winner}`)].join(
        '\n',
      )
    : ''
  const quitarRepetidos = () => {
    const vistos = new Map(personas.map((n) => [n.toLowerCase(), n]))
    setPersonasTxt([...vistos.values()].join('\n'))
  }
  // Se agrega a lo escrito: cargar un archivo nunca borra la lista.
  const cargarArchivo = async (archivo: File | undefined) => {
    if (!archivo) return
    if (archivo.size > MAX_ARCHIVO) {
      setErrorArchivo(`El archivo es muy grande: se admiten ${MAX_PERSONAS} nombres.`)
      return
    }
    setErrorArchivo(null)
    const nuevos = nombresDeArchivo(await archivo.arrayBuffer(), archivo.name)
    setPersonasTxt([...personas, nuevos].filter(Boolean).join('\n'))
  }
  const ejemplo = () => {
    setPersonasTxt('Ana Pérez\nLuis Gómez\nMarta Díaz\nJosé Núñez\nCarla Reyes')
    setPremiosTxt('Una cena para dos\nUn bono de regalo')
  }

  return (
    <form onSubmit={enviar} className="mt-8 space-y-5" noValidate>
      {bloqueado && !resultado && (
        <div role="status" className="rounded-lg border border-border bg-card p-4 text-sm">
          <p className="font-bold">Ya hiciste tu sorteo gratis de hoy.</p>
          <p className="mt-1 text-muted-foreground">
            Podrás hacer otro
            {siguiente ? ` en ${faltan(siguiente)} (${hasta})` : ' pasadas 24 horas'}. Para sortear
            sin límite,{' '}
            <Link
              to="/?demo=1"
              className="font-semibold text-brand-deep underline dark:text-brand-accent"
            >
              pide una demo
            </Link>
            .
          </p>
        </div>
      )}
      <div className="grid items-start gap-5 md:grid-cols-2 lg:grid-cols-3">
        {/* Con resultado, en móvil las listas se quitan para que los ganadores queden arriba. */}
        <div className={resultado ? 'max-lg:hidden' : 'space-y-2'}>
          <Field
            label={
              resultado ? 'Participaron' : `Participantes (${personas.length}/${MAX_PERSONAS})`
            }
            hint={resultado ? undefined : 'Uno por línea.'}
          >
            <TextArea
              rows={12}
              value={personasTxt}
              onChange={(e) => setPersonasTxt(e.target.value)}
              onPaste={(e) => {
                // Se limpia solo lo pegado: viñetas fuera, y sin nombres repetidos con lo ya escrito.
                const pegado = e.clipboardData.getData('text')
                if (!pegado.includes('\n')) return
                e.preventDefault()
                const vistos = new Set(personas.map((n) => n.toLowerCase()))
                const nuevos = lineas(pegado.split('\n').map(sinViñeta).join('\n')).filter(
                  (n) => !vistos.has(n.toLowerCase()) && vistos.add(n.toLowerCase()),
                )
                setPersonasTxt([...personas, ...nuevos].join('\n'))
              }}
              readOnly={!!resultado}
              disabled={bloqueado && !resultado}
              placeholder={'Ana Pérez\nLuis Gómez\nMarta Díaz'}
              aria-invalid={personas.length > MAX_PERSONAS}
            />
          </Field>
          {!resultado && !bloqueado && (
            <label className="inline-block cursor-pointer rounded-sm text-sm font-semibold underline focus-within:outline-2 focus-within:outline-offset-4 focus-within:outline-brand">
              Cargar desde un archivo (.txt o .csv)
              <input
                type="file"
                accept=".txt,.csv,text/plain,text/csv"
                className="sr-only"
                onChange={(e) => {
                  void cargarArchivo(e.target.files?.[0])
                  e.target.value = ''
                }}
              />
            </label>
          )}
          {errorArchivo && (
            <p role="alert" className="text-sm font-medium text-rose-600">
              {errorArchivo}
            </p>
          )}
        </div>
        <div className={resultado ? 'max-lg:hidden' : undefined}>
          <Field
            label={resultado ? 'Se sorteó' : `Premios (${premios.length}/${MAX_PREMIOS})`}
            hint={resultado ? undefined : 'Uno por línea. Para repetir uno, escribe 2x Cena.'}
          >
            <TextArea
              rows={12}
              value={premiosTxt}
              onChange={(e) => setPremiosTxt(e.target.value)}
              readOnly={!!resultado}
              disabled={bloqueado && !resultado}
              placeholder={'Una cena para dos\nUn bono de regalo'}
              aria-invalid={premios.length > MAX_PREMIOS}
            />
          </Field>
        </div>
        <div className="space-y-3 md:col-span-2 lg:col-span-1">
          {resultado ? (
            <>
              <h2
                ref={titulo}
                tabIndex={-1}
                className="text-2xl font-black tracking-tight lg:text-lg"
              >
                Resultado del sorteo
              </h2>
              <ol aria-live="polite" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
                {resultado.winners.map((w, i) => (
                  <li
                    key={i}
                    className="flex items-center gap-3 rounded-lg border border-l-4 border-brand/30 border-l-brand-accent bg-card p-4"
                  >
                    <span
                      aria-hidden
                      className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-black text-white"
                    >
                      {i + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold break-words text-muted-foreground">
                        {w.prize}
                      </p>
                      <p className="mt-0.5 text-2xl font-black break-words">{w.winner}</p>
                    </div>
                  </li>
                ))}
              </ol>
              <div className="flex flex-wrap gap-2">
                <CopyButton value={textoResultado} label="Copiar resultado" />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    descargarBlob(
                      new Blob([textoResultado], { type: 'text/plain;charset=utf-8' }),
                      'resultado-sorteo.txt',
                    )
                  }
                >
                  Descargar
                </Button>
                {'share' in navigator && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    // Cerrar la hoja de compartir rechaza la promesa: no es un error.
                    onClick={() => void navigator.share({ text: textoResultado }).catch(() => {})}
                  >
                    Compartir
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={async () => {
                    const img = await imagenResultado(
                      'Ganadores del sorteo',
                      resultado.winners.map((w) => ({ etiqueta: w.prize, valor: w.winner })),
                    )
                    if (img) await compartirImagen(img, 'ganadores.png', descargarBlob)
                  }}
                >
                  Imagen para compartir
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setEscenario(true)}
                >
                  Ver animación
                </Button>
              </div>
              {escenario && (
                <EscenarioSorteo
                  titulo="Sorteo de premios"
                  pasos={resultado.winners.map((w) => ({ etiqueta: w.prize, valores: [w.winner] }))}
                  nombres={personas.length ? personas : resultado.winners.map((w) => w.winner)}
                  onClose={() => setEscenario(false)}
                />
              )}
            </>
          ) : (
            <>
              <h2 className="text-sm font-bold">Resultado</h2>
              <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                Aquí aparecen los ganadores.
              </p>
            </>
          )}
        </div>
      </div>

      {resultado ? (
        <>
          <p className="text-sm text-muted-foreground">Sorteado el {sorteadoEl}.</p>
          <div className="rounded-lg border border-border bg-card p-5">
            <p className="font-bold">¿Quieres sortear sin límite en tu evento?</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Con Sorteo360 tu sorteo queda listo para un evento real:
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
              <li>Lista de participantes y entrada con QR.</li>
              <li>Sorteo en pantalla grande, con ruleta o nombres pasando.</li>
              <li>Acta notarial en PDF para dar fe del resultado.</li>
            </ul>
            <Link
              to="/?demo=1"
              className={`${ctaPrimario} mt-4 max-sm:w-full max-sm:justify-center`}
            >
              Solicitar una demo
            </Link>
          </div>
          {hasta && (
            <p className="text-sm text-muted-foreground">
              Podrás hacer otro sorteo gratis en {faltan(siguiente!)} ({hasta}).
            </p>
          )}
        </>
      ) : (
        <>
          {/* Trampa para bots: fuera de la vista y del foco. */}
          <div aria-hidden className="absolute -left-[9999px]">
            <input
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
          </div>
          {problema && (
            <p role="alert" className="text-sm font-medium text-rose-600">
              {problema}
            </p>
          )}
          {repetidos && (
            <Button type="button" variant="outline" size="sm" onClick={quitarRepetidos}>
              Quitar repetidos
            </Button>
          )}
          {!bloqueado && !personasTxt && !premiosTxt && (
            <Button type="button" variant="outline" size="sm" onClick={ejemplo}>
              Probar con un ejemplo
            </Button>
          )}
          {sortear.error && <ErrorNote error={sortear.error} />}
          <div className="max-sm:sticky max-sm:bottom-0 max-sm:z-10 max-sm:-mx-4 max-sm:bg-card max-sm:px-4 max-sm:py-3">
            <Button
              type="submit"
              size="lg"
              className="max-sm:w-full"
              disabled={!listo || sortear.isPending}
            >
              {sortear.isPending ? 'Sorteando…' : 'Sortear ahora'}
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">
            Un sorteo gratis cada 24 horas por conexión. No pedimos registro ni guardamos tu lista.
          </p>
        </>
      )}
    </form>
  )
}
