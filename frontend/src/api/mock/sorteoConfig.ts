// Mock: sorteoConfig. Métodos de MockApiClient (se montan en el prototipo desde mockClient.ts).
import { ROLES, type FunctionRole } from '@/auth/roles'
import { currentMockIdentity } from '@/auth/mockIdentity'
import { ApiError } from '../client'
import { FORBIDDEN_MESSAGE } from '@/lib/labels'
import { type MockDoorEntry, type MockRaffle } from './seed'
import {
  RaffleDisplayFields,
  type BulkExcludeAttendeesRequest,
  type BulkExcludeAttendeesResponse,
  type PagedResponse as RafflePage,
  type PagingParams,
  type PrizeDrawSummary,
  type PrizeResponse,
  type PrizeState,
  type RaffleAttendeeResponse,
  type RaffleAttendeesResponse,
  type RaffleParticipantItem,
  type RaffleResponse,
  type RaffleRoundRequest,
  type ReissueRaffleRequest,
  type SetAttendeeOverrideRequest,
  type SetCertificateSignersRequest,
  type UpdateRaffleRequest,
} from '../types'
import { correoDeClave } from '@/lib/personIdentity'
import {
  CERTIFICATE_SIGNER_MAX_LENGTH,
  REISSUE_FIELDS,
  classifyDoorEntry,
  mockAttendeeId,
  rechazo,
  rechazoDeCampo,
} from './mockShared'
import type { MockApiClient } from './mockClient'

