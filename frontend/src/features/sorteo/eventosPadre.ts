import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api'
import type { EventoListItem, RaffleListItem } from '@/api/types'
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

export interface NuevoEvento {
  name: string
  fecha: string
  ciudad: string
}

export function useCrearEvento() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (e: NuevoEvento) =>
      api.createEvento({
        name: e.name.trim(),
        type: 'Corporate',
        startDate: e.fecha,
        endDate: e.fecha,
        city: e.ciudad.trim() || 'Santo Domingo',
        country: 'República Dominicana',
        timeZone: 'America/Santo_Domingo',
        language: 'es',
        visibility: 'private',
        estimatedBudget: null,
        description: null,
        seatingLayout: null,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['eventos'] }),
  })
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
