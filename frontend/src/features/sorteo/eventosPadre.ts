import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api'
import type {
  DoorAudience,
  EventoListItem,
  EventoModulo,
  EventoType,
  RaffleListItem,
} from '@/api/types'
import { leerTodasLasPaginas } from '@/lib/paging'
import { RAFFLE_PAGE_SIZE, raffleKeys, useAllRaffles } from './hooks'

/** Un evento con sus sorteos: comparten el padrón y el check-in del evento. */
export interface EventoConSorteos {
  evento: EventoListItem
  sorteos: RaffleListItem[]
}

const eventosKey = ['eventos', 'padres'] as const

/**
 * Los eventos que agrupan sorteos: los que no son a su vez un sorteo (sin padre ni sorteo propio).
 * Un evento recién creado y todavía sin sorteos también entra.
 */
export function agruparEventos(
  eventos: readonly EventoListItem[],
  sorteos: readonly RaffleListItem[],
): EventoConSorteos[] {
  const conSorteoPropio = new Set(sorteos.map((s) => s.eventId))
  return eventos
    .filter((e) => !e.parentEventId && !conSorteoPropio.has(e.id) && e.status !== 'cancelled')
    .map((evento) => ({
      evento,
      sorteos: sorteos.filter((s) => s.parentEventId === evento.id),
    }))
    .sort((a, b) => b.evento.startDate.localeCompare(a.evento.startDate))
}

export function useEventosConSorteos() {
  const eventos = useQuery({
    queryKey: eventosKey,
    queryFn: () =>
      leerTodasLasPaginas((page) => api.listEventos({ page, pageSize: RAFFLE_PAGE_SIZE })),
  })
  const sorteos = useAllRaffles()
  return {
    data: eventos.data && sorteos.data ? agruparEventos(eventos.data, sorteos.data) : undefined,
    isLoading: eventos.isLoading || sorteos.isLoading,
    error: eventos.error ?? sorteos.error,
  }
}

/** Lo que pide el formulario del evento. Las horas son `HH:mm` o vacías. */
export interface DatosEvento {
  name: string
  fechaInicio: string
  horaInicio: string
  fechaFin: string
  horaFin: string
  ciudad: string
  descripcion: string
}

/** Lo que el asistente agrega al crear: tipo, módulos, enlace en línea y puertas iniciales. */
export interface ExtrasEvento {
  type: EventoType
  modules: EventoModulo[]
  enlace: string
  puertas: { name: string; audience: DoorAudience }[]
}

/** `HH:mm` → `HH:mm:00` para el servicio; vacía → `null`. */
const hora = (h: string) => (h ? `${h}:00` : null)

export function useCrearEvento() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ datos: e, extras }: { datos: DatosEvento; extras?: ExtrasEvento }) => {
      const id = await api.createEvento({
        name: e.name.trim(),
        type: extras?.type ?? 'Corporate',
        modules: extras?.modules ?? null,
        externalUrl: extras?.enlace.trim() || null,
        startDate: e.fechaInicio,
        endDate: e.fechaFin || e.fechaInicio,
        startTime: hora(e.horaInicio),
        endTime: hora(e.horaFin),
        city: e.ciudad.trim() || 'Santo Domingo',
        country: 'República Dominicana',
        timeZone: 'America/Santo_Domingo',
        language: 'es',
        visibility: 'private',
        estimatedBudget: null,
        description: e.descripcion.trim() || null,
        seatingLayout: null,
      })
      // Las puertas de a una: el nombre es único y un error a mitad deja creadas las anteriores.
      for (const p of extras?.puertas ?? []) await api.createDoor(id, p.name, null, p.audience)
      return id
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['eventos'] }),
  })
}

/** Cambia lo que el evento usa (pestañas y pasos de preparación). */
export function useModulosEvento(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (modules: EventoModulo[]) => {
      const actual = await api.getEvento(id)
      return api.updateEvento(id, {
        name: actual.name,
        startDate: actual.startDate,
        endDate: actual.endDate,
        startTime: actual.startTime ?? null,
        endTime: actual.endTime ?? null,
        modules,
        language: actual.language ?? 'es',
        visibility: actual.visibility,
        externalUrl: actual.externalUrl ?? null,
        invitedCount: actual.invitedCount ?? null,
        estimatedBudget: actual.estimatedBudget ?? null,
        description: actual.description ?? null,
        seatingLayout: actual.seatingLayout ?? null,
      })
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['eventos'] }),
  })
}

/**
 * Edita nombre, fechas, horas y descripción. El servicio reemplaza la representación editable
 * completa, así que el resto (idioma, visibilidad, montaje…) se relee y se manda como estaba.
 */
export function useEditarEvento(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (e: DatosEvento) => {
      const actual = await api.getEvento(id)
      return api.updateEvento(id, {
        name: e.name.trim(),
        startDate: e.fechaInicio,
        endDate: e.fechaFin || e.fechaInicio,
        startTime: hora(e.horaInicio),
        endTime: hora(e.horaFin),
        language: actual.language ?? 'es',
        visibility: actual.visibility,
        externalUrl: actual.externalUrl ?? null,
        invitedCount: actual.invitedCount ?? null,
        estimatedBudget: actual.estimatedBudget ?? null,
        description: e.descripcion.trim() || null,
        seatingLayout: actual.seatingLayout ?? null,
      })
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['eventos'] }),
  })
}

/** La fecha y la hora del evento en una línea: "20/12/2026, 19:00 a 23:30". */
export function cuandoEs(e: {
  startDate: string
  endDate: string
  startTime?: string | null
  endTime?: string | null
}): string {
  const dia = (d: string) => d.split('-').reverse().join('/')
  const h = (t?: string | null) => (t ? t.slice(0, 5) : '')
  const inicio = [dia(e.startDate), h(e.startTime)].filter(Boolean).join(', ')
  if (e.endDate === e.startDate) return e.endTime ? `${inicio} a ${h(e.endTime)}` : inicio
  return `${inicio} al ${[dia(e.endDate), h(e.endTime)].filter(Boolean).join(', ')}`
}

export function useBorrarEvento() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (eventId: string) => api.deleteEvento(eventId),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['eventos'] }),
        queryClient.invalidateQueries({ queryKey: raffleKeys.all }),
      ]),
  })
}
