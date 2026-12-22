// Mock: asistencia. Métodos de MockApiClient (se montan en el prototipo desde mockClient.ts).
import {
  CheckInResponse,
  DoorListResponse,
  ListDoorRegistrationsParams,
  NOTIFICATION_DELIVERY_STATUSES,
  PagedResponse,
  type CampaignResponse,
  type ContactCampaignResponse,
  type ContactCheckInResponse,
  type ListNotificationsParams,
  type ListParticipantsParams,
  type NotificationBatch,
  type NotificationHistoryItem,
  type ParticipantResponse,
  type ParticipantsCsvFile,
} from '../types'
import { currentMockIdentity } from '@/auth/mockIdentity'
import { seedContactCheckIns } from './seed'
import { ApiError } from '../client'
import { MockDoorRegistration, rechazo, rechazoDeCampo } from './mockShared'
import type { MockApiClient } from './mockClient'

export const asistenciaMock = {
  /**
   * Las inscripciones de un evento, una por correo: los invitados inscritos de la demo, que solo
   * se encuentran en la lista porque no tienen entrada, y las del portal, que traen su QrCode.
   */
  async doorRegistrations(this: MockApiClient, eventId: string): Promise<MockDoorRegistration[]> {
    const byEmail = new Map<string, MockDoorRegistration>()
    for (const p of await this.eventParticipants(eventId, { registered: true })) {
      if (!p.reference) continue
      const email = p.email.trim().toLowerCase()
      byEmail.set(email, {
        registrationId: `reg-${eventId}-${p.reference}`,
        firstName: p.firstName,
        lastName: p.lastName,
        company: p.company ?? null,
        reference: p.reference,
        email,
        qrCode: null,
      })
    }
    for (const r of this.portalRegistrations.values()) {
      if (r.eventId !== eventId) continue
      const [firstName, ...rest] = r.name.split(' ')
      byEmail.set(r.email, {
        registrationId: `reg-${eventId}-${r.reference}`,
        firstName,
        lastName: rest.join(' '),
        company: r.company,
        reference: r.reference,
        email: r.email,
        qrCode: r.qrCode,
      })
    }
    for (const p of this.raffleParticipants[this.padronDe(eventId)] ?? []) {
      const [firstName, ...rest] = p.fullName.trim().split(/\s+/)
      byEmail.set(p.identityKey, {
        registrationId: `reg-${eventId}-${p.id}`,
        firstName: firstName || p.fullName,
        lastName: rest.join(' '),
        company: p.company,
        reference: p.employeeCode || p.qrCode,
        email: p.email ?? '',
        qrCode: p.qrCode,
      })
    }
    return [...byEmail.values()]
  },

  /** Como el `UPDATE … WHERE checked_in_at IS NULL` del servicio: el primero gana y se repite. */
  stampCheckIn(this: MockApiClient, row: MockDoorRegistration): CheckInResponse {
    const existing = this.checkIns.get(row.registrationId)
    const stamp = existing ?? { checkedInAt: this.now(), checkedInById: currentMockIdentity().sub }
    if (!existing) {
      this.checkIns.set(row.registrationId, stamp)
      this.persistState()
    }
    return {
      registrationId: row.registrationId,
      firstName: row.firstName,
      lastName: row.lastName,
      company: row.company,
      reference: row.reference,
      ...stamp,
      alreadyCheckedIn: Boolean(existing),
    }
  },

  async checkIn(this: MockApiClient, eventId: string, qrCode: string): Promise<CheckInResponse> {
    await this.delay()
    const raw = qrCode?.trim()
    if (!raw) throw rechazoDeCampo('QrCode', 'El campo [QrCode] es obligatorio.')
    if (raw.length > 256) {
      throw rechazoDeCampo('QrCode', 'El campo [QrCode] no debe superar los 256 caracteres.')
    }
    const norm = raw.toLowerCase()
    const matchIn = (evId: string) =>
      (this.raffleParticipants[this.padronDe(evId)] ?? []).find(
        (p) =>
          p.qrCode.toLowerCase() === norm ||
          p.email?.toLowerCase() === norm ||
          (p.employeeCode && p.employeeCode.toLowerCase() === norm),
      )

    const participant = matchIn(eventId)
    if (participant) {
      const alreadyCheckedIn = participant.checkedIn
      const now = participant.checkedInAt ?? this.now()
      participant.checkedIn = true
      participant.checkedInAt = now
      const regId = `reg-${eventId}-${participant.id}`
      if (!this.checkIns.has(regId)) {
        this.checkIns.set(regId, { checkedInAt: now, checkedInById: currentMockIdentity().sub })
      }
      this.persistState()
      const [firstName, ...rest] = participant.fullName.trim().split(/\s+/)
      return {
        registrationId: regId,
        firstName: firstName || participant.fullName,
        lastName: rest.join(' '),
        company: participant.company,
        reference: participant.employeeCode || participant.qrCode,
        checkedInAt: now,
        checkedInById: this.checkIns.get(regId)?.checkedInById ?? currentMockIdentity().sub,
        alreadyCheckedIn,
      }
    }

    for (const [otherEvId] of Object.entries(this.raffleParticipants)) {
      if (otherEvId !== eventId && matchIn(otherEvId)) {
        throw rechazo('CHECK_IN_WRONG_EVENT')
      }
    }

    const registro = this.portalRegistration(raw)
    if (!registro) throw rechazo('CHECK_IN_CODE_NOT_FOUND', 404)
    if (registro.eventId !== eventId) throw rechazo('CHECK_IN_WRONG_EVENT')
    const row = (await this.doorRegistrations(eventId)).find((r) => r.qrCode === raw)!
    return this.stampCheckIn(row)
  },

  async checkInByRegistration(
    this: MockApiClient,
    eventId: string,
    registrationId: string,
  ): Promise<CheckInResponse> {
    await this.delay()
    const row = (await this.doorRegistrations(eventId)).find(
      (r) => r.registrationId === registrationId,
    )
    if (row) {
      const p = (this.raffleParticipants[this.padronDe(eventId)] ?? []).find(
        (x) => `reg-${eventId}-${x.id}` === registrationId,
      )
      if (p) {
        p.checkedIn = true
        p.checkedInAt = p.checkedInAt ?? this.now()
      }
      return this.stampCheckIn(row)
    }
    const otro = this.eventos.find(
      (e) => e.id !== eventId && registrationId.startsWith(`reg-${e.id}-`),
    )
    const deOtroEvento =
      otro !== undefined &&
      (await this.doorRegistrations(otro.id)).some((r) => r.registrationId === registrationId)
    throw deOtroEvento ? rechazo('CHECK_IN_WRONG_EVENT') : rechazo('REGISTRATION_NOT_FOUND', 404)
  },

  /** 204 haya o no check-in que borrar; 404 si la inscripción no es de este evento. */
  async undoCheckIn(this: MockApiClient, eventId: string, registrationId: string): Promise<void> {
    await this.delay()
    const rows = await this.doorRegistrations(eventId)
    if (!rows.some((r) => r.registrationId === registrationId)) {
      throw rechazo('REGISTRATION_NOT_FOUND', 404)
    }
    this.checkIns.delete(registrationId)
    const p = (this.raffleParticipants[this.padronDe(eventId)] ?? []).find(
      (x) => `reg-${eventId}-${x.id}` === registrationId,
    )
    if (p) {
      p.checkedIn = false
      p.checkedInAt = null
    }
    this.persistState()
  },

  /**
   * Como el servicio: cada palabra en el nombre, el apellido o la Reference, sin tildes ni
   * mayúsculas, o el correo exacto; los totales sin filtros, y nunca un correo en la respuesta.
   */
  async listDoorRegistrations(
    this: MockApiClient,
    eventId: string,
    params: ListDoorRegistrationsParams,
  ): Promise<DoorListResponse> {
    await this.delay()
    const rows = await this.doorRegistrations(eventId)
    const fold = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    const search = params.search?.trim() ?? ''
    const words = fold(search).split(/\s+/).filter(Boolean)
    const checkedIn = (id: string) => this.checkIns.has(id)
    const matching = rows
      .filter(
        (r) =>
          !search ||
          r.email === search.toLowerCase() ||
          words.every((w) =>
            [r.firstName, r.lastName, r.reference].some((field) => fold(field).includes(w)),
          ),
      )
      .filter(
        (r) => params.checkedIn === undefined || checkedIn(r.registrationId) === params.checkedIn,
      )
      .sort(
        (a, b) =>
          a.lastName.localeCompare(b.lastName) ||
          a.firstName.localeCompare(b.firstName) ||
          a.reference.localeCompare(b.reference),
      )
    const page = Math.max(params.page ?? 1, 1)
    const pageSize = Math.min(Math.max(params.pageSize ?? 50, 1), 100)
    return {
      totals: {
        registered: rows.length,
        checkedIn: rows.filter((r) => checkedIn(r.registrationId)).length,
      },
      items: matching.slice((page - 1) * pageSize, page * pageSize).map((r) => ({
        registrationId: r.registrationId,
        firstName: r.firstName,
        lastName: r.lastName,
        company: r.company,
        reference: r.reference,
        checkedInAt: this.checkIns.get(r.registrationId)?.checkedInAt ?? null,
      })),
      total: matching.length,
      page,
      pageSize,
    }
  },

  /** Como el servicio: solo los contactos pedidos, lo más reciente primero. */
  async listContactCheckIns(
    this: MockApiClient,
    contactIds: string[],
  ): Promise<ContactCheckInResponse[]> {
    await this.delay()
    const pedidos = new Set(contactIds)
    return structuredClone(
      seedContactCheckIns
        .filter((c) => pedidos.has(c.contactId))
        .sort((a, b) => b.checkedInAt.localeCompare(a.checkedInAt)),
    )
  },

  /**
   * Como el servicio: solo campañas lanzadas y los contactos pedidos, lo más reciente primero.
   * Inscrito es una inscripción del portal en el evento con la dirección del contacto.
   */
  async listContactCampaigns(
    this: MockApiClient,
    contactIds: string[],
  ): Promise<ContactCampaignResponse[]> {
    await this.delay()
    const { registrosPublicosGuardados } = await import('@/features/convocatorias/store')
    const portal = registrosPublicosGuardados()
    const filas: ContactCampaignResponse[] = []
    for (const campaign of this.campaigns) {
      if (!campaign.launchedAt) continue
      for (const contactId of contactIds) {
        if (!this.campaignRecipients.get(campaign.id)?.has(contactId)) continue
        const email = this.contacts
          .find((c) => c.id === contactId)
          ?.email?.trim()
          .toLowerCase()
        filas.push({
          contactId,
          campaignId: campaign.id,
          eventId: campaign.eventId,
          subject: campaign.subject ?? null,
          launchedAt: campaign.launchedAt,
          sendStatus: campaign.state === 'sending' ? 'pending' : 'handed_off',
          // Como si el proveedor ya hubiera confirmado: en local, sin eventos, sería `sent`.
          deliveryStatus: campaign.state === 'sending' ? null : 'delivered',
          registered: campaign.eventId
            ? portal.some(
                (r) => r.eventoId === campaign.eventId && r.email.trim().toLowerCase() === email,
              )
            : null,
        })
      }
    }
    return filas.sort((a, b) => b.launchedAt.localeCompare(a.launchedAt))
  },

  /** Mismas columnas, BOM, CRLF y comillas que `ParticipantCsv.cs`. */
  async exportEventParticipantsCsv(
    this: MockApiClient,
    eventId: string,
    params: ListParticipantsParams,
  ): Promise<ParticipantsCsvFile> {
    await this.delay()
    const rows = await this.eventParticipants(eventId, params)
    const escape = (value: string | null | undefined): string => {
      if (!value) return ''
      const cell = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
      return /[",\r\n]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell
    }
    const columns: [string, (p: ParticipantResponse) => string | null | undefined][] = [
      ['Correo', (p) => p.email],
      ['Nombre', (p) => p.firstName],
      ['Apellido', (p) => p.lastName],
      ['Empresa', (p) => p.company],
      ['Origen', (p) => p.origin],
      ['Estado de envío', (p) => p.sendStatus],
      ['Inscrito', (p) => String(p.registered)],
      ['Fecha de inscripción', (p) => p.registeredAt?.replace(/\.\d+Z$/, 'Z')],
      ['Referencia', (p) => p.reference],
      ['Referido por', (p) => p.referredBy?.name],
      ['Campañas', (p) => p.campaignIds.join(' ')],
      ['Sincronización CRM pendiente', (p) => String(p.crmSyncPending)],
      ['Datos distintos', (p) => String(p.detailsDiffer)],
    ]
    const lines = [
      columns.map(([header]) => escape(header)),
      ...rows.map((row) => columns.map(([, value]) => escape(value(row)))),
    ].map((cells) => cells.join(',') + '\r\n')
    // República Dominicana es siempre UTC-4.
    const today = new Date(Date.now() - 4 * 3_600_000).toISOString().slice(0, 10)
    return {
      blob: new Blob(['﻿', ...lines], { type: 'text/csv;charset=utf-8' }),
      fileName: `convocatoria-${eventId}-${today}.csv`,
    }
  },

  /**
   * Igual que `ParticipantService`: una fila por correo (recortado y en minúsculas) que une los
   * destinatarios de las campañas del evento con las inscripciones, filtrada y ordenada por
   * apellido, nombre y correo. Un borrador solo entra con su `campaignId`. Además de las
   * campañas del mock, siembra los invitados simulados del evento y los registros del portal
   * público, para que la demo no arranque vacía; algunos inscritos traen `detailsDiffer`.
   */
  async eventParticipants(
    this: MockApiClient,
    eventId: string | null,
    params: ListParticipantsParams,
  ): Promise<ParticipantResponse[]> {
    const byEmail = new Map<string, ParticipantResponse>()
    const upsert = (row: ParticipantResponse) => {
      const key = row.email.trim().toLowerCase()
      const current = byEmail.get(key)
      if (!current) byEmail.set(key, row)
      else current.campaignIds = [...new Set([...current.campaignIds, ...row.campaignIds])]
    }

    for (const campaign of this.campaigns) {
      if (campaign.eventId !== eventId) continue
      if (campaign.state === 'draft' && params.campaignId !== campaign.id) continue
      if (params.campaignId && params.campaignId !== campaign.id) continue
      for (const contactId of this.campaignRecipients.get(campaign.id) ?? []) {
        const contact = this.contacts.find((c) => c.id === contactId)
        if (!contact?.email) continue
        upsert({
          email: contact.email,
          firstName: contact.firstName,
          lastName: contact.lastName,
          company: contact.companies?.[0]?.name ?? null,
          origin: 'invited',
          sendStatus: campaign.state === 'sent' ? 'handed_off' : 'pending',
          registered: false,
          campaignIds: [campaign.id],
          crmSyncPending: false,
          detailsDiffer: false,
        })
      }
    }

    // Un mensaje directo no tiene evento: ni invitados simulados ni inscritos del portal.
    const evento = eventId ? this.eventos.find((e) => e.id === eventId) : undefined
    if (evento) {
      const [{ invitadosFor, ESTADOS_INSCRITOS }, { registrosPublicosGuardados }] =
        await Promise.all([
          import('@/features/convocatorias/mockParticipants'),
          import('@/features/convocatorias/store'),
        ])
      const portal = registrosPublicosGuardados().filter((r) => r.eventoId === eventId)
      invitadosFor(evento).forEach((invitado, index) => {
        const [firstName, ...rest] = invitado.nombre.split(' ')
        const registered = ESTADOS_INSCRITOS.includes(invitado.status)
        upsert({
          email: invitado.email,
          firstName,
          lastName: rest.join(' '),
          company: invitado.empresa,
          origin: 'invited',
          sendStatus: 'handed_off',
          registered,
          registeredAt: registered ? evento.updatedAt : null,
          reference: registered ? `SORTEO360-2026-${String(index + 1).padStart(5, '0')}` : null,
          campaignIds: [],
          crmSyncPending: false,
          detailsDiffer: registered && index % 7 === 3,
        })
      })
      for (const registro of portal) {
        const [firstName, ...rest] = registro.nombre.split(' ')
        const key = registro.email.trim().toLowerCase()
        const invited = byEmail.get(key)
        if (invited) {
          invited.registered = true
          continue
        }
        upsert({
          email: registro.email,
          firstName,
          lastName: rest.join(' '),
          company: registro.empresa,
          origin: 'walk_in',
          sendStatus: 'none',
          registered: true,
          registeredAt: this.now(),
          campaignIds: [],
          crmSyncPending: false,
          detailsDiffer: false,
        })
      }
    }

    const fold = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    const search = params.search?.trim() ? fold(params.search.trim()) : null
    return [...byEmail.values()]
      .filter((p) => !params.origin || p.origin === params.origin)
      .filter((p) => !params.sendStatus || p.sendStatus === params.sendStatus)
      .filter((p) => params.registered === undefined || p.registered === params.registered)
      .filter((p) => !params.campaignId || p.campaignIds.includes(params.campaignId))
      .filter(
        (p) =>
          !search ||
          fold(p.email).includes(search) ||
          fold(`${p.firstName} ${p.lastName}`).includes(search),
      )
      .sort(
        (a, b) =>
          a.lastName.localeCompare(b.lastName) ||
          a.firstName.localeCompare(b.firstName) ||
          a.email.localeCompare(b.email),
      )
  },

  findCampaign(this: MockApiClient, id: string): CampaignResponse {
    const campaign = this.campaigns.find((c) => c.id === id)
    if (!campaign) throw new ApiError('La campaña no fue encontrada.', 404)
    return campaign
  },

  requireDraft(this: MockApiClient, campaign: CampaignResponse): void {
    if (campaign.state !== 'draft') throw rechazo('CAMPAIGN_NOT_DRAFT', 409)
  },

  async getFileContentUrl(this: MockApiClient, storedFileId: string): Promise<string> {
    await this.delay()
    return `https://placehold.co/600x400?text=File+${storedFileId}`
  },

  // ---------- Historial de envíos (notification-service) ----------

  /**
   * Mismas reglas que el validator y el lector del servicio: estados del conjunto cerrado, página
   * de 25 con tope 100 (más es un 400, no un recorte), `entityType` y `entityId` juntos, correo
   * exacto, fechas sobre `queuedAt`, y lo más reciente primero.
   */
  async listNotifications(
    this: MockApiClient,
    params: ListNotificationsParams,
  ): Promise<PagedResponse<NotificationHistoryItem>> {
    await this.delay()
    const page = params.page ?? 1
    const pageSize = params.pageSize ?? 25
    if (page < 1) throw rechazoDeCampo('Page', "'Page' debe ser mayor o igual a 1.")
    if (pageSize < 1 || pageSize > 100)
      throw rechazoDeCampo('PageSize', "'PageSize' debe estar entre 1 y 100.")
    if (
      params.deliveryStatus &&
      !(NOTIFICATION_DELIVERY_STATUSES as readonly string[]).includes(params.deliveryStatus)
    )
      throw rechazoDeCampo(
        'DeliveryStatus',
        `El deliveryStatus debe ser uno de: ${[...NOTIFICATION_DELIVERY_STATUSES].sort().join(', ')}.`,
      )
    if (
      params.recipientAction &&
      !['none', 'unsubscribed', 'complained'].includes(params.recipientAction)
    )
      throw rechazoDeCampo(
        'RecipientAction',
        'El recipientAction debe ser uno de: complained, none, unsubscribed.',
      )
    const email = params.email?.trim()
    if (email && email.length > 320)
      throw rechazoDeCampo('Email', 'El email no puede pasar de 320 caracteres.')
    if (!params.entityType !== !params.entityId)
      throw rechazoDeCampo(
        '',
        "Los parámetros 'entityType' y 'entityId' van juntos: o los dos o ninguno.",
      )
    const desde = params.sentFrom ? Date.parse(params.sentFrom) : undefined
    const hasta = params.sentTo ? Date.parse(params.sentTo) : undefined
    if (desde !== undefined && hasta !== undefined && hasta < desde)
      throw rechazoDeCampo('SentTo', 'sentTo debe ser mayor o igual que sentFrom.')

    const matches = this.notificationBatches
      .flatMap((batch) => batch.recipients)
      .filter((r) => !params.type || r.type === params.type)
      .filter((r) => !params.deliveryStatus || r.deliveryStatus === params.deliveryStatus)
      .filter((r) => !params.recipientAction || r.recipientAction === params.recipientAction)
      .filter((r) => !email || r.email === email)
      .filter(
        (r) =>
          !params.entityType ||
          r.about.some((a) => a.entityType === params.entityType && a.entityId === params.entityId),
      )
      .filter(
        (r) =>
          !params.sourceService || r.about.some((a) => a.sourceService === params.sourceService),
      )
      .filter((r) => desde === undefined || Date.parse(r.queuedAt) >= desde)
      .filter((r) => hasta === undefined || Date.parse(r.queuedAt) <= hasta)
      .sort((a, b) => b.queuedAt.localeCompare(a.queuedAt) || a.id.localeCompare(b.id))

    return {
      items: structuredClone(matches.slice((page - 1) * pageSize, page * pageSize)),
      total: matches.length,
      page,
      pageSize,
    }
  },

  /** El servicio contesta 404 sin cuerpo cuando el envío no existe. */
  async getNotificationBatch(this: MockApiClient, batchId: string): Promise<NotificationBatch> {
    await this.delay()
    const batch = this.notificationBatches.find((b) => b.id === batchId)
    if (!batch) throw new ApiError('Recurso no encontrado.', 404)
    return structuredClone(batch)
  },
}

export type AsistenciaMock = typeof asistenciaMock
