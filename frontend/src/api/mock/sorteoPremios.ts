// Mock: sorteoPremios. Métodos de MockApiClient (se montan en el prototipo desde mockClient.ts).
import {
  ImportPrizesRequest,
  ImportPrizesResponse,
  type CreatePrizesRequest,
  type EligibleResponse,
  type HandOverPrizeRequest,
  type PoolExhaustedCounts,
  type PrizeDrawLookupResponse,
  type PrizeResponse,
  type RaffleAttendeeResponse,
  type RaffleGroupField,
  type RaffleRoundRequest,
  type ReversePrizeHandoverRequest,
  type SetPrizeDrawPresenceRequest,
  type UpdatePrizeRequest,
  type VoidPrizeDrawRequest,
} from '../types'
import { ROLES } from '@/auth/roles'
import { type MockRaffle } from './seed'
import { ApiError } from '../client'
import { apiErrorCodeLabel } from '@/lib/labels'
import { currentMockIdentity } from '@/auth/mockIdentity'
import {
  HANDOVER_FIELDS,
  MockDraw,
  VOID_CODES,
  companyKey,
  mockAttendeeId,
  mockRedemptionCode,
  normalizeRedemptionCode,
  porBoletos,
  rechazo,
  rechazoDeCampo,
  reducirImagen,
  sponsorDeTexto,
  tomarAlAzar,
} from './mockShared'
import type { MockApiClient } from './mockClient'

