import { useQuery } from '@tanstack/react-query'
import { api } from '@/api'
import type { ListContactsParams } from '@/api/types'
import { config } from '@/lib/config'

/**
 * A quién se le puede mandar una campaña. Es lo único que queda del CRM en el frontend: el
 * asistente de campañas todavía elige contactos, listas y clasificaciones de ahí.
 * shortcut: el módulo de convocatorias está oculto; cuando se reactive, las campañas apuntan al
 * padrón de participantes del evento y este archivo se borra (plans/sorteo360.md, Fase 4).
 */

/**
 * El CRM no existe en este despliegue: sus rutas (`/v1/contacts*`, `/v1/contact-lists*`) no las
 * atiende ningún servicio, así que contra la API real no se piden (dan 404). Solo el modo mock.
 */
const crmDisponible = config.apiMode === 'mock'

/** Los códigos de clasificación por la etiqueta con que se guardan en una lista vieja. */
const CODIGO_POR_ETIQUETA: Record<string, string> = {
  Aliado: 'Ally',
  'Agencia de viajes': 'TravelAgency',
  'Tour operador': 'TourOperator',
  Aerolínea: 'Airline',
  Prensa: 'Press',
}

/** El código de clasificación de una lista guardada, venga como etiqueta o como código. */
export function codigoDeClasificacion(tab: string): string {
  return CODIGO_POR_ETIQUETA[tab] ?? tab
}

/** El catálogo de clasificaciones de contacto: se pide una vez por sesión. */
export function useContactClassifications() {
  return useQuery({
    queryKey: ['contact-classifications'],
    queryFn: () => api.listContactClassifications(),
    staleTime: 5 * 60 * 1000,
    enabled: crmDisponible,
  })
}

export function useContacts(params: ListContactsParams, enabled = true) {
  return useQuery({
    queryKey: ['contactos', 'list', params],
    queryFn: () => api.listContacts(params),
    enabled: enabled && crmDisponible,
  })
}

export function useContactLists() {
  return useQuery({
    queryKey: ['contactos', 'contact-lists'],
    queryFn: () => api.listContactLists(),
    enabled: crmDisponible,
  })
}

export function useContactList(id: string | null) {
  return useQuery({
    queryKey: ['contactos', 'contact-lists', id ?? ''],
    queryFn: () => api.getContactList(id ?? ''),
    enabled: crmDisponible && Boolean(id),
  })
}
