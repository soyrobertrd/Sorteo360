// Mock: puerta. Métodos de MockApiClient (se montan en el prototipo desde mockClient.ts).
import {
  BatchCheckInRequest,
  BatchCheckInResponse,
  CreateDoorAssignmentRequest,
  DoorArrivalsResponse,
  DoorAssignment,
  DoorAudience,
  DoorCheckInRequest,
  DoorCheckInResponse,
  DoorConfigInput,
  DoorPeopleResponse,
  DoorPerson,
  DoorSummary,
  DoorWalkInRequest,
  EventDoor,
  type RaffleParticipantItem,
} from '../types'
import { ROLES } from '@/auth/roles'
import { currentMockIdentity } from '@/auth/mockIdentity'
import { ApiError } from '../client'
import { FORBIDDEN_MESSAGE } from '@/lib/labels'
import { getPlanDefinition } from '@/features/cuenta/planes'
import { idNormalizado, rechazo } from './mockShared'
import type { MockApiClient } from './mockClient'

export const puertaMock = {
  puertasDe(this: MockApiClient, eventId: string): EventDoor[] {
    this.findEvento(eventId)
    return (this.puertas[this.padronDe(eventId)] ??= [])
  },

  async listDoors(this: MockApiClient, eventId: string): Promise<EventDoor[]> {
    await this.delay()
    return structuredClone(this.puertasDe(eventId)).sort((a, b) => a.name.localeCompare(b.name))
  },

  async createDoor(
    this: MockApiClient,
    eventId: string,
    name: string,
    sessionId?: string | null,
    audience: DoorAudience = 'all',
    config?: DoorConfigInput,
  ): Promise<EventDoor> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const nombre = name.trim()
    if (!nombre || nombre.length > 60) throw rechazo('DOOR_INVALID', 400)
    const puertas = this.puertasDe(eventId)
    if (puertas.some((d) => d.name === nombre)) throw rechazo('DOOR_NAME_TAKEN')
    const door: EventDoor = {
      id: crypto.randomUUID(),
      name: nombre,
      active: true,
      sessionId: sessionId ?? null,
      audience,
      capacity: config?.capacity ?? null,
      opensAt: config?.opensAt ?? null,
      closesAt: config?.closesAt ?? null,
      allowedTypes: config?.allowedTypes ?? null,
    }
    puertas.push(door)
    this.persistState()
    return structuredClone(door)
  },

  async updateDoor(
    this: MockApiClient,
    eventId: string,
    doorId: string,
    name: string,
    active: boolean,
    audience?: DoorAudience,
    config?: DoorConfigInput,
  ): Promise<EventDoor> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const nombre = name.trim()
    if (!nombre || nombre.length > 60) throw rechazo('DOOR_INVALID', 400)
    const puertas = this.puertasDe(eventId)
    const door = puertas.find((d) => d.id === doorId)
    if (!door) throw rechazo('DOOR_NOT_FOUND', 404)
    if (nombre !== door.name && puertas.some((d) => d.name === nombre))
      throw rechazo('DOOR_NAME_TAKEN')
    Object.assign(door, {
      name: nombre,
      active,
      audience: audience ?? door.audience ?? 'all',
      ...(config !== undefined
        ? {
            capacity: config.capacity ?? null,
            opensAt: config.opensAt ?? null,
            closesAt: config.closesAt ?? null,
            allowedTypes: config.allowedTypes ?? null,
          }
        : {}),
    })
    this.persistState()
    return structuredClone(door)
  },

  async deleteDoor(this: MockApiClient, eventId: string, doorId: string): Promise<void> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const puertas = this.puertasDe(eventId)
    const door = puertas.find((d) => d.id === doorId)
    if (!door) throw rechazo('DOOR_NOT_FOUND', 404)
    const usada = (this.raffleParticipants[this.padronDe(eventId)] ?? []).some(
      (p) => p.checkedInDoorName === door.name,
    )
    if (usada) door.active = false
    else this.puertas[this.padronDe(eventId)] = puertas.filter((d) => d !== door)
    this.persistState()
  },

  personaDePuerta(this: MockApiClient, p: RaffleParticipantItem): DoorPerson {
    return {
      id: p.id,
      name: p.fullName,
      employeeCode: p.employeeCode ?? null,
      detail: p.location ?? p.department ?? p.company ?? null,
      checkedIn: p.checkedIn,
      checkedInAt: p.checkedInAt,
      doorName: p.checkedInDoorName ?? null,
      checkedInByName: p.checkedInByName ?? null,
    }
  },

  /** Como `DoorService.CheckInAsync`: varias coincidencias no registran a nadie. */
  async doorCheckIn(
    this: MockApiClient,
    eventId: string,
    body: DoorCheckInRequest,
  ): Promise<DoorCheckInResponse> {
    await this.delay()
    if (!currentMockIdentity().roles.includes(ROLES.checkInWrite))
      throw new ApiError(FORBIDDEN_MESSAGE, 403)
    const roster = this.padronDe(eventId)
    let door: EventDoor | null = null
    if (body.doorId) {
      door = this.puertasDe(eventId).find((d) => d.id === body.doorId) ?? null
      if (!door) throw rechazo('DOOR_NOT_FOUND', 404)
      if (!door.active) throw rechazo('DOOR_INACTIVE')
      if (door.audience === 'vendors') throw rechazo('DOOR_VENDORS_ONLY')
    }
    const codigo = (body.participantId ?? body.code ?? '').trim()
    if (!codigo) throw rechazo('DOOR_INVALID', 400)
    const id = idNormalizado(codigo)
    const padron = this.raffleParticipants[roster] ?? []
    const coinciden = padron.filter(
      (p) =>
        p.id === codigo ||
        p.qrCode === codigo ||
        p.ticketNumber === codigo ||
        p.email === codigo.toLowerCase() ||
        (id !== null && idNormalizado(p.employeeCode) === id),
    )
    if (coinciden.length === 0) {
      // Una inscripción del portal (su entrada con QR) también entra por la puerta
      const registro = this.portalRegistration(codigo)
      const fila =
        registro?.eventId === eventId
          ? (await this.doorRegistrations(eventId)).find((r) => r.qrCode === codigo)
          : undefined
      if (!fila) return { status: 'not_found', person: null, checkInId: null, candidates: [] }
      const hecho = this.stampCheckIn(fila)
      return {
        status: hecho.alreadyCheckedIn ? 'already' : 'entered',
        person: {
          id: fila.registrationId,
          name: `${fila.firstName} ${fila.lastName}`.trim(),
          employeeCode: fila.reference,
          detail: fila.company,
          checkedIn: true,
          checkedInAt: hecho.checkedInAt,
          doorName: null,
          checkedInByName: null,
        },
        checkInId: fila.registrationId,
        candidates: [],
      }
    }
    if (coinciden.length > 1)
      return {
        status: 'ambiguous',
        person: null,
        checkInId: null,
        candidates: coinciden.map((p) => this.personaDePuerta(p)),
      }
    const p = coinciden[0]
    if (door?.sessionId) {
      const sesion = this.sesionesDe(eventId).find((x) => x.id === door.sessionId)
      const inscrita = this.inscripciones.some(
        (i) => i.sessionId === door.sessionId && i.participantId === p.id,
      )
      if (sesion?.requiresRegistration && !inscrita)
        return {
          status: 'not_registered',
          person: this.personaDePuerta(p),
          checkInId: null,
          candidates: [],
          detail: `No está inscrita en «${sesion.name}».`,
        }
      if (
        this.entradasDeSesion.some(
          (e) => e.sessionId === door.sessionId && e.participantId === p.id,
        )
      )
        return {
          status: 'already',
          person: this.personaDePuerta(p),
          checkInId: null,
          candidates: [],
        }
      const entrada = { id: crypto.randomUUID(), sessionId: door.sessionId, participantId: p.id }
      this.entradasDeSesion.push(entrada)
      if (!p.checkedIn)
        Object.assign(p, {
          checkedIn: true,
          checkedInAt: this.now(),
          checkedInDoorName: door.name,
          checkedInByName: currentMockIdentity().nombre,
        })
      this.persistState()
      return {
        status: 'entered',
        person: this.personaDePuerta(p),
        checkInId: entrada.id,
        candidates: [],
      }
    }
    if (p.checkedIn)
      return { status: 'already', person: this.personaDePuerta(p), checkInId: null, candidates: [] }
    Object.assign(p, {
      checkedIn: true,
      checkedInAt: this.now(),
      checkedInDoorName: door?.name ?? null,
      checkedInByName: currentMockIdentity().nombre,
    })
    const entrada = { id: crypto.randomUUID(), roster, participantId: p.id, deshecha: false }
    this.entradas.push(entrada)
    // La lista y el pie de la puerta cuentan por `checkIns`: la entrada tiene que constar ahí
    this.checkIns.set(`reg-${eventId}-${p.id}`, {
      checkedInAt: p.checkedInAt ?? this.now(),
      checkedInById: currentMockIdentity().sub,
    })
    this.persistState()
    return {
      status: 'entered',
      person: this.personaDePuerta(p),
      checkInId: entrada.id,
      candidates: [],
    }
  },

  async undoDoorCheckIn(this: MockApiClient, eventId: string, checkInId: string): Promise<void> {
    await this.delay()
    if (!currentMockIdentity().roles.includes(ROLES.checkInWrite))
      throw new ApiError(FORBIDDEN_MESSAGE, 403)
    const roster = this.padronDe(eventId)
    const entrada = this.entradas.find(
      (e) => e.id === checkInId && e.roster === roster && !e.deshecha,
    )
    if (!entrada) throw rechazo('CHECK_IN_NOT_FOUND', 404)
    entrada.deshecha = true
    const p = (this.raffleParticipants[roster] ?? []).find((x) => x.id === entrada.participantId)
    if (p)
      Object.assign(p, {
        checkedIn: false,
        checkedInAt: null,
        checkedInDoorName: null,
        checkedInByName: null,
      })
    this.persistState()
  },

  async searchDoorPeople(
    this: MockApiClient,
    eventId: string,
    params: { q?: string; checkedIn?: boolean; page?: number; pageSize?: number },
  ): Promise<DoorPeopleResponse> {
    await this.delay()
    this.findEvento(eventId)
    const sinTildes = (t: string) =>
      t
        .normalize('NFD')
        .replace(/\p{Mn}/gu, '')
        .toLowerCase()
    const terminos = sinTildes(params.q ?? '')
      .split(/\s+/)
      .filter(Boolean)
    const todos = (this.raffleParticipants[this.padronDe(eventId)] ?? [])
      .filter((p) => params.checkedIn === undefined || p.checkedIn === params.checkedIn)
      .filter((p) => {
        const texto = sinTildes(
          [p.fullName, idNormalizado(p.employeeCode), p.department, p.location].join(' '),
        )
        return terminos.every((t) => texto.includes(t))
      })
      .sort((a, b) => a.fullName.localeCompare(b.fullName))
    const size = Math.min(100, Math.max(1, params.pageSize ?? 25))
    const page = Math.max(1, params.page ?? 1)
    return {
      items: todos.slice((page - 1) * size, page * size).map((p) => this.personaDePuerta(p)),
      total: todos.length,
    }
  },

  /** Como `DoorService.WalkInAsync`: solo con `walk_ins` en el evento; agrega y registra la entrada. */
  async doorWalkIn(
    this: MockApiClient,
    eventId: string,
    body: DoorWalkInRequest,
  ): Promise<DoorCheckInResponse> {
    await this.delay()
    if (!currentMockIdentity().roles.includes(ROLES.checkInWrite))
      throw new ApiError(FORBIDDEN_MESSAGE, 403)
    const fullName = body.fullName.trim()
    const idNumber = body.idNumber.trim()
    if (!fullName || !idNumber || fullName.length > 120 || idNumber.length > 30)
      throw rechazo('DOOR_INVALID', 400)
    const dueno = this.findEvento(this.padronDe(eventId))
    if (!dueno.modules?.includes('walk_ins')) throw rechazo('DOOR_WALK_INS_CLOSED')
    const id = idNormalizado(idNumber)
    const padron = this.raffleParticipants[this.padronDe(eventId)] ?? []
    let persona = padron.find((p) => id !== null && idNormalizado(p.employeeCode) === id)
    if (!persona) {
      if (body.authorizeOverLimit) {
        if (!currentMockIdentity().roles.includes(ROLES.rafflesWrite))
          throw new ApiError(FORBIDDEN_MESSAGE, 403)
      } else {
        const tope = getPlanDefinition(this.currentAccountRecord().plan).limits
          .maxParticipantsPerRaffle
        if (tope !== null && padron.length >= tope) throw rechazo('DOOR_CAPACITY_REACHED')
      }
      await this.importarPadron(eventId, {
        participants: [{ fullName, employeeCode: idNumber, email: body.email?.trim() || null }],
        markCheckedIn: false,
        source: 'door',
      })
      persona = (this.raffleParticipants[this.padronDe(eventId)] ?? []).find(
        (p) => idNormalizado(p.employeeCode) === id,
      )
    }
    if (!persona) throw rechazo('DOOR_INVALID', 400)
    return this.doorCheckIn(eventId, {
      participantId: persona.id,
      doorId: body.doorId ?? null,
      method: 'manual',
    })
  },

  async doorSummary(this: MockApiClient, eventId: string): Promise<DoorSummary> {
    await this.delay()
    const padron = this.raffleParticipants[this.padronDe(eventId)] ?? []
    const entraron = padron.filter((p) => p.checkedIn)
    const contar = (clave: (p: RaffleParticipantItem) => string) =>
      Object.entries(
        entraron.reduce<Record<string, number>>((acc, p) => {
          acc[clave(p)] = (acc[clave(p)] ?? 0) + 1
          return acc
        }, {}),
      )
        .map(([label, count]) => ({ label, count }))
        .sort((a, b) => b.count - a.count)
    return {
      registered: padron.length,
      checkedIn: entraron.length,
      checkedInUnique: entraron.length,
      currentlyInside: entraron.length,
      checkedOutTotal: 0,
      byDoor: contar((p) => p.checkedInDoorName ?? 'Sin puerta'),
      byOperator: contar((p) => p.checkedInByName ?? 'Sin registrar'),
      byHour: [],
      byHost: [],
      byMethod: [],
    }
  },

  async doorArrivals(this: MockApiClient, eventId: string): Promise<DoorArrivalsResponse> {
    return this.doorSummary(eventId)
  },

  async doorCheckOut(
    this: MockApiClient,
    eventId: string,
    body: DoorCheckInRequest,
  ): Promise<DoorCheckInResponse> {
    await this.delay()
    if (!currentMockIdentity().roles.includes(ROLES.checkInWrite))
      throw new ApiError(FORBIDDEN_MESSAGE, 403)
    const codigo = (body.participantId ?? body.code ?? '').trim()
    if (!codigo) throw rechazo('DOOR_INVALID', 400)
    const padron = this.raffleParticipants[this.padronDe(eventId)] ?? []
    const id = idNormalizado(codigo)
    const coinciden = padron.filter(
      (p) =>
        p.id === codigo ||
        p.qrCode === codigo ||
        p.ticketNumber === codigo ||
        (id !== null && idNormalizado(p.employeeCode) === id),
    )
    if (coinciden.length === 0) {
      return { status: 'not_found', person: null, checkInId: null, candidates: [] }
    }
    if (coinciden.length > 1) {
      return {
        status: 'ambiguous',
        person: null,
        checkInId: null,
        candidates: coinciden.map((p) => this.personaDePuerta(p)),
      }
    }
    const p = coinciden[0]
    if (!p.checkedIn) {
      return {
        status: 'not_inside',
        person: this.personaDePuerta(p),
        checkInId: null,
        candidates: [],
      }
    }
    return {
      status: 'exited',
      person: { ...this.personaDePuerta(p), insideEvent: false },
      checkInId: crypto.randomUUID(),
      candidates: [],
      insideEvent: false,
      checkedOutAt: new Date().toISOString(),
    }
  },

  async batchCheckIn(
    this: MockApiClient,
    eventId: string,
    body: BatchCheckInRequest,
  ): Promise<BatchCheckInResponse> {
    let seen = this.batchIdempotency.get(eventId)
    if (!seen) {
      seen = new Map()
      this.batchIdempotency.set(eventId, seen)
    }
    const results: BatchCheckInResponse['results'] = []
    for (const item of body.items) {
      if (item.idempotencyKey && seen.has(item.idempotencyKey)) {
        const prev = seen.get(item.idempotencyKey)!
        results.push({
          ...prev,
          status: 'duplicate',
        })
        continue
      }
      const req: DoorCheckInRequest = {
        code: item.code ?? null,
        participantId: item.attendeeId ?? null,
        doorId: item.doorId ?? null,
        method: item.method,
      }
      const res =
        item.action === 'out'
          ? await this.doorCheckOut(eventId, req)
          : await this.doorCheckIn(eventId, req)
      const mappedStatus: BatchCheckInResponse['results'][number]['status'] =
        res.status === 'not_inside' || res.status === 'ambiguous' || res.status === 'not_registered'
          ? 'invalid'
          : res.status
      const entry: BatchCheckInResponse['results'][number] = {
        idempotencyKey: item.idempotencyKey,
        status: mappedStatus,
        checkInId: res.checkInId,
        effectiveAt: item.actionAt,
        errorCode: null,
        detail: res.detail ?? null,
      }
      if (item.idempotencyKey) {
        seen.set(item.idempotencyKey, entry)
      }
      results.push(entry)
    }
    return { results }
  },

  async listDoorAssignments(this: MockApiClient, eventId: string): Promise<DoorAssignment[]> {
    await this.delay()
    return structuredClone(this.doorAssignments[eventId] ?? [])
  },

  async createDoorAssignment(
    this: MockApiClient,
    eventId: string,
    body: CreateDoorAssignmentRequest,
  ): Promise<DoorAssignment> {
    await this.delay()
    const item: DoorAssignment = {
      id: crypto.randomUUID(),
      eventId,
      userId: body.userId,
      doorId: body.doorId ?? null,
      role: body.role,
      expiresAt: body.expiresAt ?? new Date(Date.now() + 4 * 3600_000).toISOString(),
      revokedAt: null,
      createdAt: new Date().toISOString(),
    }
    ;(this.doorAssignments[eventId] ??= []).push(item)
    return structuredClone(item)
  },

  async revokeDoorAssignment(
    this: MockApiClient,
    eventId: string,
    assignmentId: string,
  ): Promise<void> {
    await this.delay()
    const lista = this.doorAssignments[eventId] ?? []
    const item = lista.find((a) => a.id === assignmentId)
    if (item) item.revokedAt = new Date().toISOString()
  },
}

export type PuertaMock = typeof puertaMock
