/**
 * Modelo de datos para el módulo de Ganadores Preseleccionados con Foto.
 *
 * A diferencia de un sorteo aleatorio, estos ganadores son cargados previamente
 * por el organizador para ser revelados de forma controlada en pantalla.
 */

export interface PreselectedWinner {
  id: string
  eventId: string
  /** Nombre completo del ganador */
  name: string
  /** Premio o reconocimiento asignado */
  prize: string
  /** Empresa, área o departamento (opcional) */
  company?: string
  /** Mensaje o nota de felicitación opcional */
  message?: string
  /** URL segura (`https://`) o Data URL validada (`image/jpeg|png|webp`) */
  photoUrl?: string
  /** Posición de revelación (0-indexada, ascendente) */
  displayOrder: number
  createdAt: string
  updatedAt: string
}

export interface CreatePreselectedWinnerInput {
  name: string
  prize: string
  company?: string
  message?: string
  photoUrl?: string
  /** Si se omite, se coloca al final de la lista del evento */
  displayOrder?: number
}

export interface UpdatePreselectedWinnerInput {
  name?: string
  prize?: string
  company?: string
  message?: string
  photoUrl?: string
  displayOrder?: number
}

export type PhotoValidationResult = { valid: true } | { valid: false; error: string }
