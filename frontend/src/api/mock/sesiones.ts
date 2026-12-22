// Mock: sesiones. Métodos de MockApiClient (se montan en el prototipo desde mockClient.ts).
import {
  EventSession,
  GroupMemberInput,
  GroupRegistrationResponse,
  RegisterGroupRequest,
  ReservePublicSessionRequest,
  SaveSessionQuotasRequest,
  SessionAvailabilityResponse,
  SessionQuotaInput,
  SessionRegistrationRequest,
  SessionRequest,
  SessionReservationResponse,
} from '../types'
import { ROLES } from '@/auth/roles'
import { ApiError } from '../client'
import { idNormalizado, rechazo } from './mockShared'
import type { MockApiClient } from './mockClient'

export const sesionesMock = {
  sesionesDe(this: MockApiClient, eventId: string) {
    this.findEvento(eventId)
    return (this.sesiones[this.padronDe(eventId)] ??= [])
  },

  conCuentas(this: MockApiClient, s: EventSession & { eventId: string }): EventSession {
    const registered = this.inscripciones.filter((i) => i.sessionId === s.id).length
    const { eventId: _ignorado, ...sesion } = s
    void _ignorado
    return {
      ...sesion,
      registered,
      checkedIn: this.entradasDeSesion.filter((e) => e.sessionId === s.id).length,
      seatsLeft: s.capacity == null ? null : Math.max(0, s.capacity - registered),
    }
  },

  validarSesion(this: MockApiClient, body: SessionRequest) {
    if (!body.name.trim() || body.name.trim().length > 120 || body.endsAt <= body.startsAt)
      throw rechazo('SESSION_INVALID', 400)
    if (body.capacity != null && body.capacity < 1) throw rechazo('SESSION_INVALID', 400)
  },

  async listSessions(this: MockApiClient, eventId: string): Promise<EventSession[]> {
    await this.delay()
    return this.sesionesDe(eventId)
      .map((x) => this.conCuentas(x))
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
  },

  async createSession(
    this: MockApiClient,
    eventId: string,
    body: SessionRequest,
  ): Promise<EventSession> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    this.validarSesion(body)
    const sesion = {
      id: crypto.randomUUID(),
      eventId: this.padronDe(eventId),
      name: body.name.trim(),
      startsAt: body.startsAt,
      endsAt: body.endsAt,
      location: body.location?.trim() || null,
      capacity: body.capacity ?? null,
      requiresRegistration: body.requiresRegistration,
      allowsOverlap: body.allowsOverlap,
      publicRegistration: body.publicRegistration,
      cancelled: false,
      registered: 0,
      checkedIn: 0,
      seatsLeft: body.capacity ?? null,
    }
    this.sesionesDe(eventId).push(sesion)
    this.persistState()
    return this.conCuentas(sesion)
  },

  async updateSession(
    this: MockApiClient,
    eventId: string,
    sessionId: string,
    body: SessionRequest,
  ): Promise<EventSession> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    this.validarSesion(body)
    const sesion = this.sesionesDe(eventId).find((x) => x.id === sessionId)
    if (!sesion) throw rechazo('SESSION_NOT_FOUND', 404)
    Object.assign(sesion, {
      ...body,
      name: body.name.trim(),
      location: body.location?.trim() || null,
    })
    this.persistState()
    return this.conCuentas(sesion)
  },

  async cancelSession(this: MockApiClient, eventId: string, sessionId: string): Promise<void> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const sesion = this.sesionesDe(eventId).find((x) => x.id === sessionId)
    if (!sesion) throw rechazo('SESSION_NOT_FOUND', 404)
    sesion.cancelled = true
    this.persistState()
  },

  /** Como `SessionService.RegisterAsync`: cupo y choque de horario, todo o nada. */
  inscribir(
    this: MockApiClient,
    eventId: string,
    body: SessionRegistrationRequest,
    publico: boolean,
  ): EventSession[] {
    const clave = body.idOrEmail.trim()
    // Sin sesiones solo el formulario público (registro por QR), con nombre y con `walk_ins`.
    const soloPadron = publico && body.sessionIds.length === 0
    if (!clave || (body.sessionIds.length === 0 && (!soloPadron || !body.fullName?.trim())))
      throw rechazo('SESSION_INVALID', 400)
    const sesiones = this.sesionesDe(eventId)
    const pedidas = [...new Set(body.sessionIds)].map((id) => {
      const s = sesiones.find((x) => x.id === id)
      if (!s || s.cancelled || (publico && !s.publicRegistration))
        throw rechazo('SESSION_NOT_FOUND', 404)
      return s
    })
    const roster = this.padronDe(eventId)
    const abierto = this.findEvento(roster).modules?.includes('walk_ins')
    if (soloPadron && !abierto) throw rechazo('SESSION_REGISTRATION_CLOSED', 400)
    const padron = (this.raffleParticipants[roster] ??= [])
    const id = idNormalizado(clave)
    const coinciden = padron.filter(
      (p) =>
        p.id === clave ||
        p.email === clave.toLowerCase() ||
        (id !== null && idNormalizado(p.employeeCode) === id),
    )
    let persona = coinciden.length === 1 ? coinciden[0] : undefined
    const nueva = !persona
    if (!persona) {
      // Lista cerrada, como en la puerta: un desconocido solo entra si el evento tiene `walk_ins`.
      if (!publico || !abierto || !body.fullName?.trim())
        throw rechazo('SESSION_PERSON_NOT_FOUND', 404)
      persona = {
        id: `part-${crypto.randomUUID()}`,
        fullName: body.fullName.trim(),
        email: clave.includes('@') ? clave.toLowerCase() : null,
        identityKey: clave.includes('@') ? clave.toLowerCase() : `id:${clave}`,
        company: null,
        employeeCode: clave.includes('@') ? null : clave,
        phone: null,
        qrCode: `QR-${crypto.randomUUID().slice(0, 8)}`,
        checkedIn: false,
        checkedInAt: null,
        source: 'manual',
        qualified: true,
        override: null,
      }
    }
    const pid = persona.id
    const tomadas = sesiones.filter(
      (x) =>
        !x.cancelled &&
        this.inscripciones.some((i) => i.sessionId === x.id && i.participantId === pid),
    )
    for (const s of pedidas) {
      if (tomadas.some((t) => t.id === s.id)) continue
      const choca = tomadas.find(
        (t) =>
          !t.allowsOverlap && !s.allowsOverlap && t.startsAt < s.endsAt && s.startsAt < t.endsAt,
      )
      if (choca)
        throw new ApiError(
          `«${s.name}» es a la misma hora que «${choca.name}», en la que ya está inscrita la persona.`,
          409,
        )
      if (
        s.capacity != null &&
        this.inscripciones.filter((i) => i.sessionId === s.id).length >= s.capacity
      )
        throw new ApiError(`La sesión «${s.name}» no tiene cupo.`, 409)
      tomadas.push(s)
    }
    // Entra al padrón recién cuando todo pasó, como en el servicio.
    if (nueva) padron.push(persona)
    for (const s of pedidas)
      if (!this.inscripciones.some((i) => i.sessionId === s.id && i.participantId === pid))
        this.inscripciones.push({ sessionId: s.id, participantId: pid })
    this.persistState()
    return pedidas.map((x) => this.conCuentas(x))
  },

  async registerInSessions(
    this: MockApiClient,
    eventId: string,
    body: SessionRegistrationRequest,
  ): Promise<EventSession[]> {
    await this.delay()
    return this.inscribir(eventId, body, false)
  },

  async listPublicSessions(this: MockApiClient, eventId: string): Promise<EventSession[]> {
    await this.delay()
    return this.sesionesDe(eventId)
      .filter((x) => x.publicRegistration && !x.cancelled)
      .map((x) => this.conCuentas(x))
  },

  async publicRegisterInSessions(
    this: MockApiClient,
    eventId: string,
    body: SessionRegistrationRequest,
  ): Promise<EventSession[]> {
    await this.delay()
    return this.inscribir(eventId, body, true)
  },

  // ---------- Fase 2: Cuotas por sesión y registro grupal (convocatorias-service) ----------

  buildSessionAvailability(
    this: MockApiClient,
    eventId: string,
    quotas: SessionQuotaInput[],
  ): SessionAvailabilityResponse[] {
    const reservations = this.sessionReservationsByEvent.get(eventId) ?? []
    return quotas.map((q) => {
      const reservedCount = reservations.filter((r) => r.sessionId === q.sessionId).length
      const capacity = q.capacity ?? null
      const remainingCapacity = capacity === null ? null : Math.max(0, capacity - reservedCount)
      const isFull = capacity !== null && reservedCount >= capacity
      return {
        sessionId: q.sessionId,
        name: q.name,
        room: q.room ?? null,
        capacity,
        accessMode: q.accessMode,
        reservedCount,
        remainingCapacity,
        isFull,
      }
    })
  },

  async getSessionQuotas(
    this: MockApiClient,
    eventId: string,
  ): Promise<SessionAvailabilityResponse[]> {
    await this.delay()
    const quotas = this.sessionQuotasByEvent.get(eventId) ?? []
    return this.buildSessionAvailability(eventId, quotas)
  },

  async saveSessionQuotas(
    this: MockApiClient,
    eventId: string,
    body: SaveSessionQuotasRequest,
  ): Promise<SessionAvailabilityResponse[]> {
    await this.delay()
    const validModes = new Set(['public', 'registered_only', 'checked_in_only'])
    const normalized: SessionQuotaInput[] = (body.sessions ?? []).map((s) => {
      if (!s.sessionId.trim() || !s.name.trim()) {
        throw new ApiError('sessionId y name son obligatorios.', 400)
      }
      if (!validModes.has(s.accessMode)) {
        throw new ApiError(`Modo de acceso inválido: ${s.accessMode}`, 400)
      }
      if (s.capacity !== null && s.capacity < 1) {
        throw new ApiError('capacity debe ser null o mayor a 0.', 400)
      }
      return {
        sessionId: s.sessionId.trim(),
        name: s.name.trim(),
        room: s.room?.trim() || null,
        capacity: s.capacity ?? null,
        accessMode: s.accessMode,
      }
    })
    this.sessionQuotasByEvent.set(eventId, normalized)
    return this.buildSessionAvailability(eventId, normalized)
  },

  async getPublicSessions(
    this: MockApiClient,
    eventId: string,
  ): Promise<SessionAvailabilityResponse[]> {
    await this.delay()
    const quotas = this.sessionQuotasByEvent.get(eventId) ?? []
    return this.buildSessionAvailability(eventId, quotas)
  },

  async reservePublicSession(
    this: MockApiClient,
    eventId: string,
    sessionId: string,
    body: ReservePublicSessionRequest,
  ): Promise<SessionReservationResponse> {
    await this.delay()
    const quotas = this.sessionQuotasByEvent.get(eventId) ?? []
    const quota = quotas.find((q) => q.sessionId === sessionId)
    if (!quota) {
      throw new ApiError('Sesión no encontrada.', 404, undefined, 'SESSION_NOT_FOUND')
    }

    const reservations = this.sessionReservationsByEvent.get(eventId) ?? []
    const sessionReservations = reservations.filter((r) => r.sessionId === sessionId)

    const email = body.email?.trim().toLowerCase() || null
    const registrationId = body.registrationId?.trim() || null

    if (quota.accessMode === 'registered_only' || quota.accessMode === 'checked_in_only') {
      const matched = registrationId
        ? [...this.portalRegistrations.values()].some(
            (r) => r.eventId === eventId && r.reference === registrationId,
          ) ||
          (this.raffleParticipants[this.padronDe(eventId)] ?? []).some(
            (p) => p.id === registrationId,
          )
        : email
          ? [...this.portalRegistrations.values()].some(
              (r) => r.eventId === eventId && r.email.toLowerCase() === email,
            ) ||
            (this.raffleParticipants[this.padronDe(eventId)] ?? []).some(
              (p) => p.email?.toLowerCase() === email,
            )
          : false

      if (!matched) {
        throw new ApiError(
          'Esta sesión requiere estar registrado en el evento.',
          403,
          undefined,
          'SESSION_ACCESS_DENIED',
        )
      }

      if (quota.accessMode === 'checked_in_only') {
        const checkedIn = (this.raffleParticipants[this.padronDe(eventId)] ?? []).some(
          (p) =>
            p.checkedIn &&
            ((registrationId && p.id === registrationId) ||
              (email && p.email?.toLowerCase() === email)),
        )
        if (!checkedIn) {
          throw new ApiError(
            'Esta sesión requiere check-in previo en el evento.',
            403,
            undefined,
            'SESSION_CHECK_IN_REQUIRED',
          )
        }
      }
    }

    if (
      (registrationId && sessionReservations.some((r) => r.registrationId === registrationId)) ||
      (email && sessionReservations.some((r) => r.attendeeEmail?.toLowerCase() === email))
    ) {
      throw new ApiError(
        'Ya tienes una reserva en esta sesión.',
        409,
        undefined,
        'SESSION_ALREADY_RESERVED',
      )
    }

    if (quota.capacity !== null && sessionReservations.length >= quota.capacity) {
      throw new ApiError('La sesión no tiene cupo disponible.', 409, undefined, 'SESSION_FULL')
    }

    const reservation: SessionReservationResponse = {
      id: crypto.randomUUID(),
      accountId: '00000000-0000-0000-0000-000000000001',
      eventId,
      sessionId,
      registrationId,
      attendeeEmail: email,
      attendeeName: body.name?.trim() || null,
      reservedAt: new Date().toISOString(),
    }
    reservations.push(reservation)
    this.sessionReservationsByEvent.set(eventId, reservations)
    return reservation
  },

  async registerGroup(
    this: MockApiClient,
    eventId: string,
    body: RegisterGroupRequest,
  ): Promise<GroupRegistrationResponse> {
    await this.delay()
    const validatePerson = (p: GroupMemberInput | undefined, label: string) => {
      if (!p) throw new ApiError(`${label} is required.`, 400)
      if (!p.firstName?.trim()) throw new ApiError(`${label}.firstName is required.`, 400)
      if (!p.lastName?.trim()) throw new ApiError(`${label}.lastName is required.`, 400)
      if (!p.email?.trim() || !p.email.includes('@')) {
        throw new ApiError(`${label}.email must be a valid email address.`, 400)
      }
    }

    validatePerson(body.leader, 'leader')
    if (!Array.isArray(body.members) || body.members.length < 1) {
      throw new ApiError('At least 1 group member is required.', 400)
    }
    if (body.members.length > 50) {
      throw new ApiError('Group cannot exceed 50 members.', 400)
    }

    const seen = new Set<string>([body.leader.email.trim().toLowerCase()])
    for (let i = 0; i < body.members.length; i++) {
      validatePerson(body.members[i], `members[${i}]`)
      const norm = body.members[i].email.trim().toLowerCase()
      if (seen.has(norm)) {
        throw new ApiError(`Duplicate email '${body.members[i].email}' in group registration.`, 400)
      }
      seen.add(norm)
    }

    const groupId = crypto.randomUUID()
    const makeMember = (person: GroupMemberInput, isLeader: boolean) => {
      const registrationId = crypto.randomUUID()
      const reference = `GRP-${registrationId.slice(0, 8).toUpperCase()}`
      const qrCode = `QR-${registrationId.slice(0, 12).toUpperCase()}`
      const email = person.email.trim().toLowerCase()
      const name = `${person.firstName.trim()} ${person.lastName.trim()}`.trim()
      this.portalRegistrations.set(qrCode, {
        reference,
        qrCode,
        eventId,
        email,
        name,
        company: person.company?.trim() || null,
      })
      return {
        registrationId,
        isLeader,
        firstName: person.firstName.trim(),
        lastName: person.lastName.trim(),
        email,
        reference,
        qrCode,
      }
    }

    const members = [
      makeMember(body.leader, true),
      ...body.members.map((m) => makeMember(m, false)),
    ]

    const result: GroupRegistrationResponse = {
      groupId,
      eventId,
      totalRegistered: members.length,
      members,
    }

    const list = this.groupRegistrationsByEvent.get(eventId) ?? []
    list.push(result)
    this.groupRegistrationsByEvent.set(eventId, list)
    return result
  },
}

export type SesionesMock = typeof sesionesMock
