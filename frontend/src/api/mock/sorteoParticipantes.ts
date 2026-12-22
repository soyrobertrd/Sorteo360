// Mock: sorteoParticipantes. Métodos de MockApiClient (se montan en el prototipo desde mockClient.ts).
import {
  type ImportRaffleParticipantsRequest,
  type ImportRaffleParticipantsResponse,
  type ImportYouTubeCommentsRequest,
  type ImportYouTubeCommentsResponse,
  type PagedResponse as RafflePage,
  type PagingParams,
  type RaffleListItem,
  type RaffleParticipantImportRejection,
  type RaffleParticipantItem,
  type RaffleTicketChange,
  type RaffleTotals,
} from '../types'
import { nuevoBoleto } from '@/features/sorteo/boleto'
import { ROLES } from '@/auth/roles'
import { getPlanDefinition, planPorClave } from '@/features/cuenta/planes'
import { ApiError } from '../client'
import { apiErrorCodeLabelFor } from '@/lib/labels'
import { currentMockIdentity } from '@/auth/mockIdentity'
import { claveDePersona } from '@/lib/personIdentity'
import { rechazo } from './mockShared'
import type { MockApiClient } from './mockClient'

export const sorteoParticipantesMock = {
  async listRaffles(
    this: MockApiClient,
    params: PagingParams,
  ): Promise<RafflePage<RaffleListItem>> {
    await this.delay()
    const items = this.raffles
      .map((raffle): RaffleListItem => {
        const evento = this.findEvento(raffle.eventId)
        const states = raffle.rounds.flatMap((r) => r.prizes).map((p) => this.prizeStateOf(p.draws))
        return {
          raffleId: raffle.id,
          eventId: raffle.eventId,
          eventName: evento.name,
          eventStartDate: evento.startDate,
          state: raffle.state,
          prizeCount: states.length,
          drawnCount: states.filter((s) => s !== 'undrawn').length,
          redeemedCount: states.filter((s) => s === 'redeemed').length,
          startedAt: raffle.startedAt,
          completedAt: raffle.completedAt,
          linkedEventId: raffle.linkedEventId ?? null,
          parentEventId: evento.parentEventId ?? null,
        }
      })
      .sort((a, b) => b.eventStartDate.localeCompare(a.eventStartDate))
    return this.page(items, params)
  },

  async getRaffleTotals(this: MockApiClient): Promise<RaffleTotals> {
    await this.delay()
    const states = this.raffles.flatMap((raffle) =>
      raffle.rounds.flatMap((r) => r.prizes).map((p) => this.prizeStateOf(p.draws)),
    )
    return {
      raffles: this.raffles.length,
      active: this.raffles.filter((r) => r.state === 'in_progress').length,
      prizes: states.length,
      winners: states.filter((s) => s !== 'undrawn').length,
      redeemed: states.filter((s) => s === 'redeemed').length,
      qualifiedParticipants: this.raffles.reduce(
        (sum, r) => sum + (this.raffleQualifiedCounts[r.id] ?? 0),
        0,
      ),
    }
  },

  async listRaffleParticipants(
    this: MockApiClient,
    eventId: string,
  ): Promise<RaffleParticipantItem[]> {
    await this.delay()
    this.sorteoSiHay(eventId)
    const overrides = this.raffleOverrides[eventId] ?? []
    // Los participantes de antes del número de boleto reciben uno la primera vez que se listan.
    const padron = this.raffleParticipants[this.padronDe(eventId)] ?? []
    if (padron.some((x) => !x.ticketNumber)) {
      const usados = new Set(padron.map((x) => x.ticketNumber ?? ''))
      for (const x of padron) {
        if (x.ticketNumber) continue
        x.ticketNumber = nuevoBoleto(usados)
        usados.add(x.ticketNumber)
      }
      this.persistState()
    }
    const base = [...padron]
    const seenEmails = new Set(base.map((p) => p.identityKey))

    // Incorpora asistentes con check-in del portal de convocatorias que no estén ya en el padrón.
    for (const r of this.portalRegistrations.values()) {
      if (r.eventId !== eventId) continue
      const email = r.email.trim().toLowerCase()
      if (seenEmails.has(email)) continue
      const regId = `reg-${eventId}-${r.reference}`
      const checkInInfo = this.checkIns.get(regId)
      const override = overrides.find((o) => o.identityKey === email)?.decision ?? null
      const checkedIn = Boolean(checkInInfo)
      seenEmails.add(email)
      base.push({
        id: regId,
        fullName: r.name,
        email,
        identityKey: email,
        company: r.company,
        department: r.company,
        employeeCode: r.reference,
        phone: null,
        qrCode: r.qrCode,
        checkedIn,
        checkedInAt: checkInInfo?.checkedInAt ?? null,
        source: 'convocatoria',
        qualified: override === 'included' ? true : override === 'excluded' ? false : checkedIn,
        override,
      })
    }

    const decisionDe = new Map(overrides.map((o) => [o.identityKey, o.decision]))
    const raffle = this.sorteoSiHay(eventId)
    const exigeLlegada = raffle?.requiresCheckIn !== false
    const ganaronEnVinculados = raffle ? this.linkedWinnerKeys(raffle) : new Set<string>()
    return structuredClone(
      base.map((p) => {
        const override = decisionDe.get(p.identityKey) ?? null
        // Como el servicio: el excluido a mano manda; después, quien ganó en un sorteo vinculado.
        const vinculado = override !== 'excluded' && ganaronEnVinculados.has(p.identityKey)
        return {
          ...p,
          override,
          exclusionReason: vinculado ? 'won_in_linked_raffle' : null,
          qualified: vinculado
            ? false
            : override === 'included'
              ? true
              : override === 'excluded'
                ? false
                : p.checkedIn || !exigeLlegada,
        }
      }),
    )
  },

  async importYouTubeComments(
    this: MockApiClient,
    eventId: string,
    body: ImportYouTubeCommentsRequest,
  ): Promise<ImportYouTubeCommentsResponse> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const videoId = body.videoUrl.trim().slice(-11) || 'demo1234567'
    const sample = [
      { fullName: 'Ana Pérez (@anaperez)', employeeCode: `yt:${videoId}:1`, department: 'YouTube' },
      {
        fullName: 'Luis Gómez (@luisgomez)',
        employeeCode: `yt:${videoId}:2`,
        department: 'YouTube',
      },
      {
        fullName: 'María Cruz (@mariacruz)',
        employeeCode: `yt:${videoId}:3`,
        department: 'YouTube',
      },
    ]
    const imported = await this.importRaffleParticipants(eventId, {
      participants: sample,
      replaceExisting: body.replaceExisting,
      markCheckedIn: true,
      source: 'youtube',
    })
    return {
      videoId,
      totalCommentsRead: sample.length,
      qualifiedParticipants: sample.length,
      importedCount: imported.imported,
      updatedCount: imported.updated,
    }
  },

  async importRaffleParticipants(
    this: MockApiClient,
    eventId: string,
    body: ImportRaffleParticipantsRequest,
  ): Promise<ImportRaffleParticipantsResponse> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const account = this.currentAccountRecord()
    const plan = getPlanDefinition(account.plan)
    if (plan.limits.maxParticipantsPerRaffle !== null) {
      const existingCount = body.replaceExisting
        ? 0
        : (this.raffleParticipants[this.padronDe(eventId)] ?? []).length
      const incoming = body.participants.filter((p) => p.fullName?.trim()).length
      const remaining = Math.max(0, plan.limits.maxParticipantsPerRaffle - existingCount)
      if (existingCount + incoming > plan.limits.maxParticipantsPerRaffle) {
        const extensions = { limit: plan.limits.maxParticipantsPerRaffle, remaining }
        throw new ApiError(
          apiErrorCodeLabelFor('PLAN_PARTICIPANT_LIMIT', extensions) ??
            'El padrón supera el tope de tu plan.',
          409,
          undefined,
          'PLAN_PARTICIPANT_LIMIT',
          extensions,
        )
      }
    }
    if (body.participants.some((x) => (x.tickets ?? 1) > 1)) {
      if (!this.featureSwitches.some((r) => r.key === 'sorteo.weighted-tickets' && r.enabled)) {
        throw new ApiError(
          'El sorteo ponderado por boletos todavía no está activado.',
          403,
          undefined,
          'FEATURE_DISABLED',
        )
      }
      if (!planPorClave(account.plan).sorteoPonderado) {
        throw new ApiError(
          "Tu plan actual no incluye la función 'sorteo ponderado'.",
          403,
          undefined,
          'PLAN_FEATURE_NOT_INCLUDED',
        )
      }
    }
    return this.importarPadron(eventId, body)
  },

  /** La importación sin el control de rol: la usa también el registro en la puerta. */
  async importarPadron(
    this: MockApiClient,
    eventId: string,
    body: ImportRaffleParticipantsRequest,
  ): Promise<ImportRaffleParticipantsResponse> {
    const raffle = this.sorteoSiHay(eventId)
    if (raffle?.state === 'completed') throw rechazo('RAFFLE_COMPLETED')

    const source = body.source ?? 'excel'
    const current = body.replaceExisting
      ? []
      : [...(this.raffleParticipants[this.padronDe(eventId)] ?? [])]
    const overrides = this.raffleOverrides[eventId] ?? []
    let imported = 0
    let updated = 0
    // Índices en vez de buscar en la lista por cada fila: con 25.000 filas eso son 600 millones
    // de comparaciones.
    const porEmail = new Map(current.filter((p) => p.email).map((p) => [p.email!.toLowerCase(), p]))
    const porCodigo = new Map(
      current.filter((p) => p.employeeCode).map((p) => [p.employeeCode!.toLowerCase(), p]),
    )
    const porQr = new Map(current.map((p) => [p.qrCode.toLowerCase(), p]))
    const boletos = new Set(current.map((x) => x.ticketNumber ?? ''))
    const decisionDe = new Map(overrides.map((o) => [o.identityKey, o.decision]))
    const rejected: RaffleParticipantImportRejection[] = []
    let fila = 0
    const boletosAntes = new Map(
      (this.raffleParticipants[this.padronDe(eventId)] ?? []).map((x) => [
        x.identityKey,
        x.tickets ?? 1,
      ]),
    )
    const cambios: RaffleTicketChange[] = []
    const anotar = (x: RaffleParticipantItem, antes: number) => {
      if ((x.tickets ?? 1) === antes) return
      cambios.push({
        fullName: x.fullName,
        previousTickets: antes,
        newTickets: x.tickets ?? 1,
        changedByName: currentMockIdentity().nombre,
        source,
        changedAt: this.now(),
      })
    }

    for (const raw of body.participants) {
      fila++
      const fullName = raw.fullName?.trim()
      if (!fullName) continue
      const cleanCode = raw.employeeCode?.trim() || null
      const correoDado = raw.email?.trim().toLowerCase() || null
      // Como events-service: sin correo ni ID no hay cómo reconocer a la persona.
      if (!correoDado && !cleanCode) {
        rejected.push({ row: fila, reason: 'missing_email_and_id' })
        continue
      }
      const boletosDados = raw.tickets
      if (
        boletosDados != null &&
        !(Number.isInteger(boletosDados) && boletosDados >= 1 && boletosDados <= 10_000)
      ) {
        rejected.push({ row: fila, reason: 'invalid_tickets' })
        continue
      }
      // Manda el código; el correo solo une si no contradice el código.
      const duenoCorreo = correoDado ? porEmail.get(correoDado) : undefined
      const correoDeOtro =
        !!duenoCorreo &&
        !!cleanCode &&
        !!duenoCorreo.employeeCode &&
        duenoCorreo.employeeCode.toLowerCase() !== cleanCode.toLowerCase()
      const existing =
        (cleanCode ? porCodigo.get(cleanCode.toLowerCase()) : undefined) ??
        (correoDeOtro ? undefined : duenoCorreo) ??
        (raw.qrCode ? porQr.get(raw.qrCode.trim().toLowerCase()) : undefined)
      const libre = (c: string) => !porEmail.has(c) || porEmail.get(c) === existing
      // Un correo compartido no tumba la carga: el ID manda y el segundo entra sin ese correo.
      const email = correoDado && libre(correoDado) ? correoDado : (existing?.email ?? null)
      const identityKey =
        claveDePersona(email, cleanCode ?? existing?.employeeCode) ?? existing?.identityKey ?? ''
      const checkedIn = body.markCheckedIn ?? raw.checkedIn ?? true
      const now = checkedIn ? this.now() : null
      if (existing) {
        existing.fullName = fullName
        existing.email = email
        existing.identityKey = identityKey
        if (raw.company !== undefined) existing.company = raw.company?.trim() || null
        if (raw.department !== undefined) existing.department = raw.department?.trim() || null
        if (raw.location !== undefined) existing.location = raw.location?.trim() || null
        if (raw.firstName !== undefined) existing.firstName = raw.firstName?.trim() || null
        if (raw.lastName !== undefined) existing.lastName = raw.lastName?.trim() || null
        if (cleanCode) existing.employeeCode = cleanCode
        if (raw.phone !== undefined) existing.phone = raw.phone?.trim() || null
        const antes = existing.tickets ?? 1
        if (raw.tickets != null) existing.tickets = raw.tickets
        anotar(existing, antes)
        if (raw.qrCode?.trim()) existing.qrCode = raw.qrCode.trim()
        if (body.markCheckedIn !== undefined || raw.checkedIn !== undefined) {
          existing.checkedIn = checkedIn
          existing.checkedInAt = checkedIn ? (existing.checkedInAt ?? now) : null
        }
        existing.source = source
        if (email) porEmail.set(email, existing)
        if (cleanCode) porCodigo.set(cleanCode.toLowerCase(), existing)
        porQr.set(existing.qrCode.toLowerCase(), existing)
        const ov = decisionDe.get(identityKey) ?? null
        existing.override = ov
        existing.qualified =
          ov === 'included' ? true : ov === 'excluded' ? false : existing.checkedIn
        const regId = `reg-${eventId}-${existing.id}`
        if (existing.checkedIn) {
          if (!this.checkIns.has(regId)) {
            this.checkIns.set(regId, {
              checkedInAt: existing.checkedInAt ?? this.now(),
              checkedInById: currentMockIdentity().sub,
            })
          }
        } else {
          this.checkIns.delete(regId)
        }
        updated++
      } else {
        const id = this.newId('part')
        const qrCode =
          raw.qrCode?.trim() ||
          `QR-${eventId
            .replace(/[^a-zA-Z0-9]/g, '')
            .slice(-4)
            .toUpperCase()}-${this.sequence}`
        const ov = decisionDe.get(identityKey) ?? null
        const ticketNumber = nuevoBoleto(boletos)
        boletos.add(ticketNumber)
        const item: RaffleParticipantItem = {
          id,
          ticketNumber,
          tickets: raw.tickets ?? 1,
          fullName,
          email,
          identityKey,
          company: raw.company?.trim() || raw.department?.trim() || null,
          department: raw.department?.trim() || raw.company?.trim() || null,
          location: raw.location?.trim() || null,
          firstName: raw.firstName?.trim() || null,
          lastName: raw.lastName?.trim() || null,
          employeeCode: cleanCode,
          phone: raw.phone?.trim() || null,
          qrCode,
          checkedIn,
          checkedInAt: now,
          source,
          qualified: ov === 'included' ? true : ov === 'excluded' ? false : checkedIn,
          override: ov,
        }
        current.push(item)
        anotar(item, body.replaceExisting ? (boletosAntes.get(identityKey) ?? 1) : 1)
        if (email) porEmail.set(email, item)
        if (cleanCode) porCodigo.set(cleanCode.toLowerCase(), item)
        porQr.set(qrCode.toLowerCase(), item)
        if (checkedIn) {
          this.checkIns.set(`reg-${eventId}-${id}`, {
            checkedInAt: now ?? this.now(),
            checkedInById: currentMockIdentity().sub,
          })
        }
        imported++
      }
    }

    this.raffleParticipants[this.padronDe(eventId)] = current
    if (cambios.length > 0) {
      const padron = this.padronDe(eventId)
      this.ticketChanges[padron] = [...cambios, ...(this.ticketChanges[padron] ?? [])].slice(0, 200)
    }
    this.persistState()
    const list = await this.listRaffleParticipants(eventId)
    return { imported, updated, total: list.length, participants: list, rejected }
  },

  async setRaffleParticipantCheckIn(
    this: MockApiClient,
    eventId: string,
    registrationIdOrCode: string,
    checkedIn: boolean,
  ): Promise<RaffleParticipantItem> {
    await this.delay()
    this.sorteoSiHay(eventId)
    const norm = registrationIdOrCode.trim().toLowerCase()
    const list = this.raffleParticipants[this.padronDe(eventId)] ?? []
    const item = list.find(
      (p) =>
        p.id.toLowerCase() === norm ||
        p.qrCode.toLowerCase() === norm ||
        p.email?.toLowerCase() === norm ||
        (p.employeeCode && p.employeeCode.toLowerCase() === norm),
    )
    if (!item) throw rechazo('REGISTRATION_NOT_FOUND', 404)
    item.checkedIn = checkedIn
    item.checkedInAt = checkedIn ? (item.checkedInAt ?? this.now()) : null
    const regId = `reg-${eventId}-${item.id}`
    if (checkedIn) {
      this.checkIns.set(regId, {
        checkedInAt: item.checkedInAt ?? this.now(),
        checkedInById: currentMockIdentity().sub,
      })
    } else {
      this.checkIns.delete(regId)
    }
    const ov =
      (this.raffleOverrides[eventId] ?? []).find((o) => o.identityKey === item.identityKey)
        ?.decision ?? null
    item.override = ov
    item.qualified = ov === 'included' ? true : ov === 'excluded' ? false : checkedIn
    this.persistState()
    return structuredClone(item)
  },

  async bulkRaffleCheckIn(this: MockApiClient, eventId: string, checkedIn: boolean): Promise<void> {
    await this.delay()
    this.sorteoSiHay(eventId)
    const list = this.raffleParticipants[this.padronDe(eventId)] ?? []
    const now = this.now()
    const sub = currentMockIdentity().sub
    const overrides = this.raffleOverrides[eventId] ?? []
    for (const p of list) {
      p.checkedIn = checkedIn
      p.checkedInAt = checkedIn ? (p.checkedInAt ?? now) : null
      const regId = `reg-${eventId}-${p.id}`
      if (checkedIn) {
        this.checkIns.set(regId, { checkedInAt: p.checkedInAt ?? now, checkedInById: sub })
      } else {
        this.checkIns.delete(regId)
      }
      const ov = overrides.find((o) => o.identityKey === p.identityKey)?.decision ?? null
      p.qualified = ov === 'included' ? true : ov === 'excluded' ? false : checkedIn
    }
    this.persistState()
  },

  async getRaffleBadgesPdf(this: MockApiClient, eventId: string): Promise<Blob> {
    await this.delay()
    void eventId
    throw new ApiError(
      'La descarga del PDF oficial de gafetes (badges.pdf) requiere conexión al backend.',
      501,
      undefined,
      'MOCK_UNSUPPORTED',
    )
  },

  async removeRaffleParticipant(
    this: MockApiClient,
    eventId: string,
    emailOrCode: string,
  ): Promise<void> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const raffle = this.sorteoSiHay(eventId)
    if (raffle && raffle.state !== 'draft') throw rechazo('RAFFLE_NOT_DRAFT')
    // Como el servicio: por id, correo o ID de empleado.
    const norm = emailOrCode.trim().toLowerCase()
    const existing = this.raffleParticipants[this.padronDe(eventId)] ?? []
    const target = existing.find(
      (p) =>
        p.id.toLowerCase() === norm ||
        p.email === norm ||
        p.employeeCode?.trim().toLowerCase() === norm,
    )
    if (target) {
      this.checkIns.delete(`reg-${eventId}-${target.id}`)
    }
    this.raffleParticipants[this.padronDe(eventId)] = existing.filter((p) => p !== target)
    this.persistState()
  },
}

export type SorteoParticipantesMock = typeof sorteoParticipantesMock