export const sorteoConfigMock = {
  // ---------- Sorteos ----------
  // De forma, a propósito (Decisión 3): semillas, las transiciones del camino feliz y los
  // códigos sobre los que la pantalla ramifica. No hay calificación de asistentes: un borrador
  // siempre está listo para arrancar, porque una segunda copia de esa tubería divergiría de la del
  // servicio.

  assertRaffleRole(this: MockApiClient, role: FunctionRole): void {
    if (!currentMockIdentity().roles.includes(role)) throw new ApiError(FORBIDDEN_MESSAGE, 403)
  },

  /**
   * El sorteo del evento si lo tiene. La lista de participantes es del evento: uno sin sorteo propio
   * (un seminario) también la carga, como en el servicio.
   */
  sorteoSiHay(this: MockApiClient, eventId: string): MockRaffle | undefined {
    this.findEvento(eventId)
    return this.raffles.find((r) => r.eventId === eventId)
  },

  findRaffle(this: MockApiClient, eventId: string): MockRaffle {
    const raffle = this.raffles.find((r) => r.eventId === eventId)
    if (!raffle) throw rechazo('RAFFLE_NOT_FOUND', 404)
    return raffle
  },

  /** Armar un sorteo: no uno completado, ni el de un evento cerrado o cancelado. */
  findRaffleForSetup(this: MockApiClient, eventId: string): MockRaffle {
    this.assertRaffleRole(ROLES.rafflesWrite)
    const raffle = this.findRaffle(eventId)
    if (raffle.state === 'completed') throw rechazo('RAFFLE_COMPLETED')
    this.assertRaffleEventEditable(eventId)
    return raffle
  },

  assertRaffleEventEditable(this: MockApiClient, eventId: string): void {
    const evento = this.findEvento(eventId)
    if (evento.status === 'closed' || evento.status === 'cancelled') {
      throw rechazo('EVENT_NOT_EDITABLE')
    }
  },

  findPrize(this: MockApiClient, raffle: MockRaffle, prizeId: string): PrizeResponse {
    const prize = raffle.rounds.flatMap((r) => r.prizes).find((p) => p.id === prizeId)
    if (!prize) throw rechazo('PRIZE_NOT_FOUND', 404)
    return prize
  },

  findRound(this: MockApiClient, raffle: MockRaffle, roundId: string) {
    const round = raffle.rounds.find((r) => r.id === roundId)
    if (!round) throw rechazo('ROUND_NOT_FOUND', 404)
    return round
  },

  prizeStateOf(this: MockApiClient, draws: PrizeDrawSummary[]): PrizeState {
    const live = draws.find((d) => d.void === null)
    if (!live) return 'undrawn'
    return live.handovers.some((h) => h.reversedAt === null) ? 'redeemed' : 'drawn'
  },

  page<T>(this: MockApiClient, items: T[], params: PagingParams): RafflePage<T> {
    const page = params.page ?? 1
    const pageSize = params.pageSize ?? 20
    return {
      items: structuredClone(items.slice((page - 1) * pageSize, page * pageSize)),
      total: items.length,
      page,
      pageSize,
    }
  },

  async getRaffle(this: MockApiClient, eventId: string): Promise<RaffleResponse> {
    await this.delay()
    const raffle = structuredClone(this.findRaffle(eventId))
    for (const prize of raffle.rounds.flatMap((r) => r.prizes)) {
      prize.state = this.prizeStateOf(prize.draws)
    }
    const hasPrizes = raffle.rounds.some((r) => r.prizes.length > 0)
    const draft = raffle.state === 'draft'
    const blockingReasons = this.doorListOf(eventId).some((a) => a.qualified)
      ? []
      : ['no_qualified_attendees' as const]
    return {
      ...raffle,
      isReadyToStart: draft ? blockingReasons.length === 0 : null,
      blockingReasons: draft ? blockingReasons : null,
      warnings: hasPrizes ? [] : ['no_prizes' as const],
    }
  },

  async createRaffle(this: MockApiClient, eventId: string): Promise<string> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const evento = this.findEvento(eventId)
    if (this.raffles.some((r) => r.eventId === eventId)) throw rechazo('RAFFLE_ALREADY_EXISTS')
    // Un evento que agrupa sorteos no tiene sorteo propio.
    if (this.eventos.some((e) => e.parentEventId === eventId)) throw rechazo('EVENT_HAS_RAFFLES')
    if (evento.status === 'closed' || evento.status === 'cancelled') {
      throw rechazo('EVENT_NOT_EDITABLE')
    }
    const id = this.newId('raffle')
    this.raffles.unshift({
      id,
      eventId,
      state: 'draft',
      // Los valores con los que nace en el servicio (`Raffle.CreateDraft`).
      visualStyle: 'roulette',
      showPrizeOnScreen: true,
      animationSeconds: 6,
      requiresPresenceConfirmation: false,
      onePrizePerPerson: true,
      onePrizePerCompany: false,
      segmentedRounds: false,
      alternatesPerPrize: 0,
      presenceSeconds: 60,
      groupPrizes: false,
      notaryName: null,
      notaryIdentityDocument: null,
      witnessOneName: null,
      witnessOneIdentityDocument: null,
      witnessTwoName: null,
      witnessTwoIdentityDocument: null,
      startedAt: null,
      startedById: null,
      pickupInstructions: null,
      certificateSigners: [],
      completedAt: null,
      completedById: null,
      notarialRecords: [],
      rounds: [],
      // El sorteo de un evento nace vinculado a sus hermanos: un premio por persona en el evento.
      linkedEventId: evento.parentEventId ?? null,
    })
    this.persistState()
    return id
  },

  async updateRaffle(
    this: MockApiClient,
    eventId: string,
    body: UpdateRaffleRequest,
  ): Promise<void> {
    await this.delay()
    const raffle = this.findRaffleForSetup(eventId)
    if (body.animationSeconds < 5 || body.animationSeconds > 30) {
      throw rechazoDeCampo(
        'AnimationSeconds',
        'La duración de la animación debe estar entre 5 y 30 segundos.',
      )
    }
    if (
      body.alternatesPerPrize !== undefined &&
      (body.alternatesPerPrize < 0 || body.alternatesPerPrize > 3)
    ) {
      throw rechazoDeCampo(
        'AlternatesPerPrize',
        'Los suplentes por premio deben estar entre 0 y 3.',
      )
    }
    if (
      body.presenceSeconds !== undefined &&
      (body.presenceSeconds < 15 || body.presenceSeconds > 300)
    ) {
      throw rechazoDeCampo(
        'PresenceSeconds',
        'El tiempo para presentarse debe estar entre 15 segundos y 5 minutos.',
      )
    }
    if (body.displaySettings !== undefined && JSON.stringify(body.displaySettings).length > 16384) {
      throw rechazoDeCampo(
        'DisplaySettings',
        'El diseño de la pantalla debe ser un objeto JSON de hasta 16 KB.',
      )
    }
    const linkedEventId = this.resolveLink(raffle, body.linkedEventId ?? null)
    // Puntualidad, como Raffle.Update: `off` la quita, solo en borrador y con su interruptor.
    const { earlyBirdMode, earlyBirdUntil, ...resto } = body
    const modo =
      earlyBirdMode === undefined
        ? (raffle.earlyBirdMode ?? null)
        : earlyBirdMode === 'off'
          ? null
          : earlyBirdMode
    const hasta = !modo
      ? null
      : earlyBirdMode === undefined
        ? (raffle.earlyBirdUntil ?? null)
        : (earlyBirdUntil ?? null)
    if (modo !== (raffle.earlyBirdMode ?? null) || hasta !== (raffle.earlyBirdUntil ?? null)) {
      if (raffle.state !== 'draft') throw rechazo('RAFFLE_NOT_DRAFT', 409)
      if (modo) {
        if (!hasta) throw rechazoDeCampo('EarlyBirdUntil', 'Indica la hora de corte.')
        if (!this.featureSwitches.some((r) => r.key === 'sorteo.early-bird' && r.enabled))
          throw new ApiError(
            'La regla de puntualidad todavía no está activada.',
            403,
            undefined,
            'FEATURE_DISABLED',
          )
      }
    }
    // Como el servicio: un premio por persona no se apaga.
    Object.assign(raffle, resto, {
      onePrizePerPerson: true,
      linkedEventId,
      earlyBirdMode: modo,
      earlyBirdUntil: hasta,
    })
    this.persistState()
  },

  /** Como ResolveLinkAsync del servicio: sin cadenas, ni el propio evento, ni un ancla que se vincula. */
  resolveLink(this: MockApiClient, raffle: MockRaffle, target: string | null): string | null {
    if (target === null || target === (raffle.linkedEventId ?? null)) return target
    // El sorteo de un evento solo se vincula con los otros sorteos de ese evento.
    const padre = this.findEvento(raffle.eventId).parentEventId
    if (padre) {
      if (target !== padre) throw rechazo('RAFFLE_LINK_INVALID')
      return padre
    }
    if (target === raffle.eventId) throw rechazo('RAFFLE_LINK_INVALID')
    if (!this.eventos.some((e) => e.id === target)) throw rechazo('RAFFLE_LINK_INVALID')
    const grupo = this.raffles.find((r) => r.eventId === target)?.linkedEventId ?? target
    if (grupo === raffle.eventId) return null
    if (this.raffles.some((r) => r.linkedEventId === raffle.eventId))
      throw rechazo('RAFFLE_LINK_INVALID')
    return grupo
  },

  /** Las claves de persona con un premio vivo en los sorteos vinculados a `raffle`. */
  linkedWinnerKeys(this: MockApiClient, raffle: MockRaffle): Set<string> {
    const grupo = raffle.linkedEventId ?? raffle.eventId
    const keys = new Set<string>()
    const codigos = new Set<string>()
    for (const otro of this.raffles) {
      if (otro === raffle || (otro.linkedEventId ?? otro.eventId) !== grupo) continue
      const porId = new Map(
        (this.frozenAttendees[otro.id] ?? []).map((a) => [mockAttendeeId(a), a.identityKey]),
      )
      const codigoDe = new Map(
        (this.raffleParticipants[this.padronDe(otro.eventId)] ?? []).map((p) => [
          p.identityKey,
          p.employeeCode,
        ]),
      )
      for (const d of otro.rounds.flatMap((r) => r.prizes).flatMap((p) => p.draws)) {
        const key = d.void === null ? porId.get(d.winnerAttendeeId) : undefined
        if (!key) continue
        keys.add(key)
        const codigo = (codigoDe.get(key) ?? '').trim().toLowerCase()
        if (codigo) codigos.add(codigo)
      }
    }
    // Como el servicio: también por ID de empleado, para quien viene con correo en un padrón y
    // solo con su ID en el otro.
    for (const p of this.raffleParticipants[this.padronDe(raffle.eventId)] ?? []) {
      const codigo = (p.employeeCode ?? '').trim().toLowerCase()
      if (codigo && codigos.has(codigo)) keys.add(p.identityKey)
    }
    return keys
  },

  async deleteRaffle(this: MockApiClient, eventId: string): Promise<void> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const raffle = this.findRaffle(eventId)
    if (raffle.state === 'in_progress') throw rechazo('RAFFLE_NOT_DRAFT')
    if (raffle.state === 'completed') throw rechazo('RAFFLE_COMPLETED')
    this.assertRaffleEventEditable(eventId)
    this.raffles = this.raffles.filter((r) => r !== raffle)
    this.persistState()
  },

  allDoorEntriesOf(this: MockApiClient, eventId: string): MockDoorEntry[] {
    const byEmail = new Map<string, MockDoorEntry>()
    const overrides = this.raffleOverrides[eventId] ?? []
    // Sin la regla de presencia, todo el padrón entra a la tómbola (A35).
    const sorteo = this.raffles.find((r) => r.eventId === eventId)
    const exigeLlegada = sorteo?.requiresCheckIn !== false
    // Con sesiones o puertas, como `ListEligibleAsync` del servicio.
    const modo = sorteo?.eligibilityMode ?? null
    const ids = new Set(sorteo?.eligibilityIds ?? [])
    const cumple = (p: RaffleParticipantItem) =>
      modo === 'sessions_registered'
        ? this.inscripciones.some((i) => i.participantId === p.id && ids.has(i.sessionId))
        : modo === 'sessions_checked_in'
          ? this.entradasDeSesion.some((e) => e.participantId === p.id && ids.has(e.sessionId))
          : modo === 'doors'
            ? !!p.checkedInDoorName &&
              this.puertasDe(eventId).some((d) => ids.has(d.id) && d.name === p.checkedInDoorName)
            : !exigeLlegada || p.checkedIn
    // Puntual: entró por la puerta hasta la hora de corte.
    const corte = Date.parse(sorteo?.earlyBirdUntil ?? '')
    const puntual = (p: RaffleParticipantItem) =>
      p.checkedIn && !!p.checkedInAt && Date.parse(p.checkedInAt) <= corte
    for (const p of this.raffleParticipants[this.padronDe(eventId)] ?? []) {
      const manual = overrides.find((o) => o.identityKey === p.identityKey)
      const dentro = cumple(p) && (sorteo?.earlyBirdMode !== 'only' || puntual(p))
      if (!dentro && manual?.decision !== 'included') continue
      const [firstName, ...rest] = p.fullName.trim().split(/\s+/)
      byEmail.set(p.identityKey, {
        identityKey: p.identityKey,
        tickets: (p.tickets ?? 1) * (sorteo?.earlyBirdMode === 'double' && puntual(p) ? 2 : 1),
        firstName: firstName || p.fullName,
        lastName: rest.join(' '),
        // Como RuleGroup del servicio: la regla de un premio por grupo agrupa por departamento.
        company: p.department?.trim() || p.company?.trim() || null,
      })
    }
    for (const r of this.portalRegistrations.values()) {
      if (r.eventId !== eventId) continue
      const regId = `reg-${eventId}-${r.reference}`
      const email = r.email.trim().toLowerCase()
      if (!this.checkIns.has(regId) || byEmail.has(email)) continue
      const [firstName, ...rest] = r.name.trim().split(/\s+/)
      byEmail.set(email, {
        identityKey: email,
        firstName: firstName || r.name,
        lastName: rest.join(' '),
        company: r.company,
      })
    }
    return [...byEmail.values()]
  },

  /** La puerta del evento con sus ajustes a mano aplicados. */
  doorListOf(this: MockApiClient, eventId: string): RaffleAttendeeResponse[] {
    const overrides = this.raffleOverrides[eventId] ?? []
    return this.allDoorEntriesOf(eventId).map((entry) =>
      classifyDoorEntry(
        entry,
        overrides.find((o) => o.identityKey === entry.identityKey),
      ),
    )
  },

  /** Iniciar, reabrir y los ajustes a mano: el evento tiene que admitir cambios. */
  findRaffleForLifecycle(this: MockApiClient, eventId: string, role: FunctionRole): MockRaffle {
    this.assertRaffleRole(role)
    const raffle = this.findRaffle(eventId)
    this.assertRaffleEventEditable(eventId)
    return raffle
  },

  async startRaffle(this: MockApiClient, eventId: string): Promise<RaffleResponse> {
    await this.delay()
    const raffle = this.findRaffleForLifecycle(eventId, ROLES.rafflesDraw)
    if (raffle.state !== 'draft') throw rechazo('RAFFLE_NOT_DRAFT')
    const frozen = this.doorListOf(eventId)
    if (!frozen.some((a) => a.qualified)) throw rechazo('RAFFLE_NO_PARTICIPANTS')
    Object.assign(raffle, {
      state: 'in_progress',
      startedAt: this.now(),
      startedById: currentMockIdentity().sub,
    })
    this.frozenAttendees[raffle.id] = frozen
    this.raffleQualifiedCounts[raffle.id] = frozen.filter((a) => a.qualified).length
    this.persistState()
    return this.getRaffle(eventId)
  },

  async reinstateRaffleAttendee(
    this: MockApiClient,
    eventId: string,
    attendeeId: string,
  ): Promise<RaffleResponse> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const raffle = this.findRaffle(eventId)
    if (raffle.state !== 'in_progress') throw rechazo('RAFFLE_NOT_IN_PROGRESS')
    const draws = raffle.rounds.flatMap((r) => r.prizes).flatMap((p) => p.draws)
    if (!draws.some((d) => d.void !== null && d.winnerAttendeeId === attendeeId)) {
      throw rechazo('RAFFLE_ATTENDEE_NOT_VOIDED')
    }
    raffle.reinstatedAttendeeIds = [
      ...new Set([...(raffle.reinstatedAttendeeIds ?? []), attendeeId]),
    ]
    this.persistState()
    return this.getRaffle(eventId)
  },

  async reopenRaffle(this: MockApiClient, eventId: string): Promise<RaffleResponse> {
    await this.delay()
    const raffle = this.findRaffleForLifecycle(eventId, ROLES.rafflesDraw)
    if (raffle.state !== 'in_progress') throw rechazo('RAFFLE_NOT_IN_PROGRESS')
    if (raffle.rounds.some((r) => r.prizes.some((p) => p.draws.length > 0))) {
      throw rechazo('RAFFLE_HAS_DRAWS')
    }
    Object.assign(raffle, {
      state: 'draft',
      startedAt: null,
      startedById: null,
    })
    delete this.frozenAttendees[raffle.id]
    delete this.raffleQualifiedCounts[raffle.id]
    this.persistState()
    return this.getRaffle(eventId)
  },

  async resetRaffle(
    this: MockApiClient,
    eventId: string,
    keepExclusions = false,
  ): Promise<RaffleResponse> {
    await this.delay()
    const raffle = this.findRaffleForLifecycle(eventId, ROLES.rafflesDraw)
    if (raffle.state === 'completed') throw rechazo('RAFFLE_COMPLETED')
    if (raffle.state !== 'in_progress') throw rechazo('RAFFLE_NOT_IN_PROGRESS')
    const prizes = raffle.rounds.flatMap((r) => r.prizes)
    const drawsCleared = prizes.reduce((acc, p) => acc + p.draws.length, 0)
    for (const prize of prizes) prize.draws = []
    if (!keepExclusions)
      this.raffleOverrides[eventId] = (this.raffleOverrides[eventId] ?? []).filter(
        (o) => o.decision !== 'excluded',
      )
    const actor = currentMockIdentity()
    const resets = [
      {
        id: this.newId('rst'),
        resetAt: this.now(),
        resetById: actor.sub,
        resetByName: actor.nombre,
        drawsCleared,
        keptExclusions: keepExclusions,
      },
      ...(raffle.resets ?? []),
    ]
    Object.assign(raffle, {
      state: 'draft',
      startedAt: null,
      startedById: null,
      reinstatedAttendeeIds: [],
      resets,
    })
    delete this.frozenAttendees[raffle.id]
    delete this.raffleQualifiedCounts[raffle.id]
    this.persistState()
    return this.getRaffle(eventId)
  },

  /** Como el servicio, ignora el estado del evento: un sorteo que arrancó siempre puede cerrarse. */
  async completeRaffle(this: MockApiClient, eventId: string): Promise<RaffleResponse> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesDraw)
    const raffle = this.findRaffle(eventId)
    if (raffle.state === 'completed') throw rechazo('RAFFLE_COMPLETED')
    if (raffle.state !== 'in_progress') throw rechazo('RAFFLE_NOT_IN_PROGRESS')
    const authorities = [
      raffle.notaryName,
      raffle.notaryIdentityDocument,
      raffle.witnessOneName,
      raffle.witnessOneIdentityDocument,
      raffle.witnessTwoName,
      raffle.witnessTwoIdentityDocument,
    ]
    if (authorities.some((a) => !a?.trim())) throw rechazo('RAFFLE_AUTHORITIES_REQUIRED')
    if (!raffle.pickupInstructions?.trim()) throw rechazo('RAFFLE_PICKUP_INSTRUCTIONS_REQUIRED')
    // Con ganadores sin confirmar, solo si cada premio tiene un ganador vivo.
    const todos = raffle.rounds.flatMap((r) => r.prizes)
    const vivo = (p: (typeof todos)[number]) => p.draws.find((d) => d.void === null)
    if (todos.some((p) => vivo(p)?.presenceStatus === 'unconfirmed') && todos.some((p) => !vivo(p)))
      throw rechazo('RAFFLE_UNCONFIRMED_WITH_PRIZES_LEFT')
    const now = this.now()
    const sub = currentMockIdentity().sub
    Object.assign(raffle, { state: 'completed', completedAt: now, completedById: sub })
    this.writeNotarialRecord(raffle, now, sub)
    for (const draw of raffle.rounds.flatMap((r) => r.prizes).flatMap((p) => p.draws)) {
      if (draw.void !== null) continue
      draw.winnerNotificationStatus = 'sent'
      draw.winnerNotificationId = this.newId('notification')
    }
    this.persistState()
    return this.getRaffle(eventId)
  },

  /** Las seis autoridades, recortadas, y una versión más; nunca reenvía un correo. */
  async reissueRaffle(
    this: MockApiClient,
    eventId: string,
    body: ReissueRaffleRequest,
  ): Promise<RaffleResponse> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesDraw)
    const errors: Record<string, string[]> = {}
    for (const [campo, nombre, tope] of REISSUE_FIELDS) {
      const valor = body[campo]?.trim() ?? ''
      const clave = campo.charAt(0).toUpperCase() + campo.slice(1)
      if (!valor) errors[clave] = [`${nombre} es obligatorio.`]
      else if (valor.length > tope)
        errors[clave] = [`${nombre} no puede superar ${tope} caracteres.`]
    }
    const primero = Object.values(errors)[0]?.[0]
    if (primero) throw new ApiError(primero, 400, errors)
    const raffle = this.findRaffle(eventId)
    if (raffle.state !== 'completed') throw rechazo('RAFFLE_NOT_COMPLETED')
    for (const [campo] of REISSUE_FIELDS) raffle[campo] = body[campo].trim()
    this.writeNotarialRecord(raffle, this.now(), currentMockIdentity().sub)
    this.persistState()
    return this.getRaffle(eventId)
  },

  /**
   * Los firmantes del certificado, recortados y en orden. Vale en cualquier estado del sorteo, pero
   * no con el evento cerrado o cancelado; los rechazos de campo llevan las claves del servicio.
   */
  /** Como el servicio: solo en borrador y con valores conocidos; devuelve el sorteo. */
  async setRaffleDisplayFields(
    this: MockApiClient,
    eventId: string,
    body: RaffleDisplayFields,
  ): Promise<RaffleResponse> {
    await this.delay()
    const raffle = this.findRaffleForSetup(eventId)
    if (raffle.state !== 'draft') throw rechazo('RAFFLE_NOT_DRAFT')
    const validos =
      ['full_name', 'first_and_last', 'first_name'].includes(body.name) &&
      ['ticket_number', 'employee_code', 'employee_code_last4', 'none'].includes(body.identifier) &&
      ['department', 'location', 'company', 'none'].includes(body.detail)
    if (!validos) throw rechazo('RAFFLE_DISPLAY_FIELDS_INVALID')
    raffle.displayFields = { name: body.name, identifier: body.identifier, detail: body.detail }
    this.persistState()
    return this.getRaffle(eventId)
  },

  async setCertificateSigners(
    this: MockApiClient,
    eventId: string,
    body: SetCertificateSignersRequest,
  ): Promise<void> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const errors: Record<string, string[]> = {}
    if (body.signers.length > 2) {
      errors.Signers = ['El certificado tiene 2 líneas de firma: a lo sumo 2 firmantes.']
    }
    body.signers.forEach((signer, i) => {
      for (const [campo, nombre, valor] of [
        ['Name', 'El nombre del firmante', signer.name],
        ['Title', 'El cargo del firmante', signer.title],
      ] as const) {
        const recortado = valor?.trim() ?? ''
        if (!recortado) errors[`Signers[${i}].${campo}`] = [`${nombre} es obligatorio.`]
        else if (recortado.length > CERTIFICATE_SIGNER_MAX_LENGTH)
          errors[`Signers[${i}].${campo}`] = [
            `${nombre} no puede superar ${CERTIFICATE_SIGNER_MAX_LENGTH} caracteres.`,
          ]
      }
    })
    const primero = Object.values(errors)[0]?.[0]
    if (primero) throw new ApiError(primero, 400, errors)
    const raffle = this.findRaffle(eventId)
    this.assertRaffleEventEditable(eventId)
    raffle.certificateSigners = body.signers.map((s) => ({
      name: s.name.trim(),
      title: s.title.trim(),
    }))
    this.persistState()
  },

  /** Una versión más del acta; las anteriores quedan. */
  writeNotarialRecord(this: MockApiClient, raffle: MockRaffle, now: string, sub: string): void {
    raffle.notarialRecords.unshift({
      version: (raffle.notarialRecords[0]?.version ?? 0) + 1,
      storedFileId: this.newId('file'),
      generatedAt: now,
      generatedById: sub,
    })
  },

  async getRaffleAttendees(this: MockApiClient, eventId: string): Promise<RaffleAttendeesResponse> {
    await this.delay()
    const raffle = this.findRaffle(eventId)
    let attendees: RaffleAttendeeResponse[]
    let attendanceFetchedAt: string | null
    if (raffle.state === 'draft') {
      if (Date.now() - Date.parse(this.doorListFetchedAt) > 30_000) {
        this.doorListFetchedAt = this.now()
      }
      attendees = this.doorListOf(eventId)
      attendanceFetchedAt = this.doorListFetchedAt
    } else {
      attendees = this.frozenAttendees[raffle.id] ?? []
      attendanceFetchedAt = raffle.startedAt
    }
    return structuredClone({
      checkedIn: attendees.length,
      qualified: attendees.filter((a) => a.qualified).length,
      attendanceFetchedAt,
      attendanceStatus: 'ok',
      attendees,
    })
  },

  async setAttendeeOverride(
    this: MockApiClient,
    eventId: string,
    body: SetAttendeeOverrideRequest,
  ): Promise<void> {
    await this.delay()
    const clave = body.identityKey.trim().toLowerCase()
    if ((body.note?.length ?? 0) > 1000) {
      throw rechazoDeCampo('Note', 'La nota no puede superar los 1000 caracteres.')
    }
    const raffle = this.findRaffleForLifecycle(eventId, ROLES.rafflesWrite)
    if (raffle.state !== 'draft') throw rechazo('RAFFLE_NOT_DRAFT')
    const inParticipants = (this.raffleParticipants[this.padronDe(eventId)] ?? []).find(
      (p) => p.identityKey === clave,
    )
    const inDoor = this.allDoorEntriesOf(eventId).find((e) => e.identityKey === clave)
    if (!inParticipants && !inDoor) throw rechazo('PARTICIPANT_NOT_CHECKED_IN')
    const overrides = (this.raffleOverrides[eventId] ?? []).filter((o) => o.identityKey !== clave)
    overrides.push({
      identityKey: clave,
      decision: body.decision,
      note: body.note?.trim() || null,
      decidedById: currentMockIdentity().sub,
      decidedAt: this.now(),
    })
    this.raffleOverrides[eventId] = overrides
    if (inParticipants) {
      inParticipants.override = body.decision
      inParticipants.qualified =
        body.decision === 'included'
          ? true
          : body.decision === 'excluded'
            ? false
            : inParticipants.checkedIn
    }
    this.persistState()
  },

  /**
   * Como `BulkExcludeAsync` del servicio: una sola fuente, solo en borrador, y a cada persona se la
   * reconoce por su correo o, si no, por su ID. Quien no está en el padrón o en la puerta se
   * informa; nada se escribe a medias.
   */
  async bulkExcludeAttendees(
    this: MockApiClient,
    eventId: string,
    body: BulkExcludeAttendeesRequest,
  ): Promise<BulkExcludeAttendeesResponse> {
    await this.delay()
    if ((body.sourceEventId == null) === (body.identifiers == null))
      throw rechazo('RAFFLE_BULK_EXCLUDE_SOURCE_REQUIRED', 400)
    if (body.identifiers && body.identifiers.length > 5000)
      throw rechazo('RAFFLE_BULK_EXCLUDE_TOO_MANY', 400)
    if (body.sourceEventId === eventId) throw rechazo('RAFFLE_BULK_EXCLUDE_SAME_EVENT', 400)
    const raffle = this.findRaffleForLifecycle(eventId, ROLES.rafflesWrite)
    if (raffle.state !== 'draft') throw rechazo('RAFFLE_NOT_DRAFT')

    type Candidato = { label: string; email: string | null; id: string | null; deArchivo: boolean }
    const candidatos: Candidato[] = []
    const invalid: string[] = []
    const unidentifiable: string[] = []
    let notaPorOmision = 'Importado en lote'
    if (body.sourceEventId) {
      const fuente = this.findRaffle(body.sourceEventId)
      notaPorOmision = `Ganador de «${this.eventos.find((e) => e.id === body.sourceEventId)?.name ?? 'otro sorteo'}»`
      const padronFuente = this.raffleParticipants[this.padronDe(body.sourceEventId)] ?? []
      const vistos = new Set<string>()
      for (const draw of fuente.rounds.flatMap((r) => r.prizes).flatMap((p) => p.draws)) {
        if (draw.void !== null) continue
        const clave = draw.winnerAttendeeId.replace(/^att-/, '')
        if (vistos.has(clave)) continue
        vistos.add(clave)
        const ficha = padronFuente.find((p) => p.identityKey === clave)
        const email = ficha?.email ?? correoDeClave(clave)
        const id =
          ficha?.employeeCode?.trim().toLowerCase() ||
          (clave.startsWith('id:') ? clave.slice(3) : null)
        if (!email && !id) unidentifiable.push(draw.winnerName)
        else
          candidatos.push({
            label: email ?? ficha?.employeeCode ?? id!,
            email,
            id,
            deArchivo: false,
          })
      }
    } else {
      const vistos = new Set<string>()
      for (const raw of body.identifiers ?? []) {
        const valor = raw.trim()
        if (!valor || vistos.has(valor.toLowerCase())) continue
        vistos.add(valor.toLowerCase())
        if (!valor.includes('@'))
          candidatos.push({ label: valor, email: null, id: valor.toLowerCase(), deArchivo: true })
        else if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor))
          candidatos.push({ label: valor, email: valor.toLowerCase(), id: null, deArchivo: true })
        else invalid.push(valor)
      }
    }

    const padron = this.raffleParticipants[this.padronDe(eventId)] ?? []
    const puerta = new Set(this.allDoorEntriesOf(eventId).map((e) => e.identityKey))
    const overrides = this.raffleOverrides[eventId] ?? []
    const notInRoster: string[] = []
    const tratados = new Set<string>()
    const porExcluir: string[] = []
    let alreadyExcluded = 0
    for (const c of candidatos) {
      const persona =
        (c.email ? padron.find((p) => p.email === c.email) : undefined) ??
        (c.id ? padron.find((p) => p.employeeCode?.trim().toLowerCase() === c.id) : undefined)
      if (!persona) {
        if (c.deArchivo && !c.email) invalid.push(c.label)
        else notInRoster.push(c.label)
        continue
      }
      if (tratados.has(persona.identityKey)) continue
      tratados.add(persona.identityKey)
      if (!puerta.has(persona.identityKey)) {
        notInRoster.push(c.label)
        continue
      }
      if (overrides.find((o) => o.identityKey === persona.identityKey)?.decision === 'excluded')
        alreadyExcluded++
      else porExcluir.push(persona.identityKey)
    }

    const nota = body.note?.trim() || notaPorOmision
    const ahora = this.now()
    const sub = currentMockIdentity().sub
    this.raffleOverrides[eventId] = [
      ...overrides.filter((o) => !porExcluir.includes(o.identityKey)),
      ...porExcluir.map((identityKey) => ({
        identityKey,
        decision: 'excluded' as const,
        note: nota,
        decidedById: sub,
        decidedAt: ahora,
      })),
    ]
    for (const p of padron) {
      if (!porExcluir.includes(p.identityKey)) continue
      p.override = 'excluded'
      p.qualified = false
    }
    this.persistState()
    return {
      excluded: porExcluir.length,
      alreadyExcluded,
      notInRoster,
      invalid,
      unidentifiable,
    }
  },

  async removeAttendeeOverride(
    this: MockApiClient,
    eventId: string,
    identityKey: string,
  ): Promise<void> {
    await this.delay()
    const raffle = this.findRaffleForLifecycle(eventId, ROLES.rafflesWrite)
    if (raffle.state !== 'draft') throw rechazo('RAFFLE_NOT_DRAFT')
    const normalized = identityKey.trim().toLowerCase()
    this.raffleOverrides[eventId] = (this.raffleOverrides[eventId] ?? []).filter(
      (o) => o.identityKey !== normalized,
    )
    const inParticipants = (this.raffleParticipants[this.padronDe(eventId)] ?? []).find(
      (p) => p.identityKey === normalized,
    )
    if (inParticipants) {
      inParticipants.override = null
      inParticipants.qualified = inParticipants.checkedIn
    }
    this.persistState()
  },

  async createRaffleRound(
    this: MockApiClient,
    eventId: string,
    body: RaffleRoundRequest,
  ): Promise<string> {
    await this.delay()
    const raffle = this.findRaffleForSetup(eventId)
    if (!body.name.trim()) throw rechazoDeCampo('Name', 'El nombre de la ronda es obligatorio.')
    const id = this.newId('round')
    raffle.rounds.push({
      id,
      number: Math.max(0, ...raffle.rounds.map((r) => r.number)) + 1,
      name: body.name.trim(),
      description: body.description,
      segmentField: body.segmentField ?? null,
      segmentValue: body.segmentField ? body.segmentValue?.trim() || null : null,
      prizes: [],
    })
    this.persistState()
    return id
  },
}

export type SorteoConfigMock = typeof sorteoConfigMock
