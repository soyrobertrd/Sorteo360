import type {
  CreatePreselectedWinnerInput,
  PhotoValidationResult,
  PreselectedWinner,
  UpdatePreselectedWinnerInput,
} from './types'

export const ALLOWED_PHOTO_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const
export type AllowedPhotoMimeType = (typeof ALLOWED_PHOTO_MIME_TYPES)[number]

/** Tamaño máximo permitido por foto: 2 MB */
export const MAX_PHOTO_SIZE_BYTES = 2 * 1024 * 1024

const STORAGE_KEY_PREFIX = 'sorteo360:preselected-winners:'

const DATA_URL_IMAGE_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/i

/**
 * Valida un archivo de foto antes de cargarlo o convertirlo.
 * Solo permite JPEG, PNG o WebP hasta 2 MB y rechaza explícitamente SVG y no-imágenes.
 */
export function validatePhotoFile(file: {
  type: string
  size: number
  name?: string
}): PhotoValidationResult {
  const mime = (file.type || '').toLowerCase().trim()
  const name = (file.name || '').toLowerCase().trim()

  if (mime === 'image/svg+xml' || name.endsWith('.svg')) {
    return {
      valid: false,
      error: 'No se permiten archivos SVG. Usa una imagen JPG, PNG o WebP.',
    }
  }

  if (!ALLOWED_PHOTO_MIME_TYPES.includes(mime as AllowedPhotoMimeType)) {
    return {
      valid: false,
      error: 'Formato de archivo no válido. Solo se permiten imágenes JPG, PNG o WebP.',
    }
  }

  if (file.size <= 0) {
    return {
      valid: false,
      error: 'El archivo seleccionado está vacío.',
    }
  }

  if (file.size > MAX_PHOTO_SIZE_BYTES) {
    return {
      valid: false,
      error: 'La imagen supera el tamaño máximo permitido de 2 MB.',
    }
  }

  return { valid: true }
}

/**
 * Valida que una URL de foto sea segura:
 * - `https://...` (absoluta)
 * - `data:image/(jpeg|png|webp);base64,...` (generada desde subida local validada)
 * Rechaza `http://`, `javascript:`, `data:image/svg+xml`, etc.
 */
export function validateSafePhotoUrl(rawUrl: string): PhotoValidationResult {
  const url = rawUrl.trim()
  if (!url) return { valid: true }

  if (url.startsWith('data:')) {
    if (DATA_URL_IMAGE_RE.test(url)) {
      return { valid: true }
    }
    return {
      valid: false,
      error: 'Solo se permiten imágenes codificadas en JPG, PNG o WebP (no SVG).',
    }
  }

  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:') {
      return {
        valid: false,
        error: 'La URL de la foto debe comenzar con https://.',
      }
    }
    return { valid: true }
  } catch {
    return {
      valid: false,
      error: 'Introduce una URL válida que comience con https://.',
    }
  }
}

/** Ordena ganadores por `displayOrder` ascendente (y `createdAt` como desempate). */
export function sortWinnersByOrder(winners: PreselectedWinner[]): PreselectedWinner[] {
  return [...winners].sort((a, b) => {
    if (a.displayOrder !== b.displayOrder) {
      return a.displayOrder - b.displayOrder
    }
    return a.createdAt.localeCompare(b.createdAt)
  })
}

/** Normaliza los valores de `displayOrder` a una secuencia continua `0..n-1`. */
export function normalizeDisplayOrder(winners: PreselectedWinner[]): PreselectedWinner[] {
  return sortWinnersByOrder(winners).map((winner, index) => ({
    ...winner,
    displayOrder: index,
  }))
}

function getStorageKey(eventId: string): string {
  return `${STORAGE_KEY_PREFIX}${eventId}`
}

