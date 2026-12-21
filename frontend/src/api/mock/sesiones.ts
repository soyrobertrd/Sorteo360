// Mock: sesiones. Métodos de MockApiClient (se montan en el prototipo desde mockClient.ts).
import { EventSession, SessionRegistrationRequest, SessionRequest } from '../types'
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


  async createSession(this: MockApiClient, eventId: string, body: SessionRequest): Promise<EventSession> {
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


  async updateSession(this: MockApiClient, 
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
  inscribir(this: MockApiClient, 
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


  async registerInSessions(this: MockApiClient, 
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


  async publicRegisterInSessions(this: MockApiClient, 
    eventId: string,
    body: SessionRegistrationRequest,
  ): Promise<EventSession[]> {
    await this.delay()
    return this.inscribir(eventId, body, true)
  },
}

export type SesionesMock = typeof sesionesMock
