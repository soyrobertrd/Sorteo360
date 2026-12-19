import { config } from '@/lib/config'
import { request } from './http'
import type {
  BasketAllocation,
  BasketWinner,
  PerkDefinition,
  SellerRankItem,
  TenureKpiEntry,
} from './types'

const isMock = () => config.apiMode !== 'http'

// Estado local en memoria para modo mock (`VITE_API_MODE=mock`)
const mockState = {
  passports: new Map<
    string,
    { stations: { id: string; name: string }[]; min: number; visited: Set<string> }
  >(),
  albums: new Map<string, { pieces: { id: string; label: string }[]; collected: Set<string> }>(),
  jackpots: new Map<string, { baseAmount: number; currentAmount: number; currency: string }>(),
  pins: new Map<string, string[]>(),
  baskets: new Map<
    string,
    {
      id: string
      name: string
      description?: string
      totalTicketsInUrn: number
      participantsCount: number
      winner?: BasketWinner | null
    }[]
  >(),
  bingoBalls: new Map<string, number[]>(),
  ticketBooks: new Map<string, { number: number; state: string; buyerName?: string | null }[]>(),
  angelitos: new Map<
    string,
    {
      title: string
      budget?: string | null
      giverName: string
      receiverName: string
      receiverWishlist?: string | null
    }
  >(),
  certs: new Map<
    string,
    {
      verified: boolean
      code: string
      eventId: string
      prizeName: string
      winnerName: string
      drawnAt: string
      poolSha256: string
    }
  >(),
}

const publicKeys = (stations: { id: string }[], visited: Set<string>) =>
  stations.flatMap((st, i) => (visited.has(st.id) ? [`p${i + 1}`] : []))

