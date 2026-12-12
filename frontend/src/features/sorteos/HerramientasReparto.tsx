import { useState, type FormEvent } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { api } from '@/api'
import {
  QUICK_SPLIT_MAX_LINES as MAXIMO,
  type QuickSplitMode,
  type QuickSplitView,
} from '@/api/types'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/CopyButton'
import { ErrorNote } from '@/components/ui/Feedback'
import { Field, TextArea, TextInput } from '@/components/ui/Field'
import { descargarBlob } from '@/lib/download'
import { useGuardado } from '@/lib/useGuardado'
import { EscenarioSorteo } from './EscenarioSorteo'
import { compartirImagen, imagenResultado } from './imagenResultado'

const MAX_TEXTO = 80

const MODOS: Record<QuickSplitMode, { ayuda: string; boton: string; minimo: number }> = {
  secret_friend: {
    ayuda:
      'Cada persona recibe un enlace propio que le dice a quién le regala. Envíalo solo a su dueño y no lo abras tú.',
    boton: 'Sortear amigo secreto',
    minimo: 3,
  },
  teams: {
    ayuda: 'Para el baloncesto, el trabajo en grupo o la dinámica: equipos parejos al azar.',
    boton: 'Armar equipos',
    minimo: 2,
  },
  turns: {
    ayuda: 'Decide quién expone, juega o habla primero, segundo y así hasta el último.',
    boton: 'Sortear el orden',
    minimo: 2,
  },
  topics: {
    ayuda:
      'Qué capítulo, tema o tarea le toca a cada quien. Si sobran temas, alguien lleva varios; si sobra gente, se comparten.',
    boton: 'Repartir',
    minimo: 1,
  },
}

const lineas = (texto: string) =>
  texto
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)

const cuando = (iso: string) =>
  new Date(iso).toLocaleString('es-DO', { dateStyle: 'medium', timeStyle: 'short' })

const enlace = (tipo: 'angelito' | 'reparto', id: string) =>
  `${window.location.origin}/sorteo-gratis#${tipo}=${id}`

/** Equipos y turnos llegan sin nombre de grupo: se numeran aquí. */
const titulo = (vista: QuickSplitView, i: number) =>
  vista.groups[i].name ?? `${vista.mode === 'teams' ? 'Equipo' : 'Turno'} ${i + 1}`

function Bloques({ vista }: { vista: QuickSplitView }) {
  // Amigo secreto sin `shareId` es la vista de quien organiza: enlaces, nunca parejas.
  const enlaces = vista.mode === 'secret_friend' && vista.shareId === null
  return (
    <ul aria-live="polite" className="grid gap-3 sm:grid-cols-2">
      {vista.groups.map((g, i) => (
        <li
          key={i}
          className="rounded-lg border border-l-4 border-brand/30 border-l-brand-accent bg-card p-4"
        >
          <p className="text-xs font-bold tracking-wide break-words text-muted-foreground uppercase">
            {titulo(vista, i)}
          </p>
          {enlaces ? (
            <CopyButton
              value={enlace('angelito', g.items[0])}
              aria-label={`Copiar el enlace de ${g.name}`}
              className="mt-2"
            />
          ) : (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {g.items.map((item, j) => (
                <span
                  key={j}
                  className={
                    g.items.length === 1
                      ? 'text-xl font-black break-words'
                      : 'rounded-full bg-brand/10 px-2.5 py-0.5 text-sm font-bold break-words'
                  }
                >
                  {item}
                </span>
              ))}
            </div>
          )}
        </li>
      ))}
    </ul>
  )
}

