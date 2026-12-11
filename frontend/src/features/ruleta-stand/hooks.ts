import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api'
import type {
  EligibleParticipantResponse,
  PrizeWheelCategory,
  PrizeWheelParticipationMode,
  PrizeWheelSegment,
  RegisterPrizeWheelPlayerRequest,
  SavePrizeWheelRequest,
} from '@/api/types'
import { getBrandColors } from '@/lib/branding'

export const wheelKeys = {
  byEvent: (eventId: string) => ['prize-wheels', 'event', eventId] as const,
  detail: (wheelId: string) => ['prize-wheels', 'detail', wheelId] as const,
  spins: (wheelId: string) => ['prize-wheels', 'spins', wheelId] as const,
  publicInfo: (wheelId: string) => ['prize-wheels', 'public', wheelId] as const,
}

export const PARTICIPATION_MODE_LABELS: Record<PrizeWheelParticipationMode, string> = {
  guest_list: 'Lista de invitados del evento',
  checked_in: 'Solo invitados con check-in',
  public_registration: 'Público de feria con registro (QR)',
  public_queue: 'Público en fila sin registro',
}

export const CATEGORY_LABELS: Record<PrizeWheelCategory, string> = {
  strong: 'Premio fuerte',
  promo: 'Promocional',
  retry: 'Otro intento',
  none: 'Sin premio',
}

/**
 * Colores de casilla para el canvas de `RuletaAnimacion` (maqueta 02):
 * premio fuerte dorado legible, promocional color de marca, otro intento azul cielo,
 * sin premio gris oscuro.
 */
export function categoryCanvasColor(category: PrizeWheelCategory): string {
  const brand = getBrandColors()
  switch (category) {
    case 'strong':
      return '#B7791F'
    case 'promo':
      return brand.primary
    case 'retry':
      return '#0284C7'
    case 'none':
      return '#334155'
  }
}

export function segmentsToWheelItems(segments: PrizeWheelSegment[]): EligibleParticipantResponse[] {
  return segments.map((s) => ({
    attendeeId: s.id,
    displayName: s.label,
    company: CATEGORY_LABELS[s.category],
    department: null,
    location: null,
    employeeCode: null,
    ticketNumber: null,
    tickets: 1,
  }))
}

export function useEventPrizeWheels(eventId: string) {
  return useQuery({
    queryKey: wheelKeys.byEvent(eventId),
    queryFn: () => api.listEventPrizeWheels(eventId),
    enabled: Boolean(eventId),
  })
}

export function usePrizeWheel(wheelId: string, refetchMs?: number) {
  return useQuery({
    queryKey: wheelKeys.detail(wheelId),
    queryFn: () => api.getPrizeWheel(wheelId),
    enabled: Boolean(wheelId),
    refetchInterval: refetchMs,
  })
}

export function usePrizeWheelSpins(wheelId: string) {
  return useQuery({
    queryKey: wheelKeys.spins(wheelId),
    queryFn: () => api.listPrizeWheelSpins(wheelId),
    enabled: Boolean(wheelId),
  })
}

export function usePrizeWheelPublicInfo(wheelId: string) {
  return useQuery({
    queryKey: wheelKeys.publicInfo(wheelId),
    queryFn: () => api.getPrizeWheelPublicInfo(wheelId),
    enabled: Boolean(wheelId),
  })
}

export function useCreatePrizeWheel(eventId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: SavePrizeWheelRequest) => api.createPrizeWheel(eventId, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: wheelKeys.byEvent(eventId) })
    },
  })
}

export function useUpdatePrizeWheel(wheelId: string, eventId?: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: SavePrizeWheelRequest) => api.updatePrizeWheel(wheelId, body),
    onSuccess: (updated) => {
      qc.setQueryData(wheelKeys.detail(wheelId), updated)
      if (eventId) qc.invalidateQueries({ queryKey: wheelKeys.byEvent(eventId) })
    },
  })
}

export function useTogglePrizeWheelOpen(wheelId: string, eventId?: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (open: boolean) =>
      open ? api.openPrizeWheel(wheelId) : api.closePrizeWheel(wheelId),
    onSuccess: (updated) => {
      qc.setQueryData(wheelKeys.detail(wheelId), updated)
      if (eventId) qc.invalidateQueries({ queryKey: wheelKeys.byEvent(eventId) })
    },
  })
}

export function useDeliverPrizeWheelSpin(wheelId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (spinId: string) => api.deliverPrizeWheelSpin(wheelId, spinId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: wheelKeys.spins(wheelId) })
      qc.invalidateQueries({ queryKey: wheelKeys.detail(wheelId) })
    },
  })
}

export function useRegisterPrizeWheelPlayer(wheelId: string) {
  return useMutation({
    mutationFn: (body: RegisterPrizeWheelPlayerRequest) =>
      api.registerPrizeWheelPublicPlayer(wheelId, body),
  })
}