function canUseLocalStorage(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined'
  } catch {
    return false
  }
}

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `pw_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
}

/** Almacén en memoria + respaldo opcional en localStorage por `eventId`. */
const memoryStore = new Map<string, PreselectedWinner[]>()

function readEventWinners(eventId: string): PreselectedWinner[] {
  if (canUseLocalStorage()) {
    try {
      const raw = window.localStorage.getItem(getStorageKey(eventId))
      if (raw) {
        const parsed = JSON.parse(raw) as unknown
        if (Array.isArray(parsed)) {
          const sorted = normalizeDisplayOrder(parsed as PreselectedWinner[])
          memoryStore.set(eventId, sorted)
          return sorted
        }
      }
    } catch {
      // Si localStorage falla o contiene datos corruptos, recurrimos a memoria.
    }
  }
  return normalizeDisplayOrder(memoryStore.get(eventId) ?? [])
}

function writeEventWinners(
  eventId: string,
  winners: PreselectedWinner[],
  preserveArrayOrder = false,
): PreselectedWinner[] {
  const normalized = preserveArrayOrder
    ? winners.map((winner, index) => ({ ...winner, displayOrder: index }))
    : normalizeDisplayOrder(winners)
  memoryStore.set(eventId, normalized)
  if (canUseLocalStorage()) {
    try {
      window.localStorage.setItem(getStorageKey(eventId), JSON.stringify(normalized))
    } catch {
      // Cuota excedida u otro error de almacenamiento; se mantiene en memoria.
    }
  }
  return normalized
}

export const preselectedWinnersStore = {
  list(eventId: string): PreselectedWinner[] {
    return readEventWinners(eventId)
  },

  create(eventId: string, input: CreatePreselectedWinnerInput): PreselectedWinner {
    const name = input.name.trim()
    const prize = input.prize.trim()
    if (!name) throw new Error('El nombre del ganador es obligatorio.')
    if (!prize) throw new Error('El premio es obligatorio.')

    if (input.photoUrl) {
      const urlCheck = validateSafePhotoUrl(input.photoUrl)
      if (!urlCheck.valid) throw new Error(urlCheck.error)
    }

    const current = readEventWinners(eventId)
    const now = new Date().toISOString()
    const newWinner: PreselectedWinner = {
      id: generateId(),
      eventId,
      name,
      prize,
      company: input.company?.trim() || undefined,
      message: input.message?.trim() || undefined,
      photoUrl: input.photoUrl?.trim() || undefined,
      displayOrder:
        typeof input.displayOrder === 'number' && Number.isFinite(input.displayOrder)
          ? input.displayOrder
          : current.length,
      createdAt: now,
      updatedAt: now,
    }

    writeEventWinners(eventId, [...current, newWinner])
    return readEventWinners(eventId).find((item) => item.id === newWinner.id) ?? newWinner
  },

  update(
    eventId: string,
    id: string,
    input: UpdatePreselectedWinnerInput,
  ): PreselectedWinner | null {
    const current = readEventWinners(eventId)
    const index = current.findIndex((item) => item.id === id)
    if (index === -1) return null

    if (input.photoUrl !== undefined && input.photoUrl.trim() !== '') {
      const urlCheck = validateSafePhotoUrl(input.photoUrl)
      if (!urlCheck.valid) throw new Error(urlCheck.error)
    }

    const existing = current[index]
    const nextName = input.name !== undefined ? input.name.trim() : existing.name
    const nextPrize = input.prize !== undefined ? input.prize.trim() : existing.prize

    if (!nextName) throw new Error('El nombre del ganador es obligatorio.')
    if (!nextPrize) throw new Error('El premio es obligatorio.')

    const updated: PreselectedWinner = {
      ...existing,
      name: nextName,
      prize: nextPrize,
      company: input.company !== undefined ? input.company.trim() || undefined : existing.company,
      message: input.message !== undefined ? input.message.trim() || undefined : existing.message,
      photoUrl:
        input.photoUrl !== undefined ? input.photoUrl.trim() || undefined : existing.photoUrl,
      displayOrder:
        input.displayOrder !== undefined && Number.isFinite(input.displayOrder)
          ? input.displayOrder
          : existing.displayOrder,
      updatedAt: new Date().toISOString(),
    }

    const next = [...current]
    next[index] = updated
    writeEventWinners(eventId, next)
    return readEventWinners(eventId).find((item) => item.id === id) ?? updated
  },

  remove(eventId: string, id: string): boolean {
    const current = readEventWinners(eventId)
    const next = current.filter((item) => item.id !== id)
    if (next.length === current.length) return false
    writeEventWinners(eventId, next)
    return true
  },

  reorder(eventId: string, orderedIds: string[]): PreselectedWinner[] {
    const current = readEventWinners(eventId)
    const byId = new Map(current.map((item) => [item.id, item]))
    const reordered: PreselectedWinner[] = []
    const seen = new Set<string>()

    for (const id of orderedIds) {
      const item = byId.get(id)
      if (item && !seen.has(id)) {
        reordered.push(item)
        seen.add(id)
      }
    }

    for (const item of current) {
      if (!seen.has(item.id)) {
        reordered.push(item)
      }
    }

    return writeEventWinners(eventId, reordered, true)
  },

  move(eventId: string, id: string, direction: 'up' | 'down'): PreselectedWinner[] {
    const current = readEventWinners(eventId)
    const index = current.findIndex((item) => item.id === id)
    if (index === -1) return current

    const targetIndex = direction === 'up' ? index - 1 : index + 1
    if (targetIndex < 0 || targetIndex >= current.length) return current

    const next = [...current]
    const [moved] = next.splice(index, 1)
    next.splice(targetIndex, 0, moved)
    return writeEventWinners(eventId, next, true)
  },

  clear(eventId: string): void {
    memoryStore.delete(eventId)
    if (canUseLocalStorage()) {
      try {
        window.localStorage.removeItem(getStorageKey(eventId))
      } catch {
        // Ignorar errores de limpieza en localStorage.
      }
    }
  },
}
