import { ApiError } from '../client'
import type {
  PrizeWheel,
  PrizeWheelBatchProgress,
  PrizeWheelCategory,
  PrizeWheelIdentifiedPerson,
  PrizeWheelPublicInfo,
  PrizeWheelSegment,
  PrizeWheelSpin,
  RaffleParticipantItem,
  RegisterPrizeWheelPlayerRequest,
  RegisterPrizeWheelPlayerResponse,
  SavePrizeWheelRequest,
} from '../types'

interface MockPlayer {
  id: string
  wheelId: string
  fullName: string
  phone: string
  phoneNormalized: string
  email: string | null
  turnCode: string
  consentAccepted: boolean
  createdAt: string
}

interface MockWheelRecord {
  id: string
  eventId: string
  accountId: string
  name: string
  isOpen: boolean
  participationMode: PrizeWheel['participationMode']
  maxAttemptsPerPerson: number
  quotaStrong: number
  quotaPromo: number
  quotaRetry: number
  quotaNone: number
  currentBatchNumber: number
  createdAt: string
  updatedAt: string
  segments: PrizeWheelSegment[]
  termsText?: string | null
}

const STORAGE_KEY = 'sorteo360.mock.prizeWheels.v1'

interface StoredState {
  wheels: MockWheelRecord[]
  spins: PrizeWheelSpin[]
  players: MockPlayer[]
}

function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  return digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits
}

function safeCsvCell(value: string): string {
  if (!value) return ''
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

function shortCode(prefix: string): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let out = ''
  for (let i = 0; i < 6; i++) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)]
  }
  return `${prefix}-${out}`
}

function defaultDemoWheel(eventId: string, accountId: string): MockWheelRecord {
  const id = 'wheel-demo-stand-01'
  const now = new Date().toISOString()
  return {
    id,
    eventId,
    accountId,
    name: 'Ruleta Stand Principal',
    isOpen: true,
    participationMode: 'public_queue',
    maxAttemptsPerPerson: 1,
    quotaStrong: 1,
    quotaPromo: 10,
    quotaRetry: 5,
    quotaNone: 15,
    currentBatchNumber: 1,
    createdAt: now,
    updatedAt: now,
    segments: [
      {
        id: `${id}-s1`,
        wheelId: id,
        sortOrder: 0,
        label: 'Smart TV 55"',
        category: 'strong',
        initialStock: 2,
        remainingStock: 2,
        color: null,
      },
      {
        id: `${id}-s2`,
        wheelId: id,
        sortOrder: 1,
        label: 'Sombrilla',
        category: 'promo',
        initialStock: 20,
        remainingStock: 20,
        color: null,
      },
      {
        id: `${id}-s3`,
        wheelId: id,
        sortOrder: 2,
        label: 'Otro intento',
        category: 'retry',
        initialStock: 0,
        remainingStock: 0,
        color: null,
      },
      {
        id: `${id}-s4`,
        wheelId: id,
        sortOrder: 3,
        label: 'Termo',
        category: 'promo',
        initialStock: 15,
        remainingStock: 15,
        color: null,
      },
      {
        id: `${id}-s5`,
        wheelId: id,
        sortOrder: 4,
        label: 'Sin premio',
        category: 'none',
        initialStock: 0,
        remainingStock: 0,
        color: null,
      },
      {
        id: `${id}-s6`,
        wheelId: id,
        sortOrder: 5,
        label: 'Bulto',
        category: 'promo',
        initialStock: 10,
        remainingStock: 10,
        color: null,
      },
      {
        id: `${id}-s7`,
        wheelId: id,
        sortOrder: 6,
        label: 'Vaso térmico',
        category: 'promo',
        initialStock: 25,
        remainingStock: 25,
        color: null,
      },
      {
        id: `${id}-s8`,
        wheelId: id,
        sortOrder: 7,
        label: 'Gracias por participar',
        category: 'none',
        initialStock: 0,
        remainingStock: 0,
        color: null,
      },
    ],
  }
}

export class PrizeWheelMockStore {
  private state: StoredState

  constructor(defaultEventId: string, defaultAccountId: string) {
    this.state = this.load(defaultEventId, defaultAccountId)
  }

