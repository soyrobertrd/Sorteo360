export type TeamShareLinkScope = 'door_read' | 'door_checkin' | 'shift_tasks'

export interface ScopeMeta {
  value: TeamShareLinkScope
  label: string
  description: string
}

export const TEAM_SHARE_SCOPES: readonly ScopeMeta[] = [
  {
    value: 'door_read',
    label: 'Lectura de puerta',
    description: 'Solo consulta estado de accesos y conteos en puerta.',
  },
  {
    value: 'door_checkin',
    label: 'Check-in en puerta',
    description: 'Permite escanear y registrar ingresos en puerta.',
  },
  {
    value: 'shift_tasks',
    label: 'Tareas de turno',
    description: 'Permite consultar y marcar tareas asignadas al turno.',
  },
] as const

export function getScopeMeta(scope: string): ScopeMeta {
  const found = TEAM_SHARE_SCOPES.find((item) => item.value === scope)
  if (found) return found
  return {
    value: 'door_read',
    label: scope,
    description: 'Alcance personalizado.',
  }
}

export function getShiftStatusLabel(status: string): string {
  switch (status.toLowerCase()) {
    case 'scheduled':
    case 'programado':
      return 'Programado'
    case 'active':
    case 'en_curso':
      return 'En curso'
    case 'completed':
    case 'completado':
      return 'Completado'
    case 'cancelled':
    case 'canceled':
    case 'cancelado':
      return 'Cancelado'
    default:
      return status
  }
}

export function getShareLinkStatusLabel(status: string, expiresAt?: string | null): string {
  const normalized = status.toLowerCase()
  if (normalized === 'revoked' || normalized === 'revocado') return 'Revocado'
  if (normalized === 'expired' || normalized === 'vencido') return 'Vencido'
  if (expiresAt) {
    const expMs = Date.parse(expiresAt)
    if (!Number.isNaN(expMs) && expMs <= Date.now()) return 'Vencido'
  }
  return 'Activo'
}

export function isShareLinkActive(status: string, expiresAt?: string | null): boolean {
  return getShareLinkStatusLabel(status, expiresAt) === 'Activo'
}

export function formatDateTimeShort(iso: string | null | undefined): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat('es-DO', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export function toDatetimeLocalValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function buildDefaultExpiryLocal(hoursFromNow = 24): string {
  const d = new Date(Date.now() + hoursFromNow * 60 * 60 * 1000)
  return toDatetimeLocalValue(d)
}

export function buildAbsoluteShareUrl(sharePath: string, origin?: string): string {
  const base = origin ?? (typeof window !== 'undefined' ? window.location.origin : '')
  if (!base) return sharePath
  if (sharePath.startsWith('http://') || sharePath.startsWith('https://')) return sharePath
  const normalizedPath = sharePath.startsWith('/') ? sharePath : `/${sharePath}`
  return `${base.replace(/\/$/, '')}${normalizedPath}`
}

export interface ShiftFormInput {
  roleTitle: string
  locationLabel: string
  assigneeName: string
  startsAt: string
  endsAt: string
}

export function validateShiftForm(input: ShiftFormInput): string | null {
  if (!input.roleTitle.trim()) return 'El puesto es obligatorio.'
  if (!input.locationLabel.trim()) return 'El lugar o puerta es obligatorio.'
  if (!input.assigneeName.trim()) return 'El nombre del operador es obligatorio.'
  if (!input.startsAt) return 'La hora de inicio es obligatoria.'
  if (!input.endsAt) return 'La hora de fin es obligatoria.'
  const startMs = Date.parse(input.startsAt)
  const endMs = Date.parse(input.endsAt)
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) return 'Las fechas del turno no son válidas.'
  if (endMs <= startMs) return 'La hora de fin debe ser posterior a la hora de inicio.'
  return null
}

export interface ShareLinkFormInput {
  label: string
  scope: string
  expiresAt: string
}

export function validateShareLinkForm(input: ShareLinkFormInput): string | null {
  if (!input.label.trim()) return 'La etiqueta del enlace es obligatoria.'
  if (!TEAM_SHARE_SCOPES.some((s) => s.value === input.scope)) {
    return 'Selecciona un alcance válido.'
  }
  if (input.expiresAt) {
    const expMs = Date.parse(input.expiresAt)
    if (Number.isNaN(expMs)) return 'La fecha de vencimiento no es válida.'
    if (expMs <= Date.now()) return 'La fecha de vencimiento debe estar en el futuro.'
  }
  return null
}