function Acciones({ vista }: { vista: QuickSplitView }) {
  const texto = vista.groups.map((g, i) => `${titulo(vista, i)}: ${g.items.join(', ')}`).join('\n')
  return (
    <div className="flex flex-wrap gap-2">
      <CopyButton value={texto} label="Copiar resultado" />
      <CopyButton value={enlace('reparto', vista.shareId!)} label="Copiar enlace del resultado" />
      {vista.mode !== 'secret_friend' && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={async () => {
            const img = await imagenResultado(
              'Resultado del sorteo',
              vista.groups.map((g, i) => ({
                etiqueta: titulo(vista, i),
                valor: g.items.join(', '),
              })),
            )
            if (img) await compartirImagen(img, 'resultado.png', descargarBlob)
          }}
        >
          Imagen para compartir
        </Button>
      )}
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() =>
          descargarBlob(new Blob([texto], { type: 'text/plain;charset=utf-8' }), 'reparto.txt')
        }
      >
        Descargar
      </Button>
    </div>
  )
}

function Animacion({ vista, onClose }: { vista: QuickSplitView; onClose: () => void }) {
  // Amigo secreto: las parejas no salen en pantalla, solo se barajan los nombres.
  const secreto = vista.mode === 'secret_friend'
  return (
    <EscenarioSorteo
      titulo={secreto ? 'Amigo secreto' : 'Sorteo al azar'}
      pasos={
        secreto
          ? [{ etiqueta: 'Mezclando nombres', valores: ['¡Los enlaces están listos!'] }]
          : vista.groups.map((g, i) => ({ etiqueta: titulo(vista, i), valores: g.items }))
      }
      nombres={
        secreto ? vista.groups.map((g) => g.name ?? '') : vista.groups.flatMap((g) => g.items)
      }
      onClose={onClose}
    />
  )
}

