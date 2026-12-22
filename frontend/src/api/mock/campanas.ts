// Mock: campanas. Métodos de MockApiClient (se montan en el prototipo desde mockClient.ts).
import {
  CampaignExclusionRow,
  ContactResponse,
  EventTrackingResponse,
  PagedResponse,
  RegistrationWindowResponse,
  type CampaignResponse,
  type CancellationNoticeResponse,
  type CreateCampaignRequest,
  type LaunchCampaignRequest,
  type ListCampaignsParams,
  type ListParticipantsParams,
  type ParticipantResponse,
  type RecipientSelectionResponse,
  type RecipientUploadResponse,
  type RecipientUploadRow,
  type SelectRecipientsRequest,
  type TemplateListItem,
  type UpdateCampaignRequest,
  type UploadRowBucket,
} from '../types'
import { currentMockIdentity } from '@/auth/mockIdentity'
import {
  MOCK_TEMPLATES,
  assertCampaignTemplate,
  assertDirectMessageRule,
  mockHashString,
  mockMulberry32,
  participantsPage,
  rechazo,
  rechazoDeCampo,
} from './mockShared'
import type { MockApiClient } from './mockClient'

export const campanasMock = {
  // ---------- Convocatorias (convocatorias-service) ----------

  async listTemplates(this: MockApiClient, selectable?: boolean): Promise<TemplateListItem[]> {
    await this.delay()
    return structuredClone(
      selectable ? MOCK_TEMPLATES.filter((t) => t.isCampaignSelectable) : MOCK_TEMPLATES,
    )
  },

  async listCampaigns(
    this: MockApiClient,
    params: ListCampaignsParams,
  ): Promise<PagedResponse<CampaignResponse>> {
    await this.delay()
    const page = Math.max(params.page ?? 1, 1)
    const pageSize = Math.min(Math.max(params.pageSize ?? 20, 1), 100)

    const matches = this.campaigns
      .filter((c) => !params.eventId || c.eventId === params.eventId)
      .filter((c) => !params.state || c.state === params.state)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))

    return {
      items: structuredClone(matches.slice((page - 1) * pageSize, page * pageSize)),
      total: matches.length,
      page,
      pageSize,
    }
  },

  async getCampaign(this: MockApiClient, id: string): Promise<CampaignResponse> {
    await this.delay()
    return structuredClone(this.findCampaign(id))
  },

  async createCampaign(
    this: MockApiClient,
    body: CreateCampaignRequest,
  ): Promise<CampaignResponse> {
    await this.delay()
    assertCampaignTemplate(body.templateKey, body.language)
    assertDirectMessageRule(body)
    const now = this.now()
    const campaign: CampaignResponse = {
      id: this.newId('camp'),
      eventId: body.eventId,
      subject: body.subject ?? null,
      message: body.message ?? null,
      templateKey: body.templateKey,
      language: body.language,
      state: 'draft',
      recipientCount: 0,
      exclusionCount: 0,
      launchedById: null,
      launchedAt: null,
      sentAt: null,
      createdAt: now,
      updatedAt: now,
    }
    this.campaigns.push(campaign)
    this.campaignRecipients.set(campaign.id, new Set())
    this.campaignExclusions.set(campaign.id, new Map())
    return structuredClone(campaign)
  },

  async updateCampaign(
    this: MockApiClient,
    id: string,
    body: UpdateCampaignRequest,
  ): Promise<CampaignResponse> {
    await this.delay()
    const campaign = this.findCampaign(id)
    this.requireDraft(campaign)
    assertCampaignTemplate(
      body.templateKey ?? campaign.templateKey,
      body.language ?? campaign.language,
    )
    assertDirectMessageRule({
      eventId: campaign.eventId,
      templateKey: body.templateKey ?? campaign.templateKey,
      subject: body.subject ?? campaign.subject,
      message: body.message ?? campaign.message,
    })
    if (body.templateKey !== undefined) campaign.templateKey = body.templateKey
    if (body.language !== undefined) campaign.language = body.language
    if (body.subject !== undefined) campaign.subject = body.subject
    if (body.message !== undefined) campaign.message = body.message
    campaign.updatedAt = this.now()
    return structuredClone(campaign)
  },

  /**
   * Igual que `CampaignRepository.SelectRecipientsAsync`: lee el "CRM" (los contactos del
   * propio mock), aditivo e idempotente — un contacto ya destinatario cuenta como
   * `skipped` — y una exclusión se borra sola si el contacto ya es mailable ahora.
   * Las clasificaciones/categorías del filtro no se aplican: el mock de contactos todavía
   * no las modela, así que el filtro siempre trae el directorio entero (comportamiento por
   * omisión válido según la spec 03 §6). `contactIds` sí se aplica: trae solo esos, y un id
   * que no existe no cuenta en `matched`. `contactListId` trae los miembros vivos de una lista
   * de la OPT de quien llama, con el mismo 403 y 404 que las rutas de listas.
   */
  async selectCampaignRecipients(
    this: MockApiClient,
    id: string,
    body: SelectRecipientsRequest,
  ): Promise<RecipientSelectionResponse> {
    await this.delay()
    const campaign = this.findCampaign(id)
    this.requireDraft(campaign)

    const recipients = this.campaignRecipients.get(id)!
    const exclusions = this.campaignExclusions.get(id)!

    let added = 0
    let excluded = 0
    let skipped = 0
    const excludedByReason: Record<string, number> = {}

    // Las mismas reglas que el validador del servicio: una lista vacía no es "sin filtro".
    if (body.contactIds) {
      if (body.contactIds.length === 0 || body.contactIds.length > 1000) {
        throw rechazoDeCampo('contactIds', 'Elige entre 1 y 1.000 contactos.')
      }
      if (body.classifications?.length || body.companyCategories?.length) {
        throw rechazoDeCampo('contactIds', 'Los contactos elegidos no van junto con un filtro.')
      }
    }
    if (
      body.contactListId &&
      (body.contactIds || body.classifications?.length || body.companyCategories?.length)
    ) {
      throw rechazoDeCampo('contactListId', 'La lista no va junto con contactos ni con un filtro.')
    }
    const deLaLista = body.contactListId
      ? this.liveMembers(await this.findContactList(body.contactListId))
      : null
    const elegidos = body.contactIds ?? deLaLista
    const chosen = elegidos ? new Set(elegidos) : null
    const pool = chosen ? this.contacts.filter((c) => chosen.has(c.id)) : this.contacts

    for (const contact of pool) {
      if (recipients.has(contact.id)) {
        skipped += 1
        continue
      }
      if (contact.canBeEmailed) {
        if (exclusions.delete(contact.id)) {
          // Ya no está excluido: pasa a materializarse como destinatario.
        }
        recipients.add(contact.id)
        added += 1
      } else {
        const reason = contact.suppressionReason ?? 'contact_unavailable'
        if (!exclusions.has(contact.id)) {
          exclusions.set(contact.id, { reason, excludedAt: this.now() })
          excluded += 1
          excludedByReason[reason] = (excludedByReason[reason] ?? 0) + 1
        } else {
          skipped += 1
        }
      }
    }

    campaign.recipientCount = recipients.size
    campaign.exclusionCount = exclusions.size
    campaign.updatedAt = this.now()

    return {
      matched: pool.length,
      added,
      excluded,
      skipped,
      excludedByReason,
      campaign: structuredClone(campaign),
    }
  },

  async launchCampaign(
    this: MockApiClient,
    id: string,
    body: LaunchCampaignRequest,
  ): Promise<CampaignResponse> {
    await this.delay()
    const campaign = this.findCampaign(id)
    this.requireDraft(campaign)
    assertCampaignTemplate(campaign.templateKey, campaign.language)

    const recipients = this.campaignRecipients.get(id)!
    if (recipients.size === 0) throw rechazo('CAMPAIGN_HAS_NO_RECIPIENTS', 400)

    const mailable = [...recipients].filter(
      (contactId) => this.contacts.find((c) => c.id === contactId)?.canBeEmailed,
    )
    if (mailable.length === 0) throw rechazo('CAMPAIGN_HAS_NO_MAILABLE_RECIPIENTS', 400)

    if (body.expectedRecipientCount !== recipients.size) {
      throw rechazo('CAMPAIGN_RECIPIENTS_CHANGED', 409)
    }

    campaign.state = 'sending'
    campaign.launchedById = currentMockIdentity().sub
    campaign.launchedAt = this.now()
    campaign.updatedAt = campaign.launchedAt
    // El 202 del servicio: la entrega la termina un worker después, y recién ahí la campaña
    // pasa a `sent` con su `sentAt`. Unos segundos bastan para que la pantalla lo vea cambiar.
    setTimeout(() => {
      if (campaign.state !== 'sending') return
      campaign.state = 'sent'
      campaign.sentAt = this.now()
      campaign.updatedAt = campaign.sentAt
    }, 4000)
    return structuredClone(campaign)
  },

  async cancelCampaign(this: MockApiClient, id: string): Promise<CampaignResponse> {
    await this.delay()
    const campaign = this.findCampaign(id)
    if (campaign.state !== 'draft' && campaign.state !== 'sending') {
      throw rechazo('CAMPAIGN_TRANSITION_NOT_ALLOWED', 409)
    }
    campaign.state = 'cancelled'
    campaign.updatedAt = this.now()
    return structuredClone(campaign)
  },

  /**
   * Como el servicio: solo sobre `sending` o `sent`. El mock no guarda destinatarios
   * rechazados, así que es el caso "sin ninguna fila rechazada": no hace nada y contesta igual.
   */
  async retryCampaignFailed(this: MockApiClient, id: string): Promise<CampaignResponse> {
    await this.delay()
    const campaign = this.findCampaign(id)
    if (campaign.state !== 'sending' && campaign.state !== 'sent') {
      throw rechazo('CAMPAIGN_NOT_SENDING', 409)
    }
    return structuredClone(campaign)
  },

  /**
   * No lee el archivo de verdad — sería reimplementar un parser de xlsx/csv en el
   * navegador para una demostración. Genera filas deterministas por nombre de archivo,
   * en las mismas seis categorías que describe la spec 05 §4, para que la pantalla de
   * revisión tenga algo real que mostrar antes de confirmar.
   */
  async stageCampaignRecipientUpload(
    this: MockApiClient,
    id: string,
    file: File,
  ): Promise<RecipientUploadResponse> {
    await this.delay()
    const campaign = this.findCampaign(id)
    this.requireDraft(campaign)

    const rng = mockMulberry32(mockHashString(`${id}:${file.name}:${file.size}`))
    const rowCount = 6 + Math.floor(rng() * 10)
    const rows: RecipientUploadRow[] = []
    const buckets: UploadRowBucket[] = [
      'matched',
      'matched',
      'matched',
      'unmatched',
      'unmatched',
      'suppressed',
      'already_a_recipient',
      'malformed',
    ]

    for (let i = 0; i < rowCount; i++) {
      const bucket = buckets[Math.floor(rng() * buckets.length)]
      const firstName = bucket === 'malformed' ? null : `Invitado${i + 1}`
      const lastName = bucket === 'malformed' ? null : 'Demo'
      rows.push({
        sourceRowNumber: i + 2,
        firstName,
        lastName,
        email:
          bucket === 'malformed' ? null : `invitado${i + 1}.${file.name.length}@demo.example.com`,
        phone: null,
        company: 'Empresa Demo',
        bucket,
        reasonCode:
          bucket === 'suppressed' ? 'opted_out' : bucket === 'malformed' ? 'missing_name' : null,
        contactId:
          bucket === 'matched' || bucket === 'already_a_recipient' ? this.newId('cnt') : null,
        duplicateRowNumbers: null,
        collapsedDuplicates: null,
      })
    }

    const counts = {
      matched: rows.filter((r) => r.bucket === 'matched').length,
      unmatched: rows.filter((r) => r.bucket === 'unmatched').length,
      suppressed: rows.filter((r) => r.bucket === 'suppressed').length,
      alreadyARecipient: rows.filter((r) => r.bucket === 'already_a_recipient').length,
      duplicateInFile: rows.filter((r) => r.bucket === 'duplicate_in_file').length,
      malformed: rows.filter((r) => r.bucket === 'malformed').length,
      collapsedExactDuplicates: 0,
    }

    const pending: RecipientUploadResponse & { rows: RecipientUploadRow[] } = {
      id: this.newId('upl'),
      campaignId: id,
      originalFileName: file.name,
      detectedEncoding: 'utf-8',
      rowCount: rows.length,
      counts,
      confirmableCount: counts.matched + counts.unmatched,
      uploadedAt: this.now(),
      uploadedById: currentMockIdentity().sub,
      confirmedAt: null,
      confirmedById: null,
      rows,
    }
    this.pendingUploads.set(id, pending)
    return structuredClone(pending)
  },

  async confirmCampaignRecipientUpload(
    this: MockApiClient,
    id: string,
  ): Promise<RecipientUploadResponse> {
    await this.delay()
    this.findCampaign(id)
    const pending = this.pendingUploads.get(id)
    if (!pending) throw rechazo('UPLOAD_NOT_FOUND', 404)

    const recipients = this.campaignRecipients.get(id)!
    for (const row of pending.rows) {
      if (row.bucket === 'unmatched' && row.email) {
        const now = this.now()
        const contact: ContactResponse = {
          id: row.contactId ?? this.newId('cnt'),
          name: `${row.firstName ?? ''} ${row.lastName ?? ''}`.trim(),
          firstName: row.firstName ?? '',
          lastName: row.lastName ?? '',
          email: row.email,
          phone: row.phone,
          createdAt: now,
          updatedAt: now,
          canBeEmailed: true,
          suppressionReason: null,
          classifications: [],
        }
        this.contacts.push(contact)
        recipients.add(contact.id)
      } else if (row.bucket === 'matched' && row.contactId) {
        recipients.add(row.contactId)
      }
    }

    const campaign = this.findCampaign(id)
    campaign.recipientCount = recipients.size
    campaign.updatedAt = this.now()

    // Igual que el `Confirm` real: la respuesta es el lote sin las filas, que solo
    // viajan en la de `stage`.
    const response: RecipientUploadResponse = {
      id: pending.id,
      campaignId: pending.campaignId,
      originalFileName: pending.originalFileName,
      detectedEncoding: pending.detectedEncoding,
      rowCount: pending.rowCount,
      counts: pending.counts,
      confirmableCount: pending.confirmableCount,
      uploadedAt: pending.uploadedAt,
      uploadedById: pending.uploadedById,
      confirmedAt: this.now(),
      confirmedById: currentMockIdentity().sub,
    }
    this.pendingUploads.delete(id)
    return structuredClone(response)
  },

  /**
   * El mock no guarda inscripciones: cuenta como inscritos a los destinatarios de las campañas
   * lanzadas del evento. Como el servicio, exige el evento cancelado y avisa una sola vez.
   */
  async sendCancellationNotice(
    this: MockApiClient,
    eventId: string,
  ): Promise<CancellationNoticeResponse> {
    await this.delay()
    if (this.findEvento(eventId).status !== 'cancelled') throw rechazo('EVENT_NOT_CANCELLED', 409)
    const notified = this.cancellationNoticeSent.has(eventId)
      ? 0
      : this.campaigns
          .filter((c) => c.eventId === eventId && (c.state === 'sending' || c.state === 'sent'))
          .reduce((total, c) => total + c.recipientCount, 0)
    this.cancellationNoticeSent.add(eventId)
    return { eventId, notified, failed: 0 }
  },

  /**
   * Como `TrackingService`: solo cuentan las campañas lanzadas, y cada persona una vez. Un
   * destinatario que se puede escribir cuenta como entregado; el resto, como suprimido. El
   * mock no guarda inscripciones, así que las de invitación salen de una proporción fija por
   * evento; referidos y entradas libres quedan en cero. La ventana siempre está abierta.
   */
  async getEventTracking(this: MockApiClient, eventId: string): Promise<EventTrackingResponse> {
    await this.delay()
    const launched = this.campaigns.filter((c) => c.eventId === eventId && c.launchedAt)
    const people = new Set(launched.flatMap((c) => [...(this.campaignRecipients.get(c.id) ?? [])]))
    const reachable = [...people].filter(
      (id) => this.contacts.find((c) => c.id === id)?.canBeEmailed,
    ).length
    // Los registrados salen de la misma lista de participantes que muestran las pantallas.
    const participantes = await this.eventParticipants(eventId, {})
    const fromInvitation = participantes.filter(
      (p) => p.registered && p.origin === 'invited',
    ).length
    const referred = participantes.filter((p) => p.registered && p.origin === 'referred').length
    const walkIn = participantes.filter((p) => p.registered && p.origin === 'walk_in').length
    const invited = participantes.filter((p) => p.origin === 'invited').length
    const window = this.registrationWindows.get(eventId)

    return {
      campaigns: launched.map((c) => ({
        id: c.id,
        templateKey: c.templateKey,
        state: c.state,
        sentAt: c.sentAt ?? null,
        recipientCount: c.recipientCount,
        exclusionCount: c.exclusionCount,
      })),
      people: { invited, pendingSend: 0, failed: 0, suppressed: people.size - reachable },
      registrations: {
        total: fromInvitation + referred + walkIn,
        fromInvitation,
        referred,
        walkIn,
      },
      notRegistered: Math.max(0, invited - fromInvitation),
      needsAttention: 0,
      registrationWindow: {
        open: window?.open ?? true,
        closedAt: window?.closedAt ?? null,
        closedById: window?.closedById ?? null,
      },
    }
  },

  /** Como el servicio: cerrar lo ya cerrado conserva la hora y la persona del primer cierre. */
  async closeEventRegistrations(
    this: MockApiClient,
    eventId: string,
  ): Promise<RegistrationWindowResponse> {
    await this.delay()
    const current = this.registrationWindows.get(eventId)
    if (current && !current.open) return current
    const closed: RegistrationWindowResponse = {
      eventId,
      open: false,
      closedAt: new Date().toISOString(),
      closedById: currentMockIdentity().sub,
      reopenedAt: current?.reopenedAt ?? null,
      reopenedById: current?.reopenedById ?? null,
    }
    this.registrationWindows.set(eventId, closed)
    return closed
  },

  async reopenEventRegistrations(
    this: MockApiClient,
    eventId: string,
  ): Promise<RegistrationWindowResponse> {
    await this.delay()
    const current = this.registrationWindows.get(eventId)
    if (!current) return { eventId, open: true }
    if (current.open) return current
    const reopened: RegistrationWindowResponse = {
      ...current,
      open: true,
      reopenedAt: new Date().toISOString(),
      reopenedById: currentMockIdentity().sub,
    }
    this.registrationWindows.set(eventId, reopened)
    return reopened
  },

  async listEventParticipants(
    this: MockApiClient,
    eventId: string,
    params: ListParticipantsParams,
  ): Promise<PagedResponse<ParticipantResponse>> {
    await this.delay()
    return participantsPage(await this.eventParticipants(eventId, params), params)
  },

  /** Por campaña, tenga evento o no: la misma unión que `listEventParticipants` con su id. */
  async listCampaignRecipients(
    this: MockApiClient,
    id: string,
    params: { page?: number; pageSize?: number },
  ): Promise<PagedResponse<ParticipantResponse>> {
    await this.delay()
    const campaign = this.findCampaign(id)
    return participantsPage(
      await this.eventParticipants(campaign.eventId, { campaignId: id }),
      params,
    )
  },

  async listCampaignExclusions(
    this: MockApiClient,
    id: string,
    params: { page?: number; pageSize?: number },
  ): Promise<PagedResponse<CampaignExclusionRow>> {
    await this.delay()
    this.findCampaign(id)
    const page = Math.max(params.page ?? 1, 1)
    const pageSize = Math.min(Math.max(params.pageSize ?? 20, 1), 100)
    const rows: CampaignExclusionRow[] = [...(this.campaignExclusions.get(id) ?? [])].map(
      ([contactId, { reason, excludedAt }]) => {
        const contact = this.contacts.find((c) => c.id === contactId)
        return {
          id: `exc-${id}-${contactId}`,
          contactId,
          firstName: contact?.firstName ?? '',
          lastName: contact?.lastName ?? '',
          email: contact?.email ?? null,
          reason,
          excludedAt,
        }
      },
    )
    return {
      items: structuredClone(rows.slice((page - 1) * pageSize, page * pageSize)),
      total: rows.length,
      page,
      pageSize,
    }
  },
}

export type CampanasMock = typeof campanasMock
