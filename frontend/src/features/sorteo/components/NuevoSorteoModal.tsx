import { useState, useMemo, type FormEvent } from 'react'
import { Calendar, Plus, Link2 } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { api } from '@/api'
import { toUpdateRaffleRequest } from '../raffleRequest'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Field, TextArea, TextInput } from '@/components/ui/Field'
import { ErrorNote } from '@/components/ui/Feedback'
import { useEventosList } from '@/features/eventos/hooks'
import { useFeatureSwitches } from '@/features/admin/hooks'
import { setRaffleBranding, useBranding } from '@/lib/branding'
import { formatDate } from '@/lib/format'
import { raffleKeys, useAllRaffles, useCreateRaffle, useRaffleList } from '../hooks'
import { useEventosConSorteos } from '../eventosPadre'
import { disenoDePlantilla, FORMATOS, type FormatoPantalla } from '../diseno'
import { EmpresaAnfitriona } from './EmpresaAnfitriona'
import { estadoVinculoEvento } from './ReglaGanadoresEventoCard'
import type { RaffleKind } from '@/api/types'
import { TIPOS_DE_SORTEO, tipoDeSorteo } from '../tiposDeSorteo'
import { tipoDeEvento } from '../tiposDeEvento'

interface NuevoSorteoModalProps {
  onClose: () => void
  /** El sorteo se direcciona por su evento, así que eso es lo que devuelve. */
  onCreated: (eventId: string) => void
  /** El evento al que pertenecerá el sorteo; si viene desde su ficha queda fijo en ese evento. */
  eventoPadreId?: string
  /** Variedad preseleccionada al abrir desde `/app`. */
  tipoInicial?: RaffleKind
}

/** El diseño de pantallas de la empresa, para que el sorteo nuevo arranque con él; sin plantilla, vacío. */
async function plantillaDeLaEmpresa(): Promise<Record<string, unknown>> {
  try {
    return disenoDePlantilla((await api.getScreenTemplate()).template) as Record<string, unknown>
  } catch {
    return {}
  }
}

