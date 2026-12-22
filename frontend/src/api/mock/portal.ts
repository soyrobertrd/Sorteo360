// Mock: portal. Métodos de MockApiClient (se montan en el prototipo desde mockClient.ts).
import {
  CiudadRequest,
  CiudadResponse,
  EventoDetail,
  PublicEventoDetail,
  type DecideRegistrationApprovalRequest,
  type PublicRegisterRequest,
  type PublicRegistrationResponse,
  type RegistrationApprovalDecisionResponse,
  type RegistrationFormSchemaResponse,
  type RegistrationTicketResponse,
  type ResolvedInvitationResponse,
  type SaveRegistrationFormSchemaRequest,
  type SubmitPublicRsvpRequest,
  type SubmitPublicRsvpResponse,
  type UnsubscribeResponse,
} from '../types'
import { ApiError } from '../client'
import {
  MOCK_DEMO_QR,
  assertTelefono,
  assertTimeZone,
  mockQrCode,
  mockQrImage,
  rechazo,
  rechazoDeCampo,
} from './mockShared'
import type { MockApiClient } from './mockClient'

export const portalMock = {
  async resolveRegistration(
    this: MockApiClient,
    token: string,
  ): Promise<ResolvedInvitationResponse> {
    await this.delay()
    const { evento, privado } = this.portalTokenEvent(token)
    const invitado = privado ? this.contacts.find((c) => c.email) : undefined
    return {
      event: this.portalEventDetail(evento),
      // Solo en un evento privado: un token público está hecho para reenviarse.
      prefill: invitado
        ? { firstName: invitado.firstName, lastName: invitado.lastName, email: invitado.email! }
        : null,
    }
  },

  async register(
    this: MockApiClient,
    body: PublicRegisterRequest,
  ): Promise<PublicRegistrationResponse> {
    await this.delay()
    for (const [campo, valor] of [
      ['FirstName', body.firstName],
      ['LastName', body.lastName],
      ['Email', body.email],
    ] as const) {
      if (!valor?.trim()) throw rechazoDeCampo(campo, `El campo [${campo}] es obligatorio.`)
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim())) {
      throw rechazoDeCampo('Email', 'El correo no tiene un formato válido.')
    }
    // Como convocatorias: el teléfono tiene que ser uno que el CRM acepte.
    assertTelefono(body.phone)

    // Sin token solo se entra a un evento público, abierto y sin terminar.
    const evento = body.token
      ? this.portalTokenEvent(body.token).evento
      : this.eventos.find(
          (e) => e.id === body.eventId && e.visibility === 'public' && this.portalEventLive(e),
        )
    if (!evento || evento.id !== body.eventId) throw rechazo('PUBLIC_REGISTRATION_NOT_FOUND', 404)

    const email = body.email.trim().toLowerCase()
    if (evento.visibility === 'private') {
      const invitados = (await this.eventParticipants(evento.id, {}))
        .filter((p) => p.origin === 'invited')
        .map((p) => p.email)
      const { correoEnListaBlanca } = await import('@/features/convocatorias/listaBlanca')
      if (!correoEnListaBlanca(evento.id, email, invitados)) {
        throw rechazo('REGISTRATION_NOT_INVITED', 403)
      }
    }
    const existente = [...this.portalRegistrations.values()].find(
      (r) => r.eventId === evento.id && r.email === email,
    )
    const registro = existente ?? {
      reference: `SORTEO360-${new Date().getFullYear()}-${String(++this.sequence).padStart(5, '0')}`,
      qrCode: mockQrCode(),
      eventId: evento.id,
      email,
      name: `${body.firstName.trim()} ${body.lastName.trim()}`,
      company: body.company?.trim() || null,
    }
    this.portalRegistrations.set(registro.qrCode, registro)
    if (!existente) await this.portalRegistrationSideEffects(evento, body, registro.reference)
    // Como el servicio: un reenvío no devuelve los códigos de la entrada.
    if (existente) {
      return {
        alreadyRegistered: true,
        reference: null,
        qrCode: null,
        event: this.portalEventDetail(evento),
      }
    }
    return {
      reference: registro.reference,
      qrCode: registro.qrCode,
      event: this.portalEventDetail(evento),
    }
  },

  /**
   * Lo que el servicio hace tras una inscripción nueva: el contacto se busca por correo en el CRM
   * y se crea si no está (spec convocatorias/06 §4.2). Además la deja en el store local de
   * registros públicos, que es de donde leen Invitados, Check-in y el escáner de la demo.
   */
  async portalRegistrationSideEffects(
    this: MockApiClient,
    evento: EventoDetail,
    body: PublicRegisterRequest,
    reference: string,
  ): Promise<void> {
    const email = body.email.trim().toLowerCase()
    if (!this.contacts.some((c) => c.email?.toLowerCase() === email)) {
      const now = this.now()
      this.contacts.push({
        ...this.contactFields(
          {
            firstName: body.firstName.trim(),
            lastName: body.lastName.trim(),
            email,
            phone: body.phone?.trim() || null,
          },
          false,
        ),
        id: this.newId('cnt'),
        classifications: [],
        createdAt: now,
        updatedAt: now,
      })
    }

    const { addRegistro, registrosPublicosGuardados } =
      await import('@/features/convocatorias/store')
    const yaGuardado = registrosPublicosGuardados().some(
      (r) => r.eventoId === evento.id && r.email.trim().toLowerCase() === email,
    )
    if (yaGuardado) return
    addRegistro({
      id: `reg-${evento.id}-${reference}`,
      eventoId: evento.id,
      eventoNombre: evento.name,
      nombre: `${body.firstName.trim()} ${body.lastName.trim()}`,
      empresa: body.company?.trim() || '',
      email,
      tipo: 'Invitado General',
      status: 'REGISTERED',
      score: 60,
    })
    // Un evento con asignación automática le da su silla al inscribirse.
    const { sentarSiEsAutomatico } = await import('@/features/convocatorias/mesas')
    sentarSiEsAutomatico(evento.id, {
      email,
      empresa: body.company?.trim() || '',
      categoria: 'Invitado General',
      fechaRegistro: this.now(),
    })
  },

  async getTicket(this: MockApiClient, qrCode: string): Promise<RegistrationTicketResponse> {
    await this.delay()
    const registro = this.portalRegistration(qrCode)
    const evento = registro && this.eventos.find((e) => e.id === registro.eventId)
    if (!registro || !evento) throw rechazo('PUBLIC_REGISTRATION_NOT_FOUND', 404)
    return {
      reference: registro.reference,
      name: registro.name,
      company: registro.company,
      event: this.portalEventDetail(evento),
    }
  },

  ticketQrUrl(this: MockApiClient, qrCode: string): string {
    return mockQrImage(qrCode)
  },

  /**
   * La inscripción del portal con ese QrCode. La entrada de demo se emite la primera vez que se
   * pide, en el primer evento público abierto, y desde ahí es una inscripción más.
   */
  portalRegistration(this: MockApiClient, qrCode: string) {
    let registro = this.portalRegistrations.get(qrCode)
    if (!registro && qrCode === MOCK_DEMO_QR) {
      const evento = this.eventos.find((e) => e.visibility === 'public' && this.portalEventLive(e))
      if (evento) {
        registro = {
          reference: `SORTEO360-${new Date().getFullYear()}-00001`,
          qrCode,
          eventId: evento.id,
          email: 'invitado.demo@example.com',
          name: 'Invitado Demo',
          company: 'Agencia Demo',
        }
        this.portalRegistrations.set(qrCode, registro)
      }
    }
    return registro
  },

  async unsubscribe(this: MockApiClient, token: string): Promise<UnsubscribeResponse> {
    await this.delay()
    if (token.endsWith('-limite')) throw rechazo('RATE_LIMITED', 429)
    const contacto = token === 'demo-baja' ? this.contacts.find((c) => c.email) : undefined
    if (!contacto) throw rechazo('PUBLIC_UNSUBSCRIBE_NOT_FOUND', 404)
    // La baja llega al CRM como un opt-out; repetirla no cambia nada.
    this.optedOutIds.add(contacto.id)
    contacto.canBeEmailed = false
    contacto.suppressionReason = 'opted_out'
    const email = contacto.email!
    return { maskedEmail: `${email[0]}***${email.slice(email.indexOf('@'))}` }
  },

  formSchemaKey(this: MockApiClient, eventId: string, participantType = 'general'): string {
    return `${eventId}::${participantType.trim().toLowerCase() || 'general'}`
  },

  async getRegistrationFormSchema(
    this: MockApiClient,
    eventId: string,
    participantType = 'general',
  ): Promise<RegistrationFormSchemaResponse> {
    await this.delay()
    const key = this.formSchemaKey(eventId, participantType)
    const existing = this.formSchemas.get(key)
    if (existing) return structuredClone(existing)
    const now = new Date().toISOString()
    return {
      id: `schema-${key}`,
      eventId,
      participantType: participantType.trim() || 'general',
      version: 1,
      isActive: true,
      fields: [],
      createdAt: now,
      updatedAt: now,
    }
  },

  async saveRegistrationFormSchema(
    this: MockApiClient,
    eventId: string,
    body: SaveRegistrationFormSchemaRequest,
  ): Promise<RegistrationFormSchemaResponse> {
    await this.delay()
    const participantType = body.participantType.trim() || 'general'
    const key = this.formSchemaKey(eventId, participantType)
    const prev = this.formSchemas.get(key)
    const now = new Date().toISOString()
    const next: RegistrationFormSchemaResponse = {
      id: prev?.id ?? `schema-${key}`,
      eventId,
      participantType,
      version: (prev?.version ?? 0) + 1,
      isActive: body.isActive ?? true,
      fields: structuredClone(body.fields),
      createdAt: prev?.createdAt ?? now,
      updatedAt: now,
    }
    this.formSchemas.set(key, next)
    return structuredClone(next)
  },

  async getPublicFormSchema(
    this: MockApiClient,
    eventId: string,
    participantType = 'general',
  ): Promise<RegistrationFormSchemaResponse> {
    return this.getRegistrationFormSchema(eventId, participantType)
  },

  async decideRegistrationApproval(
    this: MockApiClient,
    eventId: string,
    registrationId: string,
    body: DecideRegistrationApprovalRequest,
  ): Promise<RegistrationApprovalDecisionResponse> {
    await this.delay()
    const decision: RegistrationApprovalDecisionResponse = {
      registrationId,
      approvalStatus: body.status,
      approvalDecidedAt: new Date().toISOString(),
      approvalDecidedBy: 'mock-operator',
      approvalNote: body.note ?? null,
    }
    this.registrationApprovals.set(`${eventId}::${registrationId}`, decision)
    return { ...decision }
  },

  async submitPublicRsvp(
    this: MockApiClient,
    body: SubmitPublicRsvpRequest,
  ): Promise<SubmitPublicRsvpResponse> {
    await this.delay()
    if (!body.token?.trim()) throw rechazo('PUBLIC_REGISTRATION_NOT_FOUND', 404)
    if (body.token.endsWith('-limite')) throw rechazo('RATE_LIMITED', 429)
    const result: SubmitPublicRsvpResponse = {
      rsvpStatus: body.status,
      rsvpRespondedAt: new Date().toISOString(),
    }
    this.publicRsvps.set(body.token, result)
    return { ...result }
  },

  /** El evento de un token de demostración, con los mismos rechazos que el servicio. */
  portalTokenEvent(this: MockApiClient, token: string): { evento: EventoDetail; privado: boolean } {
    if (token.endsWith('-limite')) throw rechazo('RATE_LIMITED', 429)
    const privado = token === 'demo-privado'
    const evento =
      token === 'demo-publico' || token === 'demo-cerrado' || privado
        ? this.eventos.find(
            (e) => e.visibility === (privado ? 'private' : 'public') && this.portalEventLive(e),
          )
        : undefined
    if (!evento) throw rechazo('PUBLIC_REGISTRATION_NOT_FOUND', 404)
    if (token === 'demo-cerrado') throw rechazo('REGISTRATIONS_CLOSED', 409)
    return { evento, privado }
  },

  /** Ni cancelado ni cerrado: un token solo vale mientras el evento sigue en pie. */
  portalEventLive(this: MockApiClient, e: EventoDetail): boolean {
    return e.status === 'planning' || e.status === 'in_progress'
  },

  portalEventDetail(this: MockApiClient, e: EventoDetail): PublicEventoDetail {
    return {
      ...this.toPublicEvento(e),
      description: e.description ?? null,
      organizer: null,
    }
  },

  // ---------- Ciudades ----------

  async updateCiudad(
    this: MockApiClient,
    eventoId: string,
    ciudadId: string,
    body: CiudadRequest,
  ): Promise<CiudadResponse> {
    await this.delay()
    const evento = this.findEvento(eventoId)
    this.assertEditable(evento)
    const ciudad = evento.cities.find((c) => c.id === ciudadId)
    if (!ciudad) throw new ApiError('Ciudad no encontrada.', 404)
    assertTimeZone(body.timeZone)
    Object.assign(ciudad, {
      name: body.name,
      country: body.country,
      date: body.date ?? null,
      displayOrder: body.displayOrder ?? ciudad.displayOrder,
      timeZone: body.timeZone,
    })
    evento.updatedAt = this.now()
    return structuredClone(ciudad)
  },
}

export type PortalMock = typeof portalMock