  private load(defaultEventId: string, defaultAccountId: string): StoredState {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null
      if (raw) {
        const parsed = JSON.parse(raw) as StoredState
        if (Array.isArray(parsed.wheels)) return parsed
      }
    } catch {
      // ignore storage errors
    }
    return {
      wheels: [defaultDemoWheel(defaultEventId, defaultAccountId)],
      spins: [],
      players: [],
    }
  }

  private save(): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state))
      }
    } catch {
      // ignore
    }
  }

  private hydrate(w: MockWheelRecord): PrizeWheel {
    const wheelSpins = this.state.spins.filter((s) => s.wheelId === w.id)
    const batchSpins = wheelSpins.filter((s) => s.batchNumber === w.currentBatchNumber)
    const usedStrong = batchSpins.filter((s) => s.batchSlotCategory === 'strong').length
    const usedPromo = batchSpins.filter((s) => s.batchSlotCategory === 'promo').length
    const usedRetry = batchSpins.filter((s) => s.batchSlotCategory === 'retry').length
    const usedNone = batchSpins.filter((s) => s.batchSlotCategory === 'none').length
    const remainingStrong = Math.max(0, w.quotaStrong - usedStrong)
    const remainingPromo = Math.max(0, w.quotaPromo - usedPromo)
    const remainingRetry = Math.max(0, w.quotaRetry - usedRetry)
    const remainingNone = Math.max(0, w.quotaNone - usedNone)

    const batchProgress: PrizeWheelBatchProgress = {
      batchNumber: w.currentBatchNumber,
      quotaStrong: w.quotaStrong,
      quotaPromo: w.quotaPromo,
      quotaRetry: w.quotaRetry,
      quotaNone: w.quotaNone,
      usedStrong,
      usedPromo,
      usedRetry,
      usedNone,
      remainingStrong,
      remainingPromo,
      remainingRetry,
      remainingNone,
      totalQuota: w.quotaStrong + w.quotaPromo + w.quotaRetry + w.quotaNone,
      totalUsed: usedStrong + usedPromo + usedRetry + usedNone,
      totalRemaining: remainingStrong + remainingPromo + remainingRetry + remainingNone,
    }

    return structuredClone({
      ...w,
      batchProgress,
      totalSpins: wheelSpins.length,
      totalDelivered: wheelSpins.filter((s) => s.delivered).length,
      totalRegisteredPlayers: this.state.players.filter((p) => p.wheelId === w.id).length,
    })
  }

  private requireWheel(wheelId: string): MockWheelRecord {
    const found = this.state.wheels.find((w) => w.id === wheelId)
    if (!found)
      throw new ApiError('No se encontró la ruleta de premios.', 404, undefined, 'WHEEL_NOT_FOUND')
    return found
  }

  listByEvent(eventId: string): PrizeWheel[] {
    return this.state.wheels.filter((w) => w.eventId === eventId).map((w) => this.hydrate(w))
  }

  getById(wheelId: string): PrizeWheel {
    return this.hydrate(this.requireWheel(wheelId))
  }

  create(eventId: string, accountId: string, body: SavePrizeWheelRequest): PrizeWheel {
    const id = crypto.randomUUID()
    const now = new Date().toISOString()
    const record: MockWheelRecord = {
      id,
      eventId,
      accountId,
      name: body.name.trim(),
      isOpen: false,
      participationMode: body.participationMode,
      maxAttemptsPerPerson: body.maxAttemptsPerPerson,
      quotaStrong: body.quotaStrong,
      quotaPromo: body.quotaPromo,
      quotaRetry: body.quotaRetry,
      quotaNone: body.quotaNone,
      currentBatchNumber: 1,
      createdAt: now,
      updatedAt: now,
      termsText: body.termsText?.trim() || null,
      segments: body.segments.map((s, idx) => ({
        id: s.id ?? crypto.randomUUID(),
        wheelId: id,
        sortOrder: idx,
        label: s.label.trim(),
        category: s.category,
        initialStock: s.category === 'strong' || s.category === 'promo' ? s.initialStock : 0,
        remainingStock:
          s.category === 'strong' || s.category === 'promo'
            ? (s.remainingStock ?? s.initialStock)
            : 0,
        color: s.color ?? null,
        availableFrom:
          s.category === 'strong' || s.category === 'promo' ? (s.availableFrom ?? null) : null,
        availableTo:
          s.category === 'strong' || s.category === 'promo' ? (s.availableTo ?? null) : null,
      })),
    }
    this.state.wheels.unshift(record)
    this.save()
    return this.hydrate(record)
  }

  update(wheelId: string, body: SavePrizeWheelRequest): PrizeWheel {
    const w = this.requireWheel(wheelId)
    w.name = body.name.trim()
    w.participationMode = body.participationMode
    w.maxAttemptsPerPerson = body.maxAttemptsPerPerson
    w.quotaStrong = body.quotaStrong
    w.quotaPromo = body.quotaPromo
    w.quotaRetry = body.quotaRetry
    w.quotaNone = body.quotaNone
    w.termsText = body.termsText?.trim() || null
    w.updatedAt = new Date().toISOString()
    w.segments = body.segments.map((s, idx) => {
      const prev = s.id ? w.segments.find((x) => x.id === s.id) : undefined
      const isPrize = s.category === 'strong' || s.category === 'promo'
      let remaining = 0
      if (isPrize) {
        if (prev) {
          const delta = s.initialStock - prev.initialStock
          remaining = Math.max(0, prev.remainingStock + delta)
        } else {
          remaining = s.remainingStock ?? s.initialStock
        }
      }
      return {
        id: s.id ?? crypto.randomUUID(),
        wheelId: w.id,
        sortOrder: idx,
        label: s.label.trim(),
        category: s.category,
        initialStock: isPrize ? s.initialStock : 0,
        remainingStock: remaining,
        color: s.color ?? null,
        availableFrom: isPrize ? (s.availableFrom ?? null) : null,
        availableTo: isPrize ? (s.availableTo ?? null) : null,
      }
    })
    this.save()
    return this.hydrate(w)
  }

  setOpen(wheelId: string, isOpen: boolean): PrizeWheel {
    const w = this.requireWheel(wheelId)
    w.isOpen = isOpen
    w.updatedAt = new Date().toISOString()
    this.save()
    return this.hydrate(w)
  }

  delete(wheelId: string): void {
    const idx = this.state.wheels.findIndex((w) => w.id === wheelId)
    if (idx === -1)
      throw new ApiError('No se encontró la ruleta de premios.', 404, undefined, 'WHEEL_NOT_FOUND')
    this.state.wheels.splice(idx, 1)
    this.save()
  }

  /** Como el servicio: con el evento se va su ruleta (modalidad aparte de los sorteos del evento). */
  deleteByEvent(eventId: string): void {
    const ids = new Set(this.state.wheels.filter((w) => w.eventId === eventId).map((w) => w.id))
    if (ids.size === 0) return
    this.state.wheels = this.state.wheels.filter((w) => !ids.has(w.id))
    this.state.spins = this.state.spins.filter((s) => !ids.has(s.wheelId))
    this.state.players = this.state.players.filter((p) => !ids.has(p.wheelId))
    this.save()
  }

  identify(
    wheelId: string,
    identifier: string,
    participants: RaffleParticipantItem[],
  ): PrizeWheelIdentifiedPerson {
    const w = this.requireWheel(wheelId)
    const trimmed = identifier.trim()
    if (!trimmed) {
      throw new ApiError(
        'Debes identificar a la persona antes de girar.',
        400,
        undefined,
        'WHEEL_IDENTIFIER_REQUIRED',
      )
    }

    if (w.participationMode === 'guest_list' || w.participationMode === 'checked_in') {
      const lower = trimmed.toLowerCase()
      const found = participants.find(
        (p) =>
          p.qrCode?.toLowerCase() === lower ||
          p.employeeCode?.toLowerCase() === lower ||
          p.email?.toLowerCase() === lower,
      )
      if (!found) {
        throw new ApiError(
          'No encontramos a esta persona en el padrón.',
          404,
          undefined,
          'WHEEL_PERSON_NOT_FOUND',
        )
      }
      if (w.participationMode === 'checked_in' && !found.checkedIn) {
        throw new ApiError(
          'Esta persona todavía no tiene check-in.',
          409,
          undefined,
          'WHEEL_NOT_CHECKED_IN',
        )
      }
      const personKey = `participant:${found.id}`
      const used = this.state.spins.filter(
        (s) => s.wheelId === w.id && s.personKey === personKey && s.category !== 'retry',
      ).length
      return {
        personKey,
        fullName: found.fullName,
        identifier: found.employeeCode ?? found.email ?? trimmed,
        attemptsUsed: used,
        maxAttempts: w.maxAttemptsPerPerson,
        attemptsRemaining: Math.max(0, w.maxAttemptsPerPerson - used),
        participantId: found.id,
        playerId: null,
      }
    }

    if (w.participationMode === 'public_registration') {
      const upper = trimmed.toUpperCase()
      const phoneNorm = normalizePhone(trimmed)
      const found = this.state.players.find(
        (p) =>
          p.wheelId === w.id &&
          (p.turnCode === upper || (phoneNorm.length >= 7 && p.phoneNormalized === phoneNorm)),
      )
      if (!found) {
        throw new ApiError(
          'No encontramos ese turno o teléfono.',
          404,
          undefined,
          'WHEEL_PERSON_NOT_FOUND',
        )
      }
      const personKey = `player:${found.id}`
      const used = this.state.spins.filter(
        (s) => s.wheelId === w.id && s.personKey === personKey && s.category !== 'retry',
      ).length
      return {
        personKey,
        fullName: found.fullName,
        identifier: found.turnCode,
        attemptsUsed: used,
        maxAttempts: w.maxAttemptsPerPerson,
        attemptsRemaining: Math.max(0, w.maxAttemptsPerPerson - used),
        participantId: null,
        playerId: found.id,
      }
    }

    throw new ApiError('No encontramos a esta persona.', 404, undefined, 'WHEEL_PERSON_NOT_FOUND')
  }

  spin(
    wheelId: string,
    requestId: string,
    identifier: string | null | undefined,
    participants: RaffleParticipantItem[],
  ): PrizeWheelSpin {
    const w = this.requireWheel(wheelId)
    const existing = this.state.spins.find(
      (s) => s.wheelId === wheelId && s.requestId === requestId,
    )
    if (existing) return structuredClone(existing)

    if (!w.isOpen) {
      throw new ApiError(
        'La ruleta está cerrada en este momento.',
        409,
        undefined,
        'WHEEL_NOT_OPEN',
      )
    }

    let person: PrizeWheelIdentifiedPerson | null = null
    if (w.participationMode !== 'public_queue') {
      person = this.identify(wheelId, identifier ?? '', participants)
      if (person.attemptsRemaining <= 0) {
        throw new ApiError(
          'Esta persona ya usó sus intentos disponibles.',
          409,
          undefined,
          'WHEEL_ATTEMPTS_EXHAUSTED',
        )
      }
    }

    const hydrated = this.hydrate(w)
    let remStrong = hydrated.batchProgress.remainingStrong
    let remPromo = hydrated.batchProgress.remainingPromo
    let remRetry = hydrated.batchProgress.remainingRetry
    let remNone = hydrated.batchProgress.remainingNone
    let remTotal = remStrong + remPromo + remRetry + remNone

    if (remTotal <= 0) {
      w.currentBatchNumber += 1
      remStrong = w.quotaStrong
      remPromo = w.quotaPromo
      remRetry = w.quotaRetry
      remNone = w.quotaNone
      remTotal = remStrong + remPromo + remRetry + remNone
    }

    // Franjas, como el servicio: una categoría con existencias pero sin casillas dentro de su
    // ventana no entra al sorteo de la tanda y conserva su cupo para cuando abra.
    const nowMs = Date.now()
    const inWindow = (s: PrizeWheelSegment) =>
      (!s.availableFrom || nowMs >= Date.parse(s.availableFrom)) &&
      (!s.availableTo || nowMs < Date.parse(s.availableTo))
    const outOfWindow = (cat: PrizeWheelCategory) => {
      const stocked = w.segments.filter((s) => s.category === cat && s.remainingStock > 0)
      return stocked.length > 0 && !stocked.some(inWindow)
    }
    if (outOfWindow('strong')) remStrong = 0
    if (outOfWindow('promo')) remPromo = 0
    remTotal = remStrong + remPromo + remRetry + remNone

    const roll = Math.floor(Math.random() * Math.max(1, remTotal))
    let slotCategory: PrizeWheelCategory
    if (roll < remStrong) slotCategory = 'strong'
    else if (roll < remStrong + remPromo) slotCategory = 'promo'
    else if (roll < remStrong + remPromo + remRetry) slotCategory = 'retry'
    else slotCategory = 'none'

    let actualCategory: PrizeWheelCategory = slotCategory
    let chosen: PrizeWheelSegment | undefined

    if (slotCategory === 'strong' || slotCategory === 'promo') {
      const candidates = w.segments.filter(
        (s) => s.category === slotCategory && s.remainingStock > 0 && inWindow(s),
      )
      const totalStock = candidates.reduce((acc, s) => acc + s.remainingStock, 0)
      if (totalStock <= 0) {
        actualCategory = 'none'
        chosen = w.segments.find((s) => s.category === 'none')
      } else {
        let r = Math.floor(Math.random() * totalStock)
        for (const seg of candidates) {
          r -= seg.remainingStock
          if (r < 0) {
            chosen = seg
            break
          }
        }
        chosen ??= candidates[candidates.length - 1]
        chosen.remainingStock -= 1
      }
    } else if (slotCategory === 'retry') {
      const retries = w.segments.filter((s) => s.category === 'retry')
      chosen = retries[Math.floor(Math.random() * retries.length)]
    } else {
      const nones = w.segments.filter((s) => s.category === 'none')
      chosen = nones[Math.floor(Math.random() * nones.length)]
    }

    const spin: PrizeWheelSpin = {
      id: crypto.randomUUID(),
      wheelId: w.id,
      batchNumber: w.currentBatchNumber,
      segmentId: chosen?.id ?? null,
      segmentLabel: chosen?.label ?? (actualCategory === 'retry' ? 'Otro intento' : 'Sin premio'),
      category: actualCategory,
      batchSlotCategory: slotCategory,
      personKey: person?.personKey ?? null,
      personName: person?.fullName ?? null,
      personIdentifier: person?.identifier ?? null,
      participantId: person?.participantId ?? null,
      playerId: person?.playerId ?? null,
      claimCode:
        actualCategory === 'strong' || actualCategory === 'promo' ? shortCode('PREM') : null,
      delivered: false,
      deliveredAt: null,
      deliveredById: null,
      deliveredByName: null,
      spunById: 'mock-operator',
      spunAt: new Date().toISOString(),
      requestId,
    }

    this.state.spins.unshift(spin)
    this.save()
    return structuredClone(spin)
  }

  listSpins(wheelId: string): PrizeWheelSpin[] {
    this.requireWheel(wheelId)
    return structuredClone(this.state.spins.filter((s) => s.wheelId === wheelId))
  }

  deliver(wheelId: string, spinId: string, operatorName: string): PrizeWheelSpin {
    this.requireWheel(wheelId)
    const spin = this.state.spins.find((s) => s.wheelId === wheelId && s.id === spinId)
    if (!spin) throw new ApiError('No se encontró el giro.', 404, undefined, 'WHEEL_SPIN_NOT_FOUND')
    if (spin.category !== 'strong' && spin.category !== 'promo') {
      throw new ApiError(
        'Este giro no corresponde a un premio.',
        409,
        undefined,
        'WHEEL_SPIN_NOT_PRIZE',
      )
    }
    spin.delivered = true
    spin.deliveredAt = new Date().toISOString()
    spin.deliveredByName = operatorName
    this.save()
    return structuredClone(spin)
  }

  exportCsv(wheelId: string): string {
    const spins = this.listSpins(wheelId)
    const header =
      'Fecha,Tanda,Categoria,Casilla,Persona,Identificador,CodigoCanje,Entregado,FechaEntrega,EntregadoPor'
    const rows = spins.map((s) =>
      [
        safeCsvCell(s.spunAt),
        s.batchNumber,
        safeCsvCell(s.category),
        safeCsvCell(s.segmentLabel),
        safeCsvCell(s.personName ?? ''),
        safeCsvCell(s.personIdentifier ?? ''),
        safeCsvCell(s.claimCode ?? ''),
        s.delivered ? 'Si' : 'No',
        safeCsvCell(s.deliveredAt ?? ''),
        safeCsvCell(s.deliveredByName ?? ''),
      ].join(','),
    )
    return [header, ...rows].join('\n')
  }

  getPublicInfo(wheelId: string, eventName: string): PrizeWheelPublicInfo {
    const w = this.requireWheel(wheelId)
    return {
      wheelId: w.id,
      wheelName: w.name,
      eventName,
      isOpen: w.isOpen,
      allowsPublicRegistration: w.participationMode === 'public_registration',
      termsText: w.termsText ?? null,
    }
  }

  registerPublicPlayer(
    wheelId: string,
    body: RegisterPrizeWheelPlayerRequest,
  ): RegisterPrizeWheelPlayerResponse {
    const w = this.requireWheel(wheelId)
    if (!body.consentAccepted) {
      throw new ApiError(
        'Debes aceptar el consentimiento.',
        400,
        undefined,
        'WHEEL_CONSENT_REQUIRED',
      )
    }
    if (w.participationMode !== 'public_registration') {
      throw new ApiError(
        'Registro público deshabilitado.',
        409,
        undefined,
        'WHEEL_PUBLIC_REGISTRATION_DISABLED',
      )
    }
    const phoneNorm = normalizePhone(body.phone)
    if (this.state.players.some((p) => p.wheelId === wheelId && p.phoneNormalized === phoneNorm)) {
      throw new ApiError(
        'Teléfono ya registrado.',
        409,
        undefined,
        'WHEEL_PHONE_ALREADY_REGISTERED',
      )
    }
    const player: MockPlayer = {
      id: crypto.randomUUID(),
      wheelId,
      fullName: body.fullName.trim(),
      phone: body.phone.trim(),
      phoneNormalized: phoneNorm,
      email: body.email?.trim() || null,
      turnCode: shortCode('T'),
      consentAccepted: true,
      createdAt: new Date().toISOString(),
    }
    this.state.players.push(player)
    this.save()
    return {
      playerId: player.id,
      fullName: player.fullName,
      turnCode: player.turnCode,
      wheelName: w.name,
    }
  }
}