export const sorteoPremiosMock = {
  async updateRaffleRound(
    this: MockApiClient,
    eventId: string,
    roundId: string,
    body: RaffleRoundRequest,
  ): Promise<void> {
    await this.delay()
    const raffle = this.findRaffleForSetup(eventId)
    const round = this.findRound(raffle, roundId)
    if (round.prizes.some((p) => p.draws.length > 0)) throw rechazo('PRIZE_HAS_DRAWS')
    if (!body.name.trim()) throw rechazoDeCampo('Name', 'El nombre de la ronda es obligatorio.')
    round.name = body.name.trim()
    round.description = body.description
    if (body.segmentField && !body.segmentValue?.trim()) {
      throw rechazoDeCampo(
        'SegmentValue',
        'El valor del segmento es obligatorio cuando la ronda tiene segmento.',
      )
    }
    round.segmentField = body.segmentField ?? null
    round.segmentValue = body.segmentField ? body.segmentValue!.trim() : null
    this.persistState()
  },

  async deleteRaffleRound(this: MockApiClient, eventId: string, roundId: string): Promise<void> {
    await this.delay()
    const raffle = this.findRaffleForSetup(eventId)
    const round = this.findRound(raffle, roundId)
    if (round.prizes.length > 0) throw rechazo('ROUND_NOT_EMPTY')
    raffle.rounds = raffle.rounds
      .filter((r) => r !== round)
      .map((r, i) => ({ ...r, number: i + 1 }))
    this.persistState()
  },

  async createPrizes(
    this: MockApiClient,
    eventId: string,
    body: CreatePrizesRequest,
  ): Promise<PrizeResponse[]> {
    await this.delay()
    const raffle = this.findRaffleForSetup(eventId)
    const round = this.findRound(raffle, body.roundId)
    if (!body.name.trim()) throw rechazoDeCampo('Name', 'El nombre del premio es obligatorio.')
    if (body.quantity < 1 || body.quantity > 50) {
      throw rechazoDeCampo('Quantity', 'La cantidad de premios debe estar entre 1 y 50.')
    }
    const createdAt = this.now()
    const prizes: PrizeResponse[] = Array.from({ length: body.quantity }, () => ({
      id: this.newId('prize'),
      roundId: round.id,
      name: body.name.trim(),
      description: body.description,
      value: body.value,
      sponsor: sponsorDeTexto(body.sponsorName),
      groupField: body.groupField ?? null,
      createdAt,
      state: 'undrawn',
      draws: [],
    }))
    round.prizes.push(...prizes)
    this.persistState()
    return structuredClone(prizes)
  },

  /**
   * El mock guarda la foto reducida a 640 px como data URL, para que quepa en `localStorage`.
   * El servicio la guarda como archivo, con los mismos tipos y tope (A34).
   */
  async setPrizeImage(
    this: MockApiClient,
    eventId: string,
    prizeIds: string[],
    file: File,
  ): Promise<{ imageUrl: string }> {
    await this.delay()
    const raffle = this.findRaffle(eventId)
    this.assertRaffleRole(ROLES.rafflesWrite)
    if (raffle.state === 'completed') throw rechazo('RAFFLE_COMPLETED')
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      throw rechazoDeCampo('File', 'La imagen tiene que ser JPG, PNG o WebP.')
    }
    if (file.size > 5 * 1024 * 1024) throw rechazoDeCampo('File', 'La imagen pasa de 5 MB.')
    const imageUrl = await reducirImagen(file, 640)
    for (const id of prizeIds) this.findPrize(raffle, id).imageUrl = imageUrl
    this.persistState()
    return { imageUrl }
  },

  async removePrizeImage(this: MockApiClient, eventId: string, prizeIds: string[]): Promise<void> {
    await this.delay()
    const raffle = this.findRaffle(eventId)
    this.assertRaffleRole(ROLES.rafflesWrite)
    if (raffle.state === 'completed') throw rechazo('RAFFLE_COMPLETED')
    for (const id of prizeIds) this.findPrize(raffle, id).imageUrl = null
    this.persistState()
  },

  /** Como el servicio: todo o nada, y crea las rondas que falten por número. */
  async importPrizes(
    this: MockApiClient,
    eventId: string,
    body: ImportPrizesRequest,
  ): Promise<ImportPrizesResponse> {
    await this.delay()
    const raffle = this.findRaffleForSetup(eventId)
    const total = body.prizes.reduce((n, p) => n + p.quantity, 0)
    if (total < 1 || total > 10_000) {
      throw rechazoDeCampo('Prizes', 'Se importan entre 1 y 10.000 premios por vez.')
    }
    if (body.prizes.some((p) => !p.name.trim() || p.quantity < 1 || p.roundNumber < 1)) {
      throw rechazoDeCampo('Prizes', 'Cada premio necesita nombre, cantidad y ronda.')
    }
    const createdAt = this.now()
    let roundsCreated = 0
    for (const p of body.prizes) {
      for (
        let n = Math.max(0, ...raffle.rounds.map((r) => r.number)) + 1;
        n <= p.roundNumber;
        n++
      ) {
        raffle.rounds.push({
          id: this.newId('round'),
          number: n,
          name: `Ronda ${n}`,
          description: null,
          prizes: [],
        })
        roundsCreated++
      }
      // Un número menor que ya no existe (se borró la ronda) va a la primera.
      const round = raffle.rounds.find((r) => r.number === p.roundNumber) ?? raffle.rounds[0]
      for (let i = 0; i < p.quantity; i++) {
        round.prizes.push({
          id: this.newId('prize'),
          roundId: round.id,
          name: p.name.trim(),
          description: null,
          value: p.value,
          sponsor: sponsorDeTexto(p.sponsorName),
          createdAt,
          state: 'undrawn',
          draws: [],
        })
      }
    }
    this.persistState()
    return { created: total, roundsCreated }
  },

  async updatePrize(
    this: MockApiClient,
    eventId: string,
    prizeId: string,
    body: UpdatePrizeRequest,
  ): Promise<void> {
    await this.delay()
    const raffle = this.findRaffleForSetup(eventId)
    const prize = this.findPrize(raffle, prizeId)
    if (prize.draws.length > 0) throw rechazo('PRIZE_HAS_DRAWS')
    const target = this.findRound(raffle, body.roundId)
    if (!body.name.trim()) throw rechazoDeCampo('Name', 'El nombre del premio es obligatorio.')
    Object.assign(prize, {
      name: body.name.trim(),
      description: body.description,
      value: body.value,
      sponsor: sponsorDeTexto(body.sponsorName),
    })
    if (prize.roundId !== target.id) {
      const source = this.findRound(raffle, prize.roundId)
      source.prizes = source.prizes.filter((p) => p !== prize)
      prize.roundId = target.id
      target.prizes.push(prize)
    }
    this.persistState()
  },

  async deletePrize(this: MockApiClient, eventId: string, prizeId: string): Promise<void> {
    await this.delay()
    const raffle = this.findRaffleForSetup(eventId)
    const prize = this.findPrize(raffle, prizeId)
    if (prize.draws.length > 0) throw rechazo('PRIZE_HAS_DRAWS')
    const round = this.findRound(raffle, prize.roundId)
    round.prizes = round.prizes.filter((p) => p !== prize)
    this.persistState()
  },

  /**
   * El bombo del premio con las cuatro reglas de spec raffles/02 §1, en orden, contando cada
   * exclusión en la primera que aplica: un anulado en cualquier premio, con cualquier motivo, un
   * ganador vivo con la regla por persona, la empresa de un ganador vivo con la regla por empresa.
   */
  /** El dato del padrón del asistente: la empresa viene en la fila, el resto en la ficha. */
  campoDe(
    this: MockApiClient,
    raffle: MockRaffle,
    field: RaffleGroupField,
  ): (a: RaffleAttendeeResponse) => string | null {
    if (field === 'company') return (a) => a.company
    const fichas = new Map(
      (this.raffleParticipants[this.padronDe(raffle.eventId)] ?? []).map(
        (p) => [p.identityKey, p] as const,
      ),
    )
    return (a) => fichas.get(a.identityKey)?.[field] ?? null
  },

  eligiblePool(
    this: MockApiClient,
    raffle: MockRaffle,
    prize?: PrizeResponse,
  ): {
    members: RaffleAttendeeResponse[]
    counts: PoolExhaustedCounts
  } {
    const ronda = prize ? raffle.rounds.find((r) => r.id === prize.roundId) : undefined
    const segmento =
      raffle.segmentedRounds && ronda?.segmentField && ronda.segmentValue
        ? { valor: this.campoDe(raffle, ronda.segmentField), clave: companyKey(ronda.segmentValue) }
        : null
    const qualified = (this.frozenAttendees[raffle.id] ?? []).filter((a) => a.qualified)
    const draws = raffle.rounds.flatMap((r) => r.prizes).flatMap((p) => p.draws)
    const live = draws.filter((d) => d.void === null)
    // Un anulado queda fuera de los premios siguientes, salvo que un administrador lo reactive.
    const reinstated = new Set(raffle.reinstatedAttendeeIds ?? [])
    const voided = new Set(
      draws
        .filter((d) => d.void !== null && !reinstated.has(d.winnerAttendeeId))
        .map((d) => d.winnerAttendeeId),
    )
    const winners = new Set(live.map((d) => d.winnerAttendeeId))
    const winningCompanies = new Set(live.map((d) => companyKey(d.winnerCompany)))
    const linkedWinners = this.linkedWinnerKeys(raffle)
    const counts: PoolExhaustedCounts = {
      participants: qualified.length,
      excludedByVoid: 0,
      excludedByPerson: 0,
      excludedByCompany: 0,
      excludedByLinkedRaffle: 0,
      excludedBySegment: 0,
    }
    const members = qualified.filter((attendee) => {
      const id = mockAttendeeId(attendee)
      const company = companyKey(attendee.company)
      if (segmento && companyKey(segmento.valor(attendee)) !== segmento.clave)
        counts.excludedBySegment! += 1
      else if (voided.has(id)) counts.excludedByVoid++
      // Quien ganó nunca vuelve al bombo, como EligiblePool en el servicio.
      else if (winners.has(id)) counts.excludedByPerson++
      else if (linkedWinners.has(attendee.identityKey)) counts.excludedByLinkedRaffle! += 1
      else if (raffle.onePrizePerCompany && company !== null && winningCompanies.has(company)) {
        counts.excludedByCompany++
      } else return true
      return false
    })
    members.sort((a, b) => mockAttendeeId(a).localeCompare(mockAttendeeId(b)))
    return { members, counts }
  },

  /** Sortear y anular: solo en curso, y un premio con ganador vivo no se vuelve a sortear. */
  findPrizeForDrawing(this: MockApiClient, raffle: MockRaffle, prizeId: string): PrizeResponse {
    if (raffle.state === 'draft') throw rechazo('RAFFLE_NOT_IN_PROGRESS')
    if (raffle.state === 'completed') throw rechazo('RAFFLE_COMPLETED')
    return this.findPrize(raffle, prizeId)
  },

  /** Lleva el sorteo vivo, como el servicio: un reintento recupera al ganador sin otra llamada. */
  assertPrizeUndrawn(this: MockApiClient, prize: PrizeResponse): void {
    const live = prize.draws.find((d) => d.void === null)
    if (!live) return
    throw new ApiError(
      apiErrorCodeLabel.PRIZE_ALREADY_DRAWN,
      409,
      undefined,
      'PRIZE_ALREADY_DRAWN',
      {
        draw: structuredClone(live),
      },
    )
  },

  prizeResponse(this: MockApiClient, prize: PrizeResponse): PrizeResponse {
    return { ...structuredClone(prize), state: this.prizeStateOf(prize.draws) }
  },

  async getPrizeEligible(
    this: MockApiClient,
    eventId: string,
    prizeId: string,
    limit?: number,
  ): Promise<EligibleResponse> {
    await this.delay()
    const raffle = this.findRaffle(eventId)
    // Un completado también es `RAFFLE_NOT_IN_PROGRESS`: ya no hay sorteo que alimentar
    if (raffle.state !== 'in_progress') throw rechazo('RAFFLE_NOT_IN_PROGRESS')
    const prize = this.findPrize(raffle, prizeId)
    this.assertPrizeUndrawn(prize)
    const { members } = this.eligiblePool(raffle, prize)
    // Como el servicio (R14): con `limit`, una muestra al azar de a lo sumo 100; el total no cambia.
    const tope = limit && limit > 0 ? Math.min(limit, 100) : null
    let muestra = members
    if (tope !== null && members.length > tope) {
      const pool = [...members]
      for (let i = 0; i < tope; i++) {
        const j = i + Math.floor(Math.random() * (pool.length - i))
        ;[pool[i], pool[j]] = [pool[j], pool[i]]
      }
      muestra = pool.slice(0, tope)
    }
    return {
      count: members.length,
      tickets: members.reduce((n, a) => n + (a.tickets ?? 1), 0),
      participants: muestra.map((a) => ({
        attendeeId: mockAttendeeId(a),
        displayName: `${a.firstName} ${a.lastName}`,
        company: a.company,
        firstName: a.firstName,
        lastName: a.lastName,
      })),
    }
  },

  /** Como el servicio: uno tras otro; si el bombo se agota, el 409 trae los ya sorteados. */
  async drawPrizeBatch(
    this: MockApiClient,
    eventId: string,
    prizeIds: string[],
  ): Promise<PrizeResponse[]> {
    if (prizeIds.length < 1 || prizeIds.length > 10 || new Set(prizeIds).size !== prizeIds.length) {
      throw rechazoDeCampo('PrizeIds', 'Se sortean entre 1 y 10 premios distintos por lote.')
    }
    const drawn: PrizeResponse[] = []
    for (const id of prizeIds) {
      try {
        drawn.push(await this.drawPrize(eventId, id))
      } catch (err) {
        if (err instanceof ApiError && err.code === 'RAFFLE_POOL_EXHAUSTED' && drawn.length > 0) {
          throw new ApiError(err.message, 409, undefined, 'RAFFLE_POOL_EXHAUSTED', {
            ...err.extensions,
            drawn,
          })
        }
        throw err
      }
    }
    return drawn
  },

  async drawPrize(this: MockApiClient, eventId: string, prizeId: string): Promise<PrizeResponse> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesDraw)
    const raffle = this.findRaffle(eventId)
    const prize = this.findPrizeForDrawing(raffle, prizeId)
    this.assertPrizeUndrawn(prize)
    const { members, counts } = this.eligiblePool(raffle, prize)
    const agotado = () =>
      new ApiError(
        apiErrorCodeLabel.RAFFLE_POOL_EXHAUSTED,
        409,
        undefined,
        'RAFFLE_POOL_EXHAUSTED',
        {
          ...counts,
        },
      )
    if (members.length === 0) throw agotado()

    // Premio grupal: los integrantes de los grupos que aún no ganaron uno por el mismo campo.
    const groupField = raffle.groupPrizes ? (prize.groupField ?? null) : null
    const valorGrupo = groupField ? this.campoDe(raffle, groupField) : null
    const claveDe = (a: RaffleAttendeeResponse) => (valorGrupo ? companyKey(valorGrupo(a)) : null)
    let candidates = members
    if (groupField) {
      const ganados = new Set(
        raffle.rounds
          .flatMap((r) => r.prizes)
          .flatMap((p) => p.draws)
          .filter((d) => d.void === null && d.winnerGroupField === groupField)
          .map((d) => companyKey(d.winnerGroup)),
      )
      candidates = members.filter((m) => {
        const clave = claveDe(m)
        return clave !== null && !ganados.has(clave)
      })
    }
    if (candidates.length === 0) throw agotado()

    // Suplentes: si el ganador anterior se anuló, el premio pasa a su primer suplente elegible.
    const suplentesPrevios =
      (raffle.alternatesPerPrize ?? 0) > 0
        ? ((prize.draws as MockDraw[])
            .filter((d) => d.void !== null)
            .sort((a, b) => b.void!.voidedAt.localeCompare(a.void!.voidedAt))[0]
            ?.alternateAttendeeIds ?? [])
        : []
    const promovidos = suplentesPrevios
      .map((id) => candidates.find((c) => mockAttendeeId(c) === id))
      .filter((c): c is RaffleAttendeeResponse => c !== undefined)

    let winner: RaffleAttendeeResponse
    let mismoGrupo = candidates
    if (promovidos.length > 0) {
      winner = promovidos[0]
    } else if (groupField) {
      // Cada grupo con la misma probabilidad, y después un integrante al azar.
      const grupos = [...new Set(candidates.map(claveDe))]
      const clave = grupos[Math.floor(Math.random() * grupos.length)]
      mismoGrupo = candidates.filter((c) => claveDe(c) === clave)
      winner = porBoletos(mismoGrupo)
    } else {
      winner = porBoletos(candidates)
    }
    if (groupField && promovidos.length > 0) {
      mismoGrupo = candidates.filter((c) => claveDe(c) === claveDe(winner))
    }
    const suplentes =
      promovidos.length > 0
        ? promovidos.slice(1)
        : tomarAlAzar(
            mismoGrupo.filter((c) => c !== winner),
            raffle.alternatesPerPrize ?? 0,
          )
    const ficha = (this.raffleParticipants[this.padronDe(eventId)] ?? []).find(
      (p) => p.identityKey === winner.identityKey,
    )
    prize.draws.unshift({
      id: this.newId('draw'),
      winnerAttendeeId: mockAttendeeId(winner),
      winnerName: `${winner.firstName} ${winner.lastName}`,
      winnerCompany: winner.company,
      winnerTicketNumber: ficha?.ticketNumber ?? null,
      winnerEmployeeCode: ficha?.employeeCode ?? null,
      winnerDepartment: ficha?.department ?? null,
      winnerLocation: ficha?.location ?? null,
      winnerFirstName: ficha?.firstName ?? null,
      winnerLastName: ficha?.lastName ?? null,
      drawnAt: this.now(),
      drawnByName: currentMockIdentity().nombre,
      eligiblePoolSize: members.length,
      winnerTickets: winner.tickets ?? 1,
      poolTickets: members.reduce((n, a) => n + (a.tickets ?? 1), 0),
      onePrizePerPerson: true,
      onePrizePerCompany: raffle.onePrizePerCompany,
      redemptionCode: mockRedemptionCode(),
      status: 'drawn',
      void: null,
      handovers: [],
      // El correo sale al completar, no al sortear (spec raffles/03 §5.1)
      winnerNotificationStatus: null,
      winnerNotificationId: null,
      winnerGroupField: groupField,
      winnerGroup: groupField && valorGrupo ? (valorGrupo(winner)?.trim() ?? null) : null,
      alternateNames: suplentes.map((s) => `${s.firstName} ${s.lastName}`),
      alternateAttendeeIds: suplentes.map(mockAttendeeId),
      fromAlternate: promovidos.length > 0,
    } as MockDraw)
    this.persistState()
    return this.prizeResponse(prize)
  },

  /** Como `RaffleService.SetPresenceAsync`: en curso, sobre el ganador vivo, sin anularlo. */
  async setPrizeDrawPresence(
    this: MockApiClient,
    eventId: string,
    prizeId: string,
    body: SetPrizeDrawPresenceRequest,
  ): Promise<PrizeResponse> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesDraw)
    const note = body.note?.trim() || null
    if (!['confirmed', 'unconfirmed'].includes(body.status) || (note?.length ?? 0) > 500)
      throw rechazo('PRESENCE_INVALID', 400)
    const raffle = this.findRaffle(eventId)
    if (raffle.state !== 'in_progress') throw rechazo('RAFFLE_NOT_IN_PROGRESS')
    const prize = this.findPrize(raffle, prizeId)
    const live = prize.draws.find((d) => d.void === null)
    if (!live) throw rechazo('PRESENCE_NO_LIVE_DRAW')
    live.presenceStatus = body.status
    live.presenceNote = note
    live.presenceResolvedAt = this.now()
    this.persistState()
    return this.prizeResponse(prize)
  },

  async voidPrizeDraw(
    this: MockApiClient,
    eventId: string,
    prizeId: string,
    body: VoidPrizeDrawRequest,
  ): Promise<PrizeResponse> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesDraw)
    const note = body.note?.trim() || null
    if (!VOID_CODES.includes(body.code)) {
      throw rechazoDeCampo('Code', 'El motivo debe ser absent, declined, ineligible u other.')
    }
    if (body.code === 'other' && note === null) {
      throw rechazoDeCampo('Note', 'La nota es obligatoria con el motivo other.')
    }
    if (note !== null && note.length > 500) {
      throw rechazoDeCampo('Note', 'La nota no puede superar los 500 caracteres.')
    }
    const raffle = this.findRaffle(eventId)
    const prize = this.findPrizeForDrawing(raffle, prizeId)
    const live = prize.draws.find((d) => d.void === null)
    if (!live) throw rechazo('PRIZE_NOT_DRAWN')
    if (live.handovers.some((h) => h.reversedAt === null)) throw rechazo('PRIZE_ALREADY_REDEEMED')
    live.void = {
      code: body.code,
      note,
      voidedAt: this.now(),
      voidedByName: currentMockIdentity().nombre,
    }
    live.status = 'voided'
    // Anularlo otra vez lo saca del bombo aunque lo hubieran reactivado.
    raffle.reinstatedAttendeeIds = (raffle.reinstatedAttendeeIds ?? []).filter(
      (id) => id !== live.winnerAttendeeId,
    )
    this.persistState()
    return this.prizeResponse(prize)
  },

  /**
   * Como el servicio: en curso o completado, sin mirar el evento. El mock no inspecciona la firma
   * (tipo, tamaño): el lienzo siempre da un PNG chico.
   */
  async handOverPrize(
    this: MockApiClient,
    eventId: string,
    prizeId: string,
    body: HandOverPrizeRequest,
  ): Promise<PrizeResponse> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesDraw)
    const errors: Record<string, string[]> = {}
    for (const [campo, falta, largo, tope] of HANDOVER_FIELDS) {
      const valor = String(body[campo]).trim()
      const clave = campo.charAt(0).toUpperCase() + campo.slice(1)
      if (!valor) errors[clave] = [falta]
      else if (valor.length > tope) errors[clave] = [largo]
    }
    if (body.signature.size === 0) {
      errors.Signature = ['La firma es obligatoria y no puede estar vacía.']
    }
    const primero = Object.values(errors)[0]?.[0]
    if (primero) throw new ApiError(primero, 400, errors)
    const raffle = this.findRaffle(eventId)
    const prize = this.findPrize(raffle, prizeId)
    if (raffle.state === 'draft') throw rechazo('RAFFLE_NOT_IN_PROGRESS')
    const live = prize.draws.find((d) => d.void === null)
    if (!live) throw rechazo('PRIZE_NOT_DRAWN')
    if (live.handovers.some((h) => h.reversedAt === null)) throw rechazo('PRIZE_ALREADY_REDEEMED')
    live.handovers.unshift({
      id: this.newId('handover'),
      receiverName: body.receiverName.trim(),
      receiverIdentityDocument: body.receiverIdentityDocument.trim(),
      receiverIsWinner: body.receiverIsWinner,
      signatureStoredFileId: this.newId('file'),
      redeemedAt: this.now(),
      redeemedById: currentMockIdentity().sub,
      redeemedByName: currentMockIdentity().nombre,
      reversedAt: null,
      reversedById: null,
      reversalReason: null,
    })
    live.status = 'redeemed'
    this.persistState()
    return this.prizeResponse(prize)
  },

  /** La entrega queda, con quién, cuándo y por qué se revirtió; el premio vuelve a `drawn`. */
  async reversePrizeHandover(
    this: MockApiClient,
    eventId: string,
    prizeId: string,
    body: ReversePrizeHandoverRequest,
  ): Promise<PrizeResponse> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesDraw)
    const reason = body.reason?.trim() ?? ''
    if (!reason) throw rechazoDeCampo('Reason', 'El motivo de la reversión es obligatorio.')
    if (reason.length > 500) {
      throw rechazoDeCampo('Reason', 'El motivo de la reversión no puede superar 500 caracteres.')
    }
    const raffle = this.findRaffle(eventId)
    const prize = this.findPrize(raffle, prizeId)
    if (raffle.state === 'draft') throw rechazo('RAFFLE_NOT_IN_PROGRESS')
    const live = prize.draws.find((d) => d.void === null)
    const handover = live?.handovers.find((h) => h.reversedAt === null)
    if (!live || !handover) throw rechazo('PRIZE_NOT_REDEEMED')
    Object.assign(handover, {
      reversedAt: this.now(),
      reversedById: currentMockIdentity().sub,
      reversalReason: reason,
    })
    live.status = 'drawn'
    this.persistState()
    return this.prizeResponse(prize)
  },

  async findPrizeDrawByCode(this: MockApiClient, code: string): Promise<PrizeDrawLookupResponse> {
    await this.delay()
    const key = normalizeRedemptionCode(code)
    for (const raffle of this.raffles) {
      for (const prize of raffle.rounds.flatMap((r) => r.prizes)) {
        const draw = prize.draws.find(
          (d) => key !== null && normalizeRedemptionCode(d.redemptionCode) === key,
        )
        if (!draw) continue
        const handover = draw.void ? undefined : draw.handovers.find((h) => h.reversedAt === null)
        return {
          drawId: draw.id,
          eventId: raffle.eventId,
          raffleId: raffle.id,
          prizeId: prize.id,
          prizeName: prize.name,
          winnerName: draw.winnerName,
          winnerCompany: draw.winnerCompany,
          status: draw.status,
          void: draw.void ? { code: draw.void.code, voidedAt: draw.void.voidedAt } : null,
          handover: handover
            ? { receiverName: handover.receiverName, redeemedAt: handover.redeemedAt }
            : null,
        }
      }
    }
    throw rechazo('REDEMPTION_CODE_NOT_FOUND', 404)
  },
}

export type SorteoPremiosMock = typeof sorteoPremiosMock