/** Una de las herramientas de reparto. Se monta con `key={modo}`: cada modo guarda lo suyo. */
export function Reparto({ modo }: { modo: QuickSplitMode }) {
  const { ayuda, boton, minimo } = MODOS[modo]
  const [personasTxt, setPersonasTxt] = useGuardado('sorteo360.repartos.personas', '')
  const [temasTxt, setTemasTxt] = useGuardado('sorteo360.repartos.temas', '')
  const [cuantos, setCuantos] = useGuardado('sorteo360.repartos.equipos', '2')
  const [website, setWebsite] = useState('') // trampa para bots
  const [guardado, setGuardado] = useGuardado<QuickSplitView | null>(
    `sorteo360.repartos.resultado.${modo}`,
    null,
  )
  // Vencido, el servidor ya lo borró y el cupo vuelve.
  const [ahora] = useState(Date.now)
  const vista = guardado && Date.parse(guardado.expiresAt) > ahora ? guardado : null
  const sortear = useMutation({
    mutationFn: () =>
      api.drawQuickSplit({
        mode: modo,
        participants: lineas(personasTxt),
        topics: modo === 'topics' ? lineas(temasTxt) : [],
        teams: modo === 'teams' ? Number(cuantos) : null,
        website,
      }),
    onSuccess: (r) => {
      setGuardado(r)
      setEscenario(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    },
  })
  const [escenario, setEscenario] = useState(false)

  const personas = lineas(personasTxt)
  const temas = modo === 'topics' ? lineas(temasTxt) : []
  const n = Number(cuantos)
  const problema =
    personas.length > MAXIMO || temas.length > MAXIMO
      ? `Máximo ${MAXIMO} líneas.`
      : [...personas, ...temas].some((t) => t.length > MAX_TEXTO)
        ? `Cada línea admite hasta ${MAX_TEXTO} caracteres.`
        : new Set(personas.map((p) => p.toLowerCase())).size !== personas.length
          ? 'Hay nombres repetidos: agrega un apellido o una inicial para distinguirlos.'
          : modo === 'teams' &&
              personas.length >= minimo &&
              !(Number.isInteger(n) && n >= 2 && n <= personas.length)
            ? `Elige entre 2 y ${personas.length} equipos.`
            : null
  const listo =
    !vista && personas.length >= minimo && !problema && (modo !== 'topics' || temas.length > 0)

  const enviar = (e: FormEvent) => {
    e.preventDefault()
    if (listo) sortear.mutate()
  }

  return (
    <form onSubmit={enviar} className="mt-6 space-y-5" noValidate>
      <p className="max-w-3xl text-muted-foreground">{ayuda}</p>
      <div className="grid items-start gap-5 md:grid-cols-2">
        <div className="space-y-4">
          <Field
            label={`Participantes (${personas.length})`}
            hint={`Uno por línea, mínimo ${minimo}.`}
          >
            <TextArea
              rows={10}
              value={personasTxt}
              onChange={(e) => setPersonasTxt(e.target.value)}
              placeholder={'Ana Pérez\nLuis Gómez\nMarta Díaz'}
            />
          </Field>
          {modo === 'topics' && (
            <Field label={`Capítulos o temas (${temas.length})`} hint="Uno por línea.">
              <TextArea
                rows={8}
                value={temasTxt}
                onChange={(e) => setTemasTxt(e.target.value)}
                placeholder={'Capítulo 1\nCapítulo 2\nCapítulo 3'}
              />
            </Field>
          )}
          {modo === 'teams' && (
            <Field label="Cantidad de equipos">
              <TextInput
                type="number"
                min={2}
                value={cuantos}
                onChange={(e) => setCuantos(e.target.value)}
              />
            </Field>
          )}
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
          {sortear.error && <ErrorNote error={sortear.error} />}
          <Button
            type="submit"
            size="lg"
            className="max-sm:w-full"
            disabled={!listo || sortear.isPending}
          >
            {sortear.isPending ? 'Sorteando…' : boton}
          </Button>
          <p className="text-sm text-muted-foreground">
            Un sorteo de este tipo cada 24 horas por conexión. La lista y el resultado se guardan 24
            horas y luego se borran.
          </p>
        </div>

        <div className="space-y-3">
          <h2 className="text-sm font-bold">Resultado</h2>
          {vista ? (
            <>
              <Bloques vista={vista} />
              {vista.shareId && <Acciones vista={vista} />}
              <Button type="button" variant="outline" size="sm" onClick={() => setEscenario(true)}>
                Ver animación
              </Button>
              {escenario && <Animacion vista={vista} onClose={() => setEscenario(false)} />}
              <p role="status" className="text-sm text-muted-foreground">
                Disponible hasta {cuando(vista.expiresAt)}; desde entonces podrás sortear otra vez.
              </p>
            </>
          ) : (
            <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              Aquí aparece el reparto.
            </p>
          )}
        </div>
      </div>
    </form>
  )
}

/** Lo que ve quien abre un enlace: su amigo secreto o el resultado compartido. */
export function RepartoCompartido({ id, secreto }: { id: string; secreto: boolean }) {
  const [visto, setVisto] = useState(false)
  const [escenario, setEscenario] = useState(false)
  const reparto = useQuery({
    queryKey: ['quick-split', id],
    queryFn: () => api.getQuickSplit(id),
    retry: false,
  })
  if (reparto.error) return <ErrorNote error={reparto.error} />
  const vista = reparto.data
  if (!vista) return <p className="mt-8 text-sm text-muted-foreground">Cargando…</p>
  if (!secreto)
    return (
      <div className="mt-8 space-y-3">
        <Bloques vista={vista} />
        <Acciones vista={vista} />
      </div>
    )
  const pareja = vista.groups[0]
  return (
    <div className="mt-8 max-w-md rounded-lg border border-brand/30 bg-card p-6 text-center">
      <p className="font-bold break-words">Hola, {pareja.name}.</p>
      {visto ? (
        <>
          <p className="mt-3 text-sm text-muted-foreground">Te toca regalarle a</p>
          <p className="mt-1 text-3xl font-black break-words">{pareja.items[0]}</p>
          {escenario && (
            <EscenarioSorteo
              titulo="Tu amigo secreto"
              pasos={[{ etiqueta: 'Te toca regalarle a', valores: [pareja.items[0]] }]}
              // El enlace solo conoce a su pareja: por la ruleta no pasan nombres de nadie.
              nombres={['¿Quién será?', '🎁', '🤫']}
              onClose={() => setEscenario(false)}
            />
          )}
        </>
      ) : (
        <Button
          type="button"
          size="lg"
          className="mt-4"
          onClick={() => {
            setVisto(true)
            setEscenario(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)
          }}
        >
          Ver a quién le regalo
        </Button>
      )}
    </div>
  )
}