export const dinamicasApi = {
  // --- S11: Multi-red ---
  importMultiNetwork(
    eventId: string,
    body: {
      entries: { network: string; handle: string; displayName?: string; text?: string }[]
      keyword?: string | null
      minMentions?: number
      deduplicateAcrossNetworks?: boolean
    },
  ) {
    if (isMock()) {
      return Promise.resolve({
        totalEntriesRead: body.entries.length,
        qualifiedParticipants: body.entries.length,
        importedCount: body.entries.length,
        updatedCount: 0,
        poolSha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      })
    }
    return request<{
      totalEntriesRead: number
      qualifiedParticipants: number
      importedCount: number
      updatedCount: number
      poolSha256: string
    }>(`/v1/events/${encodeURIComponent(eventId)}/raffle/participants/from-social`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  },

  // --- S12: Referidos ---
  registerReferral(
    eventId: string,
    body: {
      referrerCode: string
      fullName: string
      email: string
      phone?: string
      company?: string
    },
  ) {
    if (isMock()) {
      return Promise.resolve({
        eventId,
        referrerName: 'Participante Referente',
        bonusTicketsAwarded: 1,
        referrerTotalTickets: 2,
      })
    }
    return request<{
      eventId: string
      referrerName: string
      bonusTicketsAwarded: number
      referrerTotalTickets: number
    }>(`/v1/public/events/${encodeURIComponent(eventId)}/referrals`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  },

  // --- S15: Angelito corporativo ---
  createSecretSanta(
    eventId: string,
    body: {
      title: string
      budget?: string
      participants: { name: string; email?: string; wishlist?: string }[]
      exclusions?: { giverName: string; forbiddenReceiverName: string }[]
    },
  ) {
    if (isMock()) {
      const links = body.participants.map((p, idx) => {
        const recv = body.participants[(idx + 1) % body.participants.length]
        const token = `demo-${idx + 1}-${Math.random().toString(36).slice(2, 8)}`
        mockState.angelitos.set(token, {
          title: body.title,
          budget: body.budget,
          giverName: p.name,
          receiverName: recv.name,
          receiverWishlist: recv.wishlist,
        })
        return { giverName: p.name, giverEmail: p.email, token, revealPath: `/angelito/${token}` }
      })
      return Promise.resolve({ eventId, title: body.title, links })
    }
    return request<{
      eventId: string
      title: string
      links: { giverName: string; giverEmail?: string | null; token: string; revealPath: string }[]
    }>(`/v1/events/${encodeURIComponent(eventId)}/secret-santa`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  },

  revealSecretSanta(token: string) {
    if (isMock()) {
      const item = mockState.angelitos.get(token) ?? {
        title: 'Angelito Corporativo',
        budget: 'RD$1,500',
        giverName: 'Participante',
        receiverName: 'Compañero Sorpresa',
        receiverWishlist: 'Café dominicano o libro',
      }
      return Promise.resolve(item)
    }
    return request<{
      title: string
      budget?: string | null
      giverName: string
      receiverName: string
      receiverWishlist?: string | null
    }>(`/v1/public/secret-santa/${encodeURIComponent(token)}`)
  },

  // --- S16: Talonario digital y Bingo ---
  createTicketBook(eventId: string, totalNumbers: number) {
    if (isMock()) {
      const slots = Array.from({ length: totalNumbers }, (_, i) => ({
        number: i + 1,
        state: 'available',
        buyerName: null as string | null,
      }))
      mockState.ticketBooks.set(eventId, slots)
      return Promise.resolve({
        eventId,
        totalNumbers,
        availableCount: totalNumbers,
        reservedCount: 0,
        paidCount: 0,
        slots,
      })
    }
    return request<{
      eventId: string
      totalNumbers: number
      availableCount: number
      reservedCount: number
      paidCount: number
      slots: { number: number; state: string; buyerName?: string | null }[]
    }>(`/v1/events/${encodeURIComponent(eventId)}/ticket-book`, {
      method: 'POST',
      body: JSON.stringify({ totalNumbers }),
    })
  },

  reserveTicketNumber(eventId: string, number: number, buyerName: string) {
    if (isMock()) {
      const slots = mockState.ticketBooks.get(eventId) ?? []
      const slot = slots.find((s) => s.number === number)
      if (slot) {
        slot.state = 'reserved'
        slot.buyerName = buyerName
      }
      return Promise.resolve({ number, state: 'reserved', buyerName })
    }
    return request<{ number: number; state: string; buyerName?: string | null }>(
      `/v1/events/${encodeURIComponent(eventId)}/ticket-book/${number}/reserve`,
      { method: 'POST', body: JSON.stringify({ buyerName }) },
    )
  },

  payTicketNumber(eventId: string, number: number, buyerName?: string) {
    if (isMock()) {
      const slots = mockState.ticketBooks.get(eventId) ?? []
      const slot = slots.find((s) => s.number === number)
      if (slot) {
        slot.state = 'paid'
        if (buyerName) slot.buyerName = buyerName
      }
      return Promise.resolve({ number, state: 'paid', buyerName: slot?.buyerName ?? buyerName })
    }
    return request<{ number: number; state: string; buyerName?: string | null }>(
      `/v1/events/${encodeURIComponent(eventId)}/ticket-book/${number}/pay`,
      { method: 'POST', body: JSON.stringify({ buyerName }) },
    )
  },

  callNextBingoBall(eventId: string) {
    if (isMock()) {
      const history = mockState.bingoBalls.get(eventId) ?? []
      const remaining = Array.from({ length: 75 }, (_, i) => i + 1).filter(
        (n) => !history.includes(n),
      )
      const next = remaining[Math.floor(Math.random() * remaining.length)] ?? 1
      history.push(next)
      mockState.bingoBalls.set(eventId, history)
      const letters = ['B', 'I', 'N', 'G', 'O']
      const letter = letters[Math.floor((next - 1) / 15)]
      const ball = { number: next, letter, label: `${letter}-${next}` }
      return Promise.resolve({
        ball,
        calledCount: history.length,
        remainingCount: 75 - history.length,
        history: history.map((n) => ({
          number: n,
          letter: letters[Math.floor((n - 1) / 15)],
          label: `${letters[Math.floor((n - 1) / 15)]}-${n}`,
        })),
      })
    }
    return request<{
      ball: { number: number; letter: string; label: string }
      calledCount: number
      remainingCount: number
      history: { number: number; letter: string; label: string }[]
    }>(`/v1/events/${encodeURIComponent(eventId)}/bingo/call`, { method: 'POST' })
  },

  generateBingoCards(eventId: string, count: number) {
    if (isMock()) {
      return Promise.resolve({ eventId, count, cards: [] })
    }
    return request<{
      eventId: string
      count: number
      cards: { code: string; grid: (number | null)[][] }[]
    }>(`/v1/events/${encodeURIComponent(eventId)}/bingo/cards`, {
      method: 'POST',
      body: JSON.stringify({ count }),
    })
  },

  // --- Verificación SHA-256, Bases Legales, Contingencia Offline y Patrocinadores ---
  getPoolFingerprint(eventId: string) {
    if (isMock()) {
      return Promise.resolve({
        eventId,
        participantCount: 25,
        totalTickets: 42,
        sha256: '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
        computedAt: new Date().toISOString(),
      })
    }
    return request<{
      eventId: string
      participantCount: number
      totalTickets: number
      sha256: string
      computedAt: string
    }>(`/v1/events/${encodeURIComponent(eventId)}/raffle/fingerprint`)
  },

  verifyPublicCode(code: string) {
    if (isMock()) {
      const cert = mockState.certs.get(code.toUpperCase()) ?? {
        verified: true,
        code: code.toUpperCase(),
        eventId: 'demo-event',
        prizeName: 'Gran Premio Oficial',
        winnerName: 'Ganador Verificado',
        drawnAt: new Date().toISOString(),
        poolSha256: '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
      }
      return Promise.resolve(cert)
    }
    return request<{
      verified: boolean
      code: string
      eventId: string
      prizeName: string
      winnerName: string
      drawnAt: string
      poolSha256: string
    }>(`/v1/public/raffles/verify/${encodeURIComponent(code.trim())}`)
  },

  generateTerms(
    eventId: string,
    body: {
      organizerName: string
      promotionName: string
      startDate: string
      endDate: string
      drawDate: string
      prizes: string[]
      minimumAge?: number
      contactEmail?: string
    },
  ) {
    if (isMock()) {
      return Promise.resolve({
        eventId,
        title: `Bases — ${body.promotionName}`,
        termsMarkdown: `# Bases y Condiciones — ${body.promotionName}\n\nOrganizador: ${body.organizerName}\nVigencia: ${body.startDate} a ${body.endDate}\nLey 172-13 aplicada.`,
        consentText: `Acepto las Bases de «${body.promotionName}» y el tratamiento de datos conforme a la Ley 172-13.`,
      })
    }
    return request<{ eventId: string; title: string; termsMarkdown: string; consentText: string }>(
      `/v1/events/${encodeURIComponent(eventId)}/raffle/terms/generate`,
      { method: 'POST', body: JSON.stringify(body) },
    )
  },

  exportOfflinePack(eventId: string) {
    if (isMock()) {
      return Promise.resolve({
        eventId,
        exportedAt: new Date().toISOString(),
        participantCount: 10,
        totalTickets: 15,
        poolSha256: '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
        participants: [],
      })
    }
    return request<{
      eventId: string
      exportedAt: string
      participantCount: number
      totalTickets: number
      poolSha256: string
      participants: unknown[]
    }>(`/v1/events/${encodeURIComponent(eventId)}/raffle/offline-pack`)
  },

  getSponsorReport(eventId: string) {
    if (isMock()) {
      return Promise.resolve({
        eventId,
        totalParticipants: 120,
        checkedInParticipants: 98,
        totalTickets: 210,
        totalPrizes: 5,
        drawnPrizes: 3,
        deliveredPrizes: 2,
      })
    }
    return request<{
      eventId: string
      totalParticipants: number
      checkedInParticipants: number
      totalTickets: number
      totalPrizes: number
      drawnPrizes: number
      deliveredPrizes: number
    }>(`/v1/events/${encodeURIComponent(eventId)}/raffle/sponsor-report`)
  },

  // --- #1 Antigüedad y KPI ---
  importTenureKpi(eventId: string, employees: TenureKpiEntry[], previewOnly = false) {
    if (isMock()) {
      const breakdown = employees.map((e) => ({
        fullName: e.fullName,
        yearsOfService: e.yearsOfService,
        finalTickets: Math.max(
          1,
          Math.round((e.yearsOfService >= 5 ? 4 : 2) * (e.kpiMultiplier ?? 1)),
        ),
      }))
      return Promise.resolve({
        previewOnly,
        imported: previewOnly ? 0 : employees.length,
        updated: 0,
        totalTickets: breakdown.reduce((a, b) => a + b.finalTickets, 0),
        breakdown,
      })
    }
    return request<{
      previewOnly: boolean
      imported?: number
      updated?: number
      totalTickets: number
      breakdown: { fullName: string; yearsOfService: number; finalTickets: number }[]
    }>(`/v1/events/${encodeURIComponent(eventId)}/raffle/modalities/tenure-kpi`, {
      method: 'POST',
      body: JSON.stringify({ employees, previewOnly }),
    })
  },

  // --- #2 Pasaporte de stands ---
  configurePassport(
    eventId: string,
    stations: { id: string; name: string }[],
    minStationsRequired: number,
  ) {
    if (isMock()) {
      mockState.passports.set(eventId, { stations, min: minStationsRequired, visited: new Set() })
      return Promise.resolve({ eventId, minStationsRequired, stations })
    }
    return request<{
      eventId: string
      minStationsRequired: number
      stations: { id: string; name: string }[]
    }>(`/v1/events/${encodeURIComponent(eventId)}/passport`, {
      method: 'PUT',
      body: JSON.stringify({
        stationIds: stations.map((s) => s.id),
        stations,
        minStationsRequired,
      }),
    })
  },

  getPassportPublic(eventId: string, email?: string) {
    if (isMock()) {
      const p = mockState.passports.get(eventId) ?? {
        stations: [
          { id: 'stand-1', name: 'Stand Principal' },
          { id: 'stand-2', name: 'Zona Innovación' },
          { id: 'stand-3', name: 'Patrocinador Oficial' },
        ],
        min: 2,
        visited: new Set<string>(),
      }
      // Igual que el servicio: hacia fuera va la posición, no el código del stand.
      return Promise.resolve({
        eventId,
        stations: p.stations.map((st, i) => ({ id: `p${i + 1}`, name: st.name })),
        visitedStationIds: publicKeys(p.stations, p.visited),
        visitedCount: p.visited.size,
        minStationsRequired: p.min,
        unlockedRaffle: p.visited.size >= p.min,
      })
    }
    const q = email ? `?email=${encodeURIComponent(email)}` : ''
    return request<{
      eventId: string
      stations: { id: string; name: string }[]
      visitedStationIds: string[]
      visitedCount: number
      minStationsRequired: number
      unlockedRaffle: boolean
    }>(`/v1/public/events/${encodeURIComponent(eventId)}/passport${q}`)
  },

  scanPassportStation(
    eventId: string,
    body: { fullName: string; email: string; stationId: string },
  ) {
    if (isMock()) {
      const p = mockState.passports.get(eventId) ?? {
        stations: [{ id: body.stationId, name: body.stationId }],
        min: 2,
        visited: new Set<string>(),
      }
      p.visited.add(body.stationId)
      mockState.passports.set(eventId, p)
      return Promise.resolve({
        visitedCount: p.visited.size,
        minStationsRequired: p.min,
        unlockedRaffle: p.visited.size >= p.min,
        visitedStationIds: publicKeys(p.stations, p.visited),
      })
    }
    return request<{
      visitedCount: number
      minStationsRequired: number
      unlockedRaffle: boolean
      visitedStationIds: string[]
    }>(`/v1/public/events/${encodeURIComponent(eventId)}/passport/scan`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  },

  // --- #3 Beneficios no monetarios (Perks) ---
  drawPerks(
    eventId: string,
    perks: (PerkDefinition & { alternates?: number })[],
    applicants: { key: string; fullName: string; branch?: string }[],
  ) {
    if (isMock()) {
      const winners = perks.slice(0, applicants.length).map((p, i) => ({
        perkId: p.id,
        perkName: p.name,
        winnerKey: applicants[i].key,
        winnerName: applicants[i].fullName,
        branch: applicants[i].branch,
        isAlternate: false,
      }))
      return Promise.resolve({
        eventId,
        primaryWinnersCount: winners.length,
        alternatesCount: 0,
        winners,
      })
    }
    return request<{
      eventId: string
      primaryWinnersCount: number
      alternatesCount: number
      winners: {
        perkId: string
        perkName: string
        winnerName: string
        branch?: string | null
        isAlternate: boolean
      }[]
    }>(`/v1/events/${encodeURIComponent(eventId)}/perks/draw`, {
      method: 'POST',
      body: JSON.stringify({ perks, applicants }),
    })
  },

  // --- #4 Trivia en vivo tipo Kahoot ---
  configureLiveTrivia(
    eventId: string,
    title: string,
    questions: {
      id: string
      prompt: string
      options: string[]
      correctOptionIndex: number
      timeLimitMs?: number
    }[],
  ) {
    if (isMock()) return Promise.resolve({ eventId, title, questionsCount: questions.length })
    return request<{ eventId: string; title: string; questionsCount: number }>(
      `/v1/events/${encodeURIComponent(eventId)}/speed-trivia/live`,
      { method: 'PUT', body: JSON.stringify({ title, questions }) },
    )
  },

  getLiveTriviaPublic(eventId: string) {
    if (isMock()) {
      return Promise.resolve({
        eventId,
        title: 'Trivia Rápida en Vivo',
        questions: [
          {
            id: 'q1',
            prompt: '¿Cuál es nuestra prioridad #1 este año?',
            options: ['Innovación', 'Servicio al cliente', 'Expansión'],
            timeLimitMs: 20000,
          },
        ],
      })
    }
    return request<{
      eventId: string
      title: string
      questions: { id: string; prompt: string; options: string[]; timeLimitMs: number }[]
    }>(`/v1/public/events/${encodeURIComponent(eventId)}/speed-trivia/live`)
  },

  submitLiveTriviaPublic(
    eventId: string,
    body: {
      fullName: string
      email: string
      answers: { questionId: string; chosenIndex: number; elapsedMs: number }[]
    },
  ) {
    if (isMock())
      return Promise.resolve({
        correctCount: body.answers.length,
        maxStreak: body.answers.length,
        points: 950,
        ticketsEarned: 2,
      })
    return request<{
      correctCount: number
      maxStreak: number
      points: number
      ticketsEarned: number
    }>(`/v1/public/events/${encodeURIComponent(eventId)}/speed-trivia/answer`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  },

  // --- #5 Álbum coleccionable ---
  configureAlbum(eventId: string, detailedPieces: { id: string; label: string }[]) {
    if (isMock()) {
      mockState.albums.set(eventId, { pieces: detailedPieces, collected: new Set() })
      return Promise.resolve({ eventId, totalPieces: detailedPieces.length })
    }
    return request<{ eventId: string; totalPieces: number }>(
      `/v1/events/${encodeURIComponent(eventId)}/album`,
      {
        method: 'PUT',
        body: JSON.stringify({ pieces: detailedPieces.map((p) => p.id), detailedPieces }),
      },
    )
  },

  getAlbumPublic(eventId: string, email?: string) {
    if (isMock()) {
      const a = mockState.albums.get(eventId) ?? {
        pieces: [
          { id: 'P1', label: 'Pieza Oro' },
          { id: 'P2', label: 'Pieza Plata' },
          { id: 'P3', label: 'Pieza Bronce' },
          { id: 'P4', label: 'Pieza Diamante' },
        ],
        collected: new Set<string>(),
      }
      const collectedIds = Array.from(a.collected)
      return Promise.resolve({
        eventId,
        pieces: a.pieces,
        collectedIds,
        collectedCount: collectedIds.length,
        totalPieces: a.pieces.length,
        progressPercent: Math.round((collectedIds.length * 100) / Math.max(1, a.pieces.length)),
        completed: collectedIds.length === a.pieces.length,
      })
    }
    const q = email ? `?email=${encodeURIComponent(email)}` : ''
    return request<{
      eventId: string
      pieces: { id: string; label: string }[]
      collectedIds: string[]
      collectedCount: number
      totalPieces: number
      progressPercent: number
      completed: boolean
    }>(`/v1/public/events/${encodeURIComponent(eventId)}/album${q}`)
  },

  claimAlbumPiece(eventId: string, body: { fullName: string; email: string; pieceId: string }) {
    if (isMock()) {
      const a = mockState.albums.get(eventId) ?? {
        pieces: [{ id: body.pieceId, label: body.pieceId }],
        collected: new Set<string>(),
      }
      a.collected.add(body.pieceId)
      mockState.albums.set(eventId, a)
      return Promise.resolve({
        collectedCount: a.collected.size,
        totalPieces: a.pieces.length,
        completed: a.collected.size === a.pieces.length,
        collectedIds: Array.from(a.collected),
        progressPercent: Math.round((a.collected.size * 100) / Math.max(1, a.pieces.length)),
      })
    }
    return request<{
      collectedCount: number
      totalPieces: number
      completed: boolean
      collectedIds: string[]
      progressPercent: number
    }>(`/v1/public/events/${encodeURIComponent(eventId)}/album/claim`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  },

  // --- #6 Pozo acumulado (Jackpot) ---
  configureJackpot(eventId: string, baseAmount: number, currency = 'DOP') {
    if (isMock()) {
      mockState.jackpots.set(eventId, { baseAmount, currentAmount: baseAmount, currency })
      return Promise.resolve({ eventId, baseAmount, currentAmount: baseAmount, currency })
    }
    return request<{
      eventId: string
      baseAmount: number
      currentAmount: number
      currency: string
    }>(`/v1/events/${encodeURIComponent(eventId)}/raffle/jackpot`, {
      method: 'PUT',
      body: JSON.stringify({ baseAmount, currency }),
    })
  },

  rolloverJackpot(eventId: string, unclaimedAmount: number, reason: string) {
    if (isMock()) {
      const j = mockState.jackpots.get(eventId) ?? {
        baseAmount: 0,
        currentAmount: 0,
        currency: 'DOP',
      }
      j.currentAmount += unclaimedAmount
      mockState.jackpots.set(eventId, j)
      return Promise.resolve({ eventId, currentAmount: j.currentAmount, currency: j.currency })
    }
    return request<{ eventId: string; currentAmount: number; currency: string }>(
      `/v1/events/${encodeURIComponent(eventId)}/raffle/jackpot/rollover`,
      { method: 'POST', body: JSON.stringify({ unclaimedAmount, reason }) },
    )
  },

  // --- #7 Códigos PIN bajo tapa ---
  mintPromoPins(eventId: string, count: number, prefix?: string) {
    if (isMock()) {
      const pins = Array.from(
        { length: count },
        (_, i) => `${prefix ? `${prefix}-` : ''}K7M${i}-P9X2`,
      )
      mockState.pins.set(eventId, pins)
      return Promise.resolve({
        eventId,
        count,
        pins,
        stats: {
          totalMinted: count,
          redeemedCount: 0,
          remainingCount: count,
          redemptionRatePercent: 0,
        },
      })
    }
    return request<{
      eventId: string
      count: number
      pins: string[]
      stats: {
        totalMinted: number
        redeemedCount: number
        remainingCount: number
        redemptionRatePercent: number
      }
    }>(`/v1/events/${encodeURIComponent(eventId)}/promo-pins/mint`, {
      method: 'POST',
      body: JSON.stringify({ count, prefix }),
    })
  },

  redeemPromoPin(eventId: string, body: { pin: string; fullName: string; email: string }) {
    if (isMock()) return Promise.resolve({ redeemed: true, totalTickets: 2 })
    return request<{ redeemed: boolean; totalTickets: number }>(
      `/v1/public/events/${encodeURIComponent(eventId)}/promo-pins/redeem`,
      { method: 'POST', body: JSON.stringify(body) },
    )
  },

  // --- #8 Multiplicadores BIN / SKU ---
  saveMultiplierRule(
    eventId: string,
    body: {
      unitAmount: number
      alliedCardBins: string[]
      alliedCardMultiplier: number
      sponsorSkus: string[]
      sponsorSkuBonusTickets: number
      maxTicketsPerPurchase: number
    },
  ) {
    if (isMock()) return Promise.resolve(body)
    return request(`/v1/events/${encodeURIComponent(eventId)}/raffle/purchase-multiplier-rule`, {
      method: 'PUT',
      body: JSON.stringify(body),
    })
  },

  // --- #9 Encuesta NPS Survey-to-Win ---
  getNpsConfigPublic(eventId: string) {
    if (isMock()) {
      return Promise.resolve({
        eventId,
        questionPrompt: '¿Qué tan probable es que nos recomiendes a un amigo o colega?',
      })
    }
    return request<{ eventId: string; questionPrompt: string }>(
      `/v1/public/events/${encodeURIComponent(eventId)}/survey-config`,
    )
  },

  configureNpsSurvey(eventId: string, questionPrompt: string) {
    if (isMock()) return Promise.resolve({ eventId, questionPrompt })
    return request<{ eventId: string; questionPrompt: string }>(
      `/v1/events/${encodeURIComponent(eventId)}/survey-config`,
      {
        method: 'PUT',
        body: JSON.stringify({ questionPrompt }),
      },
    )
  },

  submitNpsSurvey(
    eventId: string,
    body: { fullName: string; email: string; score: number; comment?: string },
  ) {
    if (isMock()) return Promise.resolve({ enrolled: true })
    return request<{ enrolled: boolean }>(
      `/v1/public/events/${encodeURIComponent(eventId)}/survey-entry`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
    )
  },

  getNpsSummary(eventId: string) {
    if (isMock()) {
      return Promise.resolve({
        questionPrompt: '¿Qué tan probable es que nos recomiendes?',
        totalResponses: 14,
        promoters: 11,
        passives: 2,
        detractors: 1,
        npsScore: 71,
        averageScore: 9.1,
        recentComments: [],
      })
    }
    return request<{
      questionPrompt: string
      totalResponses: number
      promoters: number
      passives: number
      detractors: number
      npsScore: number
      averageScore: number
      recentComments: { author: string; score: number; comment: string }[]
    }>(`/v1/events/${encodeURIComponent(eventId)}/survey-entry/summary`)
  },

  // --- #10 Quiniela / Pick'em ---
  configurePickEm(
    eventId: string,
    title: string,
    matches: { id: string; label: string; options: string[]; points: number }[],
  ) {
    if (isMock()) return Promise.resolve({ eventId, title, matchesCount: matches.length })
    return request<{ eventId: string; title: string; matchesCount: number }>(
      `/v1/events/${encodeURIComponent(eventId)}/pickem/fixtures`,
      { method: 'PUT', body: JSON.stringify({ title, matches }) },
    )
  },

  getPickEmPublic(eventId: string) {
    if (isMock()) {
      return Promise.resolve({
        eventId,
        title: 'Quiniela Oficial',
        matches: [
          { id: 'M1', label: 'Juego 1 — Final', options: ['Equipo A', 'Equipo B'], points: 3 },
        ],
      })
    }
    return request<{
      eventId: string
      title: string
      matches: { id: string; label: string; options: string[]; points: number }[]
    }>(`/v1/public/events/${encodeURIComponent(eventId)}/pickem/fixtures`)
  },

  submitPickEmPublic(
    eventId: string,
    body: { fullName: string; email: string; picks: Record<string, string> },
  ) {
    if (isMock())
      return Promise.resolve({ saved: true, picksSaved: Object.keys(body.picks).length })
    return request<{ saved: boolean; picksSaved: number }>(
      `/v1/public/events/${encodeURIComponent(eventId)}/pickem/predict`,
      { method: 'POST', body: JSON.stringify(body) },
    )
  },

  // --- #11 Geofence Check-in ---
  configureGeofence(
    eventId: string,
    body: { latitude: number; longitude: number; radiusMeters: number; venueName?: string },
  ) {
    if (isMock()) return Promise.resolve({ eventId, ...body })
    return request<{
      eventId: string
      latitude: number
      longitude: number
      radiusMeters: number
      venueName?: string
    }>(`/v1/events/${encodeURIComponent(eventId)}/geofence`, {
      method: 'PUT',
      body: JSON.stringify(body),
    })
  },

  getGeofenceRotatingToken(eventId: string) {
    if (isMock())
      return Promise.resolve({ eventId, rotatingToken: 'a1b2c3d4e5f60718', expiresInSeconds: 25 })
    return request<{ eventId: string; rotatingToken: string; expiresInSeconds: number }>(
      `/v1/events/${encodeURIComponent(eventId)}/geofence/token`,
    )
  },

  geofenceCheckInPublic(
    eventId: string,
    body: {
      fullName: string
      email: string
      latitude: number
      longitude: number
      rotatingToken: string
    },
  ) {
    if (isMock()) return Promise.resolve({ checkedIn: true })
    return request<{ checkedIn: boolean }>(
      `/v1/public/events/${encodeURIComponent(eventId)}/geofence/check-in`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
    )
  },

  // --- #12 Fuerza de ventas (Sell-out) ---
  recordSellOutSale(
    eventId: string,
    body: {
      sellerCode: string
      sellerName: string
      zone: string
      unitsSold: number
      unitsPerTicket?: number
      milestoneEveryUnits?: number
    },
  ) {
    if (isMock()) {
      return Promise.resolve({
        sellerCode: body.sellerCode,
        sellerName: body.sellerName,
        zone: body.zone,
        unitsSold: body.unitsSold,
        milestoneBonusTickets: 0,
        ticketsEarned: Math.max(1, Math.floor(body.unitsSold / (body.unitsPerTicket ?? 1))),
      })
    }
    return request<SellerRankItem & { milestoneBonusTickets?: number }>(
      `/v1/events/${encodeURIComponent(eventId)}/sellout/sales`,
      { method: 'POST', body: JSON.stringify(body) },
    )
  },

  getSellOutLeaderboard(eventId: string) {
    if (isMock())
      return Promise.resolve({
        ranking: [] as SellerRankItem[],
        zones: [] as {
          zone: string
          activeSellers: number
          totalUnitsSold: number
          topSellerName: string
        }[],
      })
    return request<{
      ranking: SellerRankItem[]
      zones: {
        zone: string
        activeSellers: number
        totalUnitsSold: number
        topSellerName: string
      }[]
    }>(`/v1/events/${encodeURIComponent(eventId)}/sellout/leaderboard`)
  },

  // --- #13 Subasta silenciosa con boletos (Raffle Basket) ---
  configureBaskets(eventId: string, baskets: { id: string; name: string; description?: string }[]) {
    if (isMock()) {
      const urns = baskets.map((b) => ({
        ...b,
        totalTicketsInUrn: 0,
        participantsCount: 0,
        winner: null,
      }))
      mockState.baskets.set(eventId, urns)
      return Promise.resolve({ eventId, urns })
    }
    return request<{
      eventId: string
      urns: {
        id: string
        name: string
        description?: string | null
        totalTicketsInUrn: number
        participantsCount: number
        winner?: BasketWinner | null
      }[]
    }>(`/v1/events/${encodeURIComponent(eventId)}/baskets`, {
      method: 'PUT',
      body: JSON.stringify({ baskets }),
    })
  },

  getBasketsPublic(eventId: string, lookup?: string) {
    if (isMock()) {
      const urns = mockState.baskets.get(eventId) ?? [
        {
          id: 'urna-1',
          name: 'Gran Premio 1',
          description: 'Urna principal',
          totalTicketsInUrn: 12,
          participantsCount: 4,
          winner: null,
        },
        {
          id: 'urna-2',
          name: 'Fin de Semana Resort',
          description: '2 personas todo incluido',
          totalTicketsInUrn: 8,
          participantsCount: 3,
          winner: null,
        },
      ]
      return Promise.resolve({
        eventId,
        urns,
        participantName: lookup ? 'Participante Verificado' : null,
        availableTickets: lookup ? 5 : null,
        myAllocations: {} as Record<string, number>,
      })
    }
    const q = lookup ? `?lookup=${encodeURIComponent(lookup)}` : ''
    return request<{
      eventId: string
      urns: {
        id: string
        name: string
        description?: string | null
        totalTicketsInUrn: number
        participantsCount: number
        winner?: BasketWinner | null
      }[]
      participantName?: string | null
      availableTickets?: number | null
      myAllocations?: Record<string, number> | null
    }>(`/v1/public/events/${encodeURIComponent(eventId)}/baskets${q}`)
  },

  allocateBasketsPublic(
    eventId: string,
    lookupCodeOrEmail: string,
    allocations: BasketAllocation[],
  ) {
    if (isMock()) return Promise.resolve({ allocated: true, availableTickets: 5 })
    return request<{ allocated: boolean; availableTickets: number }>(
      `/v1/public/events/${encodeURIComponent(eventId)}/baskets/allocate`,
      { method: 'POST', body: JSON.stringify({ lookupCodeOrEmail, allocations }) },
    )
  },

  drawBasketWinner(eventId: string, basketId: string) {
    if (isMock()) {
      return Promise.resolve({
        basketId,
        basketName: basketId,
        winnerKey: 'demo',
        winnerName: 'Ganador de Urna',
        ticketsInBasket: 3,
        totalBasketTickets: 12,
      })
    }
    return request<BasketWinner>(
      `/v1/events/${encodeURIComponent(eventId)}/baskets/${encodeURIComponent(basketId)}/draw`,
      { method: 'POST' },
    )
  },
}