export function NuevoSorteoModal({
  onClose,
  onCreated,
  eventoPadreId,
  tipoInicial,
}: NuevoSorteoModalProps) {
  const queryClient = useQueryClient()
  const globalBrand = useBranding()
  // Vincular un sorteo a un evento existente solo tiene sentido con Eventos encendido.
  const { isEnabled } = useFeatureSwitches()
  const conEventos = isEnabled('sorteo.events')
  const { data: eventosData } = useEventosList({ page: 1, pageSize: 100 }, conEventos)
  const { data: rafflesData } = useRaffleList()
  const createRaffle = useCreateRaffle()
  const { data: todosLosSorteos } = useAllRaffles()
  // Sorteos vinculados: el nuevo no repite ganadores con el elegido ni con los de su grupo.
  const [vincularCon, setVincularCon] = useState('')
  // El sorteo de un evento comparte su padrón y nace vinculado a sus hermanos.
  const { data: eventosPadre } = useEventosConSorteos()
  const [padreId, setPadreId] = useState(eventoPadreId ?? '')
  // El tipo de sorteo propone su configuración; el del evento sugiere cuál va primero.
  const padreInfo = eventosPadre?.find((x) => x.evento.id === padreId)
  const eventoPadre = padreInfo?.evento
  const sorteosDelPadre = padreInfo?.sorteos ?? []
  const estadoPadre = padreId ? estadoVinculoEvento(padreId, sorteosDelPadre) : 'vacio'
  const [vincularConEventoElegido, setVincularConEvento] = useState<boolean | null>(null)
  const vincularConEvento = vincularConEventoElegido ?? estadoPadre !== 'ninguno'
  const tipoPadre = eventoPadre?.type
  const sugeridos = padreId ? tipoDeEvento(tipoPadre).sorteos : (['registered'] as RaffleKind[])
  const [kindElegido, setKind] = useState<RaffleKind | null>(tipoInicial ?? null)
  const kind = kindElegido ?? sugeridos[0]
  const ajustesDelTipo = { kind, ...(tipoDeSorteo(kind)?.ajustes ?? {}) }
  // El formato de la pantalla se elige al crear y queda guardado en el sorteo.
  const [formato, setFormato] = useState<FormatoPantalla>('tablero')

  const eventosDisponibles = useMemo(() => {
    const conSorteo = new Set((rafflesData?.items ?? []).map((r) => r.eventId))
    // Un evento que ya agrupa sorteos no recibe uno propio: el nuevo va dentro, como hijo.
    const agrupan = new Set(
      (eventosPadre ?? []).filter((x) => x.sorteos.length > 0).map((x) => x.evento.id),
    )
    return (eventosData?.items ?? []).filter(
      (e) =>
        e.status !== 'closed' &&
        e.status !== 'cancelled' &&
        !conSorteo.has(e.id) &&
        !agrupan.has(e.id) &&
        !e.parentEventId,
    )
  }, [eventosData, rafflesData, eventosPadre])

  const [modoElegido, setMode] = useState<'nuevo' | 'existente'>('nuevo')
  const mode = conEventos && !eventoPadreId ? modoElegido : 'nuevo'
  const [nombreEvento, setNombreEvento] = useState('')
  const [companyName, setCompanyName] = useState(globalBrand.organizationName)
  const [companyLogoUrl, setCompanyLogoUrl] = useState('')
  const [fecha, setFecha] = useState(() => new Date().toISOString().slice(0, 10))
  const [ciudad, setCiudad] = useState('Santo Domingo')
  const [pais, setPais] = useState('República Dominicana')
  const [descripcion, setDescripcion] = useState('')
  const [eventoIdElegido, setEventoIdElegido] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<unknown>(null)

  const eventoId = eventoIdElegido || eventosDisponibles[0]?.id || ''
  const selectedEv = eventosDisponibles.find((e) => e.id === eventoId)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setSubmitError(null)

    if (mode === 'existente') {
      if (!eventoId) return
      if (companyName.trim() || companyLogoUrl.trim()) {
        setRaffleBranding(eventoId, {
          companyName: companyName.trim() || undefined,
          logoUrl: companyLogoUrl.trim() || undefined,
        })
      }
      setSubmitting(true)
      try {
        await createRaffle.mutateAsync(eventoId)
        const creado = await api.getRaffle(eventoId)
        await api.updateRaffle(
          eventoId,
          toUpdateRaffleRequest(creado, {
            ...ajustesDelTipo,
            displaySettings: await plantillaDeLaEmpresa(),
            ...(vincularCon ? { linkedEventId: vincularCon } : {}),
          }),
        )
        onCreated(eventoId)
      } catch (err) {
        setSubmitError(err)
      } finally {
        setSubmitting(false)
      }
      return
    }

    if (!nombreEvento.trim()) {
      setSubmitError({ message: 'El nombre del sorteo o celebración es obligatorio.' })
      return
    }

    setSubmitting(true)
    try {
      const createdEventId = await api.createEvento({
        parentEventId: padreId || null,
        name: nombreEvento.trim(),
        type: 'Corporate',
        startDate: fecha,
        endDate: fecha,
        city: ciudad.trim() || 'Santo Domingo',
        country: pais.trim() || 'República Dominicana',
        timeZone: 'America/Santo_Domingo',
        language: 'es',
        visibility: 'public',
        invitedCount: 250,
        estimatedBudget: null,
        description: descripcion.trim() || null,
        seatingLayout: null,
      })

      // Activa automáticamente el evento para permitir check-in y ejecución directa en el sorteo.
      await api.iniciarEvento(createdEventId).catch(() => {})
      await api.createRaffle(createdEventId)
      // Un sorteo creado solo, sin evento, no tiene puerta: el padrón llega por archivo, API o
      // webhook y todos participan (A35).
      const creado = await api.getRaffle(createdEventId)
      await api.updateRaffle(
        createdEventId,
        toUpdateRaffleRequest(creado, {
          requiresCheckIn: false,
          ...ajustesDelTipo,
          displaySettings: { ...(await plantillaDeLaEmpresa()), formato },
          ...(formato === 'roulette' || formato === 'sequential_names'
            ? { visualStyle: formato }
            : {}),
          // En un evento se respeta la regla elegida (por omisión, la actual del evento).
          linkedEventId: padreId ? (vincularConEvento ? padreId : null) : vincularCon || null,
        }),
      )

      setRaffleBranding(createdEventId, {
        companyName: companyName.trim() || undefined,
        logoUrl: companyLogoUrl.trim() || undefined,
      })

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: raffleKeys.all }),
        queryClient.invalidateQueries({ queryKey: ['eventos'] }),
      ])
      onCreated(createdEventId)
    } catch (err) {
      setSubmitError(err)
    } finally {
      setSubmitting(false)
    }
  }

  const busy = submitting || createRaffle.isPending
  const errorToShow = submitError ?? createRaffle.error

  return (
    <Modal title="Nuevo Sorteo / Rifa Corporativa" onClose={onClose} wide>
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {conEventos && !eventoPadreId && (
          <div className="flex gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setMode('nuevo')}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 font-bold transition-colors cursor-pointer ${
                mode === 'nuevo'
                  ? 'bg-white text-indigo-700 shadow-2xs dark:bg-slate-900 dark:text-indigo-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              <Plus size={14} /> Crear nuevo evento y sorteo
            </button>
            <button
              type="button"
              onClick={() => setMode('existente')}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 font-bold transition-colors cursor-pointer ${
                mode === 'existente'
                  ? 'bg-white text-indigo-700 shadow-2xs dark:bg-slate-900 dark:text-indigo-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              <Link2 size={14} /> Vincular a evento existente ({eventosDisponibles.length})
            </button>
          </div>
        )}

        {mode === 'nuevo' && (
          <Field
            label="Evento"
            hint={
              padreId
                ? 'Comparte la lista de participantes del evento y no repite ganadores con sus otros sorteos.'
                : 'Un sorteo suelto tiene su propia lista de participantes.'
            }
          >
            {eventoPadreId ? (
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-800/60 dark:text-white">
                <Calendar className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
                <span>
                  {eventoPadre
                    ? `${eventoPadre.name} · ${formatDate(eventoPadre.startDate)}`
                    : 'Evento seleccionado'}
                </span>
              </div>
            ) : (
              <select
                aria-label="Evento"
                value={padreId}
                onChange={(e) => {
                  setPadreId(e.target.value)
                  setVincularConEvento(null)
                  const padre = eventosPadre?.find((x) => x.evento.id === e.target.value)
                  if (padre) setFecha(padre.evento.startDate)
                }}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                <option value="">Ninguno (sorteo suelto)</option>
                {(eventosPadre ?? []).map(({ evento }) => (
                  <option key={evento.id} value={evento.id}>
                    {evento.name} · {formatDate(evento.startDate)}
                  </option>
                ))}
              </select>
            )}
          </Field>
        )}

        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-slate-900 dark:text-white">
            Tipo de sorteo
          </legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {[...TIPOS_DE_SORTEO]
              .sort((a, b) => {
                const ia = sugeridos.indexOf(a.kind)
                const ib = sugeridos.indexOf(b.kind)
                return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib)
              })
              .map((t) => (
                <label
                  key={t.kind}
                  className={`flex cursor-pointer gap-2.5 rounded-lg border p-2.5 text-sm transition-colors ${
                    kind === t.kind
                      ? 'border-brand bg-brand/5'
                      : 'border-slate-200 hover:border-slate-300 dark:border-slate-700'
                  }`}
                >
                  <input
                    type="radio"
                    name="tipo-sorteo"
                    checked={kind === t.kind}
                    onChange={() => setKind(t.kind)}
                    className="mt-0.5"
                  />
                  <span>
                    <span className="block font-semibold text-slate-900 dark:text-white">
                      {t.nombre}
                      {sugeridos[0] === t.kind && (
                        <span className="ml-1.5 text-xs font-normal text-slate-500">sugerido</span>
                      )}
                    </span>
                    <span className="block text-xs text-slate-600 dark:text-slate-300">
                      {t.descripcion}
                    </span>
                  </span>
                </label>
              ))}
            {conEventos && (
              <Link
                to={padreId ? `/eventos/${padreId}/ruleta` : '/sorteo/modulos/ruleta-stand'}
                className="rounded-lg border border-slate-200 p-2.5 pl-9 text-sm transition-colors hover:border-slate-300 dark:border-slate-700"
              >
                <span className="block font-semibold text-slate-900 dark:text-white">
                  Ruleta de stand
                </span>
                <span className="block text-xs text-slate-600 dark:text-slate-300">
                  Los invitados del evento giran en tu stand y ganan premios al instante.
                </span>
              </Link>
            )}
          </div>
        </fieldset>

        {mode === 'nuevo' ? (
          <div className="space-y-3.5">
            <Field label="Nombre del Sorteo / Celebración" required>
              <TextInput
                value={nombreEvento}
                onChange={(e) => setNombreEvento(e.target.value)}
                placeholder="Ej. Fiesta de Navidad Empleados 2026"
                required
              />
            </Field>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Field label="Fecha del Evento" required>
                <TextInput
                  type="date"
                  value={fecha}
                  onChange={(e) => setFecha(e.target.value)}
                  required
                />
              </Field>
              <Field label="Ciudad / Salón">
                <TextInput
                  value={ciudad}
                  onChange={(e) => setCiudad(e.target.value)}
                  placeholder="Santo Domingo"
                />
              </Field>
              <Field label="País">
                <TextInput
                  value={pais}
                  onChange={(e) => setPais(e.target.value)}
                  placeholder="República Dominicana"
                />
              </Field>
            </div>

            <Field label="Descripción (Opcional)">
              <TextArea
                rows={2}
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                placeholder="Notas sobre la dinámica o premios del evento..."
              />
            </Field>
          </div>
        ) : (
          <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-700 dark:bg-slate-800/60">
            <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
              Seleccionar Evento Disponible
            </label>
            {eventosDisponibles.length === 0 ? (
              <p className="text-xs text-slate-500">
                No hay eventos disponibles sin sorteo. Puedes crear uno nuevo directamente en la
                otra pestaña.
              </p>
            ) : (
              <select
                value={eventoId}
                onChange={(e) => setEventoIdElegido(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 transition-colors focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white cursor-pointer"
              >
                {eventosDisponibles.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.name}
                  </option>
                ))}
              </select>
            )}
            {selectedEv && (
              <div className="flex items-center gap-2 rounded-lg border border-blue-100 bg-blue-50/70 px-3 py-2 text-xs text-blue-900 dark:border-blue-900/50 dark:bg-blue-950/40 dark:text-blue-300">
                <Calendar className="h-3.5 w-3.5 shrink-0" />
                <span>
                  Fecha: <strong>{formatDate(selectedEv.startDate)}</strong>
                </span>
              </div>
            )}
          </div>
        )}

        {mode === 'nuevo' && padreId && sorteosDelPadre.length > 0 && (
          <fieldset className="space-y-2">
            <legend className="mb-1 text-sm font-semibold text-slate-900 dark:text-white">
              Ganadores entre sorteos del evento
            </legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label
                className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-2.5 text-sm transition-colors ${
                  vincularConEvento
                    ? 'border-brand bg-brand/5'
                    : 'border-slate-200 hover:border-slate-300 dark:border-slate-700'
                }`}
              >
                <input
                  type="radio"
                  name="regla-ganadores-modal"
                  className="mt-0.5"
                  checked={vincularConEvento}
                  onChange={() => setVincularConEvento(true)}
                />
                <span className="font-semibold text-slate-900 dark:text-white">
                  Quien gana en un sorteo no participa en los demás (recomendado)
                </span>
              </label>
              <label
                className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-2.5 text-sm transition-colors ${
                  !vincularConEvento
                    ? 'border-brand bg-brand/5'
                    : 'border-slate-200 hover:border-slate-300 dark:border-slate-700'
                }`}
              >
                <input
                  type="radio"
                  name="regla-ganadores-modal"
                  className="mt-0.5"
                  checked={!vincularConEvento}
                  onChange={() => setVincularConEvento(false)}
                />
                <span className="font-semibold text-slate-900 dark:text-white">
                  Puede ganar en más de un sorteo
                </span>
              </label>
            </div>
          </fieldset>
        )}

        {!(mode === 'nuevo' && padreId) && (
          <Field
            label="Vincular con otro sorteo (opcional)"
            hint="Los sorteos vinculados no repiten ganadores: quien gane en uno no entra a los demás."
          >
            <select
              aria-label="Vincular con otro sorteo"
              value={vincularCon}
              onChange={(e) => setVincularCon(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <option value="">Sin vincular</option>
              {(todosLosSorteos ?? []).map((s) => (
                <option key={s.eventId} value={s.eventId}>
                  {s.eventName} · {formatDate(s.eventStartDate)}
                </option>
              ))}
            </select>
          </Field>
        )}

        <Field label="Cómo se muestra el sorteo" hint="Se puede cambiar después en Configuración.">
          <select
            aria-label="Cómo se muestra el sorteo"
            value={formato}
            onChange={(e) => setFormato(e.target.value as FormatoPantalla)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          >
            {FORMATOS.map((f) => (
              <option key={f.valor} value={f.valor}>
                {f.etiqueta}
              </option>
            ))}
          </select>
        </Field>

        <EmpresaAnfitriona
          nombre={companyName}
          logo={companyLogoUrl}
          onNombre={setCompanyName}
          onLogo={setCompanyLogoUrl}
        />

        {errorToShow != null && <ErrorNote error={errorToShow} />}

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          <Button type="button" variant="outline" onClick={onClose} className="cursor-pointer">
            Cancelar
          </Button>
          <Button
            type="submit"
            disabled={busy || (mode === 'existente' && !eventoId)}
            className="bg-brand-deep hover:bg-brand-deep/90 text-white font-bold cursor-pointer"
          >
            {busy ? 'Creando sorteo...' : 'Crear Sorteo'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
