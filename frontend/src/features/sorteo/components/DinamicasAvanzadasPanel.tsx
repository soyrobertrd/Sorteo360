import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { dinamicasApi } from '@/api/dinamicasApi'
import type { TenureKpiEntry } from '@/api/types'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ErrorNote } from '@/components/ui/Feedback'
import { Field, TextArea, TextInput } from '@/components/ui/Field'
import { Tabs } from '@/components/ui/Tabs'

type Categoria = 'corporativo' | 'retail' | 'engagement' | 'b2b' | 'auditoria'

export function DinamicasAvanzadasPanel({
  eventId,
  canEdit,
}: {
  eventId: string
  canEdit: boolean
}) {
  const queryClient = useQueryClient()
  const [cat, setCat] = useState<Categoria>('corporativo')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [copiedLink, setCopiedLink] = useState(false)

  // Estados de formularios por modalidad
  // #1 Antigüedad & KPI
  const [tenureCsv, setTenureCsv] = useState(
    'Ana Pérez, ana@empresa.com, EMP-01, Finanzas, 6, 1.5, si\nLuis Gómez, luis@empresa.com, EMP-02, Tecnología, 2, 1.0, si',
  )
  // #2 Pasaporte de stands
  const [stationsText, setStationsText] = useState(() =>
    // Códigos al azar: "stand-1" se adivina sin visitar el stand.
    ['Stand Principal', 'Zona Innovación', 'Patrocinador Oro']
      .map((name) => `${crypto.randomUUID().slice(0, 6).toUpperCase()}: ${name}`)
      .join('\n'),
  )
  const [minStations, setMinStations] = useState('2')
  // #3 Beneficios no monetarios (Perks)
  const [perksText, setPerksText] = useState(
    'parqueo-vip | Parqueo VIP Mensual | 2 | SDQ\ndia-libre | Día Libre Extra | 3 |',
  )
  const [applicantsText, setApplicantsText] = useState(
    'Ana Pérez | SDQ\nLuis Gómez | SDQ\nMaría Cruz | STI',
  )
  const [perksResult, setPerksResult] = useState<
    { perkName: string; winnerName: string; isAlternate: boolean }[]
  >([])
  // #4 Trivia rápida Kahoot & #15 Angelito
  const [liveTriviaTitle, setLiveTriviaTitle] = useState('Trivia Corporativa en Vivo')
  const [liveTriviaPrompt, setLiveTriviaPrompt] = useState('¿Cuál es nuestro valor principal?')
  const [liveTriviaOpts, setLiveTriviaOpts] = useState(
    'Integridad\nInnovación\nExcelencia\nColaboración',
  )
  const [liveTriviaCorrect, setLiveTriviaCorrect] = useState('0')
  const [santaTitle, setSantaTitle] = useState('Angelito Corporativo')
  const [santaBudget, setSantaBudget] = useState('RD$1,500')
  const [santaList, setSantaList] = useState(
    'Ana Pérez | ana@empresa.com | Libro o café\nLuis Gómez | luis@empresa.com | Audífonos\nMaría Cruz | maria@empresa.com | Termo térmico',
  )
  const [santaLinks, setSantaLinks] = useState<{ giverName: string; revealPath: string }[]>([])

  // #5 Álbum, #6 Jackpot, #7 PINs, #8 Multiplicadores BIN/SKU
  const [albumText, setAlbumText] = useState(
    'P1: Pieza Oro\nP2: Pieza Plata\nP3: Pieza Bronce\nP4: Pieza Diamante',
  )
  const [jackpotBase, setJackpotBase] = useState('50000')
  const [jackpotRollover, setJackpotRollover] = useState('25000')
  const [jackpotCurrent, setJackpotCurrent] = useState<string | null>(null)
  const [pinCount, setPinCount] = useState('20')
  const [pinPrefix, setPinPrefix] = useState('VER27')
  const [mintedPins, setMintedPins] = useState<string[]>([])
  const [unitAmount, setUnitAmount] = useState('1000')
  const [alliedBins, setAlliedBins] = useState('459412, 531245')
  const [binMult, setBinMult] = useState('2')
  const [sponsorSkus, setSponsorSkus] = useState('SKU-PATROCINADOR-1, SKU-CAFE')

  // #9 NPS, #10 Quiniela, #11 Geocerca, S11 Multi-red
  const [npsSummary, setNpsSummary] = useState<{
    totalResponses: number
    npsScore: number
    averageScore: number
  } | null>(null)
  const [pickemTitle, setPickemTitle] = useState('Quiniela Oficial')
  const [pickemMatches, setPickemMatches] = useState(
    'M1 | Final Juego 1 | Tigres, Águilas | 3\nM2 | Final Juego 2 | Tigres, Águilas | 3',
  )
  const [geoLat, setGeoLat] = useState('18.4861')
  const [geoLng, setGeoLng] = useState('-69.9312')
  const [geoRadius, setGeoRadius] = useState('250')
  const [geoToken, setGeoToken] = useState<string | null>(null)
  const [socialLines, setSocialLines] = useState(
    'instagram | @ana_rd | Participando #Sorteo360 @amigo1 @amigo2\nyoutube | @luis_yt | Excelente sorteo #Sorteo360 @amigo1 @amigo2',
  )
  const [socialKeyword, setSocialKeyword] = useState('#Sorteo360')

  // #12 Fuerza de ventas, #13 Subasta Urnas, S16 Talonario y Bingo
  const [sellerCode, setSellerCode] = useState('VEND-01')
  const [sellerName, setSellerName] = useState('Carlos Méndez')
  const [sellerZone, setSellerZone] = useState('Zona Norte')
  const [sellerUnits, setSellerUnits] = useState('15')
  const [basketsText, setBasketsText] = useState(
    'urna-carro | Vehículo 0 km | Gran urna principal\nurna-viaje | Fin de Semana Resort | Todo incluido para 2\nurna-tech | MacBook Pro | Edición corporativa',
  )
  const [basketIdToDraw, setBasketIdToDraw] = useState('urna-carro')
  const [basketWinner, setBasketWinner] = useState<string | null>(null)
  const [bingoBall, setBingoBall] = useState<string | null>(null)
  const [bingoHistory, setBingoHistory] = useState<string[]>([])
  const [ticketBookSize, setTicketBookSize] = useState('100')
  const [ticketBookSlots, setTicketBookSlots] = useState<
    { number: number; state: string; buyerName?: string | null }[]
  >([])

  // Auditoría: Huella SHA-256, Bases Legales, Contingencia Offline y Patrocinadores
  const [sha256Info, setSha256Info] = useState<{
    sha256: string
    participantCount: number
    totalTickets: number
  } | null>(null)
  const [termsOrg, setTermsOrg] = useState('Organizador Oficial')
  const [termsPromo, setTermsPromo] = useState('Gran Sorteo 2027')
  const [termsOutput, setTermsOutput] = useState<string | null>(null)
  const [sponsorStats, setSponsorStats] = useState<{
    totalParticipants: number
    checkedInParticipants: number
    totalTickets: number
    drawnPrizes: number
  } | null>(null)
  const [npsPrompt, setNpsPrompt] = useState(
    '¿Qué tan probable es que nos recomiendes a un amigo o colega?',
  )

  const publicPortalUrl = `${window.location.origin}/dinamicas/${eventId}`

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await fn()
      await queryClient.invalidateQueries({ queryKey: ['raffle-participants', eventId] })
      await queryClient.invalidateQueries({ queryKey: ['raffle', eventId] })
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-5">
      {/* Barra superior con enlace al portal público interactivo */}
      <Card className="flex flex-wrap items-center justify-between gap-3 border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-card">
        <div>
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
            Portal público de dinámicas para participantes
          </h3>
          <p className="text-xs text-slate-500 break-all">
            Pasaporte QR, Trivia en vivo, Álbum, Canje PIN, Encuesta NPS, Quiniela, Geocerca y
            Subasta de boletos:{' '}
            <a
              href={publicPortalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-brand underline"
            >
              {publicPortalUrl}
            </a>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={async () => {
              await navigator.clipboard.writeText(publicPortalUrl).catch(() => {})
              setCopiedLink(true)
              window.setTimeout(() => setCopiedLink(false), 2000)
            }}
          >
            {copiedLink ? 'Enlace copiado' : 'Copiar enlace público'}
          </Button>
          <a
            href="/verificar"
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
          >
            Verificador público SHA-256
          </a>
        </div>
      </Card>

      <Tabs
        value={cat}
        onChange={setCat}
        variant="segmented"
        items={[
          { key: 'corporativo', label: 'Corporativo y RR. HH.' },
          { key: 'retail', label: 'Banca y Retail' },
          { key: 'engagement', label: 'Redes, NPS y Geocerca' },
          { key: 'b2b', label: 'Ventas, Subasta y Bingo' },
          { key: 'auditoria', label: 'SHA-256, Legal y Offline' },
        ]}
      />

      {error != null && <ErrorNote error={error} />}
      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900">
          {notice}
        </div>
      )}

      {cat === 'corporativo' && (
        <div className="grid gap-5 lg:grid-cols-2">
          {/* #1 Antigüedad y desempeño */}
          <Card className="space-y-3 border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-card">
            <h4 className="text-sm font-bold">1. Ponderación por antigüedad y KPI</h4>
            <p className="text-xs text-slate-500">
              Formato por línea:{' '}
              <code>Nombre, correo, código, depto, años, multiplicadorKPI, compliance(si/no)</code>
            </p>
            <TextArea
              rows={4}
              value={tenureCsv}
              onChange={(e) => setTenureCsv(e.target.value)}
              disabled={!canEdit}
            />
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    const parsed = parseTenureLines(tenureCsv)
                    const res = await dinamicasApi.importTenureKpi(eventId, parsed, true)
                    setNotice(
                      `Simulación: ${parsed.length} empleados generarían ${res.totalTickets} boletos ponderados.`,
                    )
                  })
                }
              >
                Simular boletos
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={!canEdit || busy}
                onClick={() =>
                  run(async () => {
                    const parsed = parseTenureLines(tenureCsv)
                    const res = await dinamicasApi.importTenureKpi(eventId, parsed, false)
                    setNotice(
                      `Importados al padrón con ${res.totalTickets} boletos ponderados por antigüedad/KPI.`,
                    )
                  })
                }
              >
                Aplicar al padrón
              </Button>
            </div>
          </Card>

          {/* #2 Pasaporte de stands */}
          <Card className="space-y-3 border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-card">
            <h4 className="text-sm font-bold">2. Pasaporte de stands (Scavenger Hunt)</h4>
            <Field label="Estaciones (código: Nombre). Pon cada código solo en su stand.">
              <TextArea
                rows={3}
                value={stationsText}
                onChange={(e) => setStationsText(e.target.value)}
                disabled={!canEdit}
              />
            </Field>
            <Field label="Mínimo de estaciones para entrar al sorteo">
              <TextInput
                type="number"
                min={1}
                value={minStations}
                onChange={(e) => setMinStations(e.target.value)}
                disabled={!canEdit}
              />
            </Field>
            <Button
              type="button"
              size="sm"
              disabled={!canEdit || busy}
              onClick={() =>
                run(async () => {
                  const stations = stationsText
                    .split('\n')
                    .map((l) => l.trim())
                    .filter(Boolean)
                    .map((l) => {
                      const [id, ...rest] = l.split(':')
                      return { id: id.trim(), name: rest.join(':').trim() || id.trim() }
                    })
                  const res = await dinamicasApi.configurePassport(
                    eventId,
                    stations,
                    Number(minStations) || 1,
                  )
                  setNotice(
                    `Pasaporte activo con ${res.stations.length} stands (mínimo ${res.minStationsRequired} para entrar al sorteo).`,
                  )
                })
              }
            >
              Activar pasaporte
            </Button>
          </Card>

          {/* #3 Beneficios no monetarios (Perks) */}
          <Card className="space-y-3 border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-card">
            <h4 className="text-sm font-bold">3. Sorteo de beneficios no monetarios (Perks)</h4>
            <Field label="Beneficios (id | Nombre | Cupo | Sede opcional)">
              <TextArea
                rows={2}
                disabled={!canEdit}
                value={perksText}
                onChange={(e) => setPerksText(e.target.value)}
              />
            </Field>
            <Field label="Postulantes (Nombre | Sede)">
              <TextArea
                rows={3}
                disabled={!canEdit}
                value={applicantsText}
                onChange={(e) => setApplicantsText(e.target.value)}
              />
            </Field>
            <Button
              type="button"
              size="sm"
              disabled={!canEdit || busy}
              onClick={() =>
                run(async () => {
                  const perks = perksText
                    .split('\n')
                    .map((l) => l.split('|').map((s) => s.trim()))
                    .filter((p) => p.length >= 3)
                    .map(([id, name, quota, branch]) => ({
                      id,
                      name,
                      quota: Number(quota) || 1,
                      branch: branch || null,
                      alternates: 1,
                    }))
                  const applicants = applicantsText
                    .split('\n')
                    .map((l) => l.split('|').map((s) => s.trim()))
                    .filter((a) => a[0])
                    .map(([fullName, branch], i) => ({
                      key: `emp-${i}`,
                      fullName,
                      branch: branch || undefined,
                    }))
                  const res = await dinamicasApi.drawPerks(eventId, perks, applicants)
                  setPerksResult(res.winners)
                  setNotice(
                    `Beneficios sorteados: ${res.primaryWinnersCount} titulares y ${res.alternatesCount} suplentes.`,
                  )
                })
              }
            >
              Sortear beneficios por sede
            </Button>
            {perksResult.length > 0 && (
              <ul className="space-y-1 rounded-lg bg-slate-50 p-2.5 text-xs dark:bg-slate-900">
                {perksResult.map((w, i) => (
                  <li key={i}>
                    <strong>{w.perkName}:</strong> {w.winnerName}{' '}
                    {w.isAlternate ? '(Suplente)' : ''}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {/* #4 Trivia rápida en vivo & S15 Angelito */}
          <Card className="space-y-3 border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-card">
            <h4 className="text-sm font-bold">4. Trivia rápida en vivo (tipo Kahoot) y Angelito</h4>
            <div className="grid gap-2 sm:grid-cols-2">
              <Field label="Título de trivia">
                <TextInput
                  disabled={!canEdit}
                  value={liveTriviaTitle}
                  onChange={(e) => setLiveTriviaTitle(e.target.value)}
                />
              </Field>
              <Field label="Índice opción correcta (0-3)">
                <TextInput
                  type="number"
                  min={0}
                  max={3}
                  disabled={!canEdit}
                  value={liveTriviaCorrect}
                  onChange={(e) => setLiveTriviaCorrect(e.target.value)}
                />
              </Field>
            </div>
            <Field label="Pregunta">
              <TextInput
                disabled={!canEdit}
                value={liveTriviaPrompt}
                onChange={(e) => setLiveTriviaPrompt(e.target.value)}
              />
            </Field>
            <Field label="Opciones (una por línea)">
              <TextArea
                rows={3}
                disabled={!canEdit}
                value={liveTriviaOpts}
                onChange={(e) => setLiveTriviaOpts(e.target.value)}
              />
            </Field>
            <Button
              type="button"
              size="sm"
              disabled={!canEdit || busy}
              onClick={() =>
                run(async () => {
                  const options = liveTriviaOpts
                    .split('\n')
                    .map((s) => s.trim())
                    .filter(Boolean)
                  await dinamicasApi.configureLiveTrivia(eventId, liveTriviaTitle, [
                    {
                      id: 'q1',
                      prompt: liveTriviaPrompt,
                      options,
                      correctOptionIndex: Number(liveTriviaCorrect) || 0,
                      timeLimitMs: 20000,
                    },
                  ])
                  setNotice('Trivia en vivo publicada en el portal de participantes.')
                })
              }
            >
              Publicar trivia en vivo
            </Button>

            <hr className="border-slate-100 dark:border-slate-800" />
            <div className="grid gap-2 sm:grid-cols-2">
              <Field label="Angelito corporativo">
                <TextInput value={santaTitle} onChange={(e) => setSantaTitle(e.target.value)} />
              </Field>
              <Field label="Monto sugerido">
                <TextInput value={santaBudget} onChange={(e) => setSantaBudget(e.target.value)} />
              </Field>
            </div>
            <Field label="Participantes (Nombre | correo | deseos)">
              <TextArea rows={3} value={santaList} onChange={(e) => setSantaList(e.target.value)} />
            </Field>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!canEdit || busy}
              onClick={() =>
                run(async () => {
                  const participants = santaList
                    .split('\n')
                    .map((l) => l.split('|').map((s) => s.trim()))
                    .filter((a) => a[0])
                    .map(([name, email, wishlist]) => ({ name, email, wishlist }))
                  const res = await dinamicasApi.createSecretSanta(eventId, {
                    title: santaTitle,
                    budget: santaBudget,
                    participants,
                  })
                  setSantaLinks(res.links)
                  setNotice(
                    `Angelito generado con ${res.links.length} enlaces privados en servidor.`,
                  )
                })
              }
            >
              Generar enlaces privados de Angelito
            </Button>
            {santaLinks.length > 0 && (
              <ul className="space-y-1 rounded-lg bg-slate-50 p-2.5 text-xs dark:bg-slate-900">
                {santaLinks.map((l) => (
                  <li key={l.revealPath} className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{l.giverName}</span>
                    <a
                      href={l.revealPath}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-brand underline"
                    >
                      {l.revealPath}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      {cat === 'retail' && (
        <div className="grid gap-5 lg:grid-cols-2">
          {/* #5 Álbum coleccionable */}
          <Card className="space-y-3 border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-card">
            <h4 className="text-sm font-bold">5. Álbum coleccionable / Misiones</h4>
            <Field label="Piezas del álbum (ID: Nombre)">
              <TextArea rows={4} value={albumText} onChange={(e) => setAlbumText(e.target.value)} />
            </Field>
            <Button
              type="button"
              size="sm"
              disabled={!canEdit || busy}
              onClick={() =>
                run(async () => {
                  const pieces = albumText
                    .split('\n')
                    .map((l) => l.trim())
                    .filter(Boolean)
                    .map((l) => {
                      const [id, ...rest] = l.split(':')
                      return { id: id.trim(), label: rest.join(':').trim() || id.trim() }
                    })
                  const res = await dinamicasApi.configureAlbum(eventId, pieces)
                  setNotice(`Álbum configurado con ${res.totalPieces} piezas coleccionables.`)
                })
              }
            >
              Guardar álbum coleccionable
            </Button>
          </Card>

          {/* #6 Pozo acumulado (Jackpot) */}
          <Card className="space-y-3 border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-card">
            <h4 className="text-sm font-bold">6. Pozo acumulado (Jackpot / Rollover)</h4>
            <div className="grid gap-2 sm:grid-cols-2">
              <Field label="Pozo base (RD$)">
                <TextInput
                  type="number"
                  value={jackpotBase}
                  onChange={(e) => setJackpotBase(e.target.value)}
                />
              </Field>
              <Field label="Acumular por ausencia (RD$)">
                <TextInput
                  type="number"
                  value={jackpotRollover}
                  onChange={(e) => setJackpotRollover(e.target.value)}
                />
              </Field>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!canEdit || busy}
                onClick={() =>
                  run(async () => {
                    const res = await dinamicasApi.configureJackpot(
                      eventId,
                      Number(jackpotBase) || 0,
                    )
                    setJackpotCurrent(
                      `${res.currency} ${res.currentAmount.toLocaleString('es-DO')}`,
                    )
                    setNotice('Pozo base inicializado.')
                  })
                }
              >
                Iniciar pozo
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    const res = await dinamicasApi.rolloverJackpot(
                      eventId,
                      Number(jackpotRollover) || 0,
                      'Premio vacante / rollover',
                    )
                    setJackpotCurrent(
                      `${res.currency} ${res.currentAmount.toLocaleString('es-DO')}`,
                    )
                    setNotice(
                      `Pozo acumulado actualizado a ${res.currency} ${res.currentAmount.toLocaleString('es-DO')}.`,
                    )
                  })
                }
              >
                Acumular al siguiente sorteo
              </Button>
            </div>
            {jackpotCurrent && (
              <p className="text-lg font-black text-brand">Pozo actual: {jackpotCurrent}</p>
            )}
          </Card>

          {/* #7 Códigos únicos bajo tapa (Promo PINs) */}
          <Card className="space-y-3 border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-card">
            <h4 className="text-sm font-bold">7. Códigos PIN preimpresos bajo tapa / empaque</h4>
            <div className="grid gap-2 sm:grid-cols-2">
              <Field label="Cantidad a emitir">
                <TextInput
                  type="number"
                  min={1}
                  max={5000}
                  value={pinCount}
                  onChange={(e) => setPinCount(e.target.value)}
                />
              </Field>
              <Field label="Prefijo de lote">
                <TextInput value={pinPrefix} onChange={(e) => setPinPrefix(e.target.value)} />
              </Field>
            </div>
            <Button
              type="button"
              size="sm"
              disabled={!canEdit || busy}
              onClick={() =>
                run(async () => {
                  const res = await dinamicasApi.mintPromoPins(
                    eventId,
                    Number(pinCount) || 10,
                    pinPrefix,
                  )
                  setMintedPins(res.pins)
                  setNotice(
                    `Emitidos ${res.count} códigos únicos firmados (hash SHA-256 en servidor).`,
                  )
                })
              }
            >
              Emitir lote de códigos PIN
            </Button>
            {mintedPins.length > 0 && (
              <TextArea
                rows={3}
                readOnly
                value={mintedPins.join('\n')}
                className="font-mono text-xs"
              />
            )}
          </Card>

          {/* #8 Multiplicadores por BIN y SKU */}
          <Card className="space-y-3 border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-card">
            <h4 className="text-sm font-bold">
              8. Multiplicadores por BIN bancario y SKU patrocinador
            </h4>
            <div className="grid gap-2 sm:grid-cols-2">
              <Field label="Monto base por boleto (RD$)">
                <TextInput
                  type="number"
                  value={unitAmount}
                  onChange={(e) => setUnitAmount(e.target.value)}
                />
              </Field>
              <Field label="Multiplicador tarjeta aliada">
                <TextInput
                  type="number"
                  min={1}
                  max={10}
                  value={binMult}
                  onChange={(e) => setBinMult(e.target.value)}
                />
              </Field>
            </div>
            <Field label="BINs aliados (6 dígitos, separados por coma)">
              <TextInput value={alliedBins} onChange={(e) => setAlliedBins(e.target.value)} />
            </Field>
            <Field label="SKUs patrocinadores (+1 boleto extra)">
              <TextInput value={sponsorSkus} onChange={(e) => setSponsorSkus(e.target.value)} />
            </Field>
            <Button
              type="button"
              size="sm"
              disabled={!canEdit || busy}
              onClick={() =>
                run(async () => {
                  await dinamicasApi.saveMultiplierRule(eventId, {
                    unitAmount: Number(unitAmount) || 1000,
                    alliedCardBins: alliedBins
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                    alliedCardMultiplier: Number(binMult) || 2,
                    sponsorSkus: sponsorSkus
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                    sponsorSkuBonusTickets: 1,
                    maxTicketsPerPurchase: 50,
                  })
                  setNotice('Regla de multiplicadores por BIN y SKU guardada para el evento.')
                })
              }
            >
              Guardar regla de multiplicadores
            </Button>
          </Card>
        </div>
      )}

      {cat === 'engagement' && (
        <div className="grid gap-5 lg:grid-cols-2">
          {/* S11 Multi-red */}
          <Card className="space-y-3 border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-card">
            <h4 className="text-sm font-bold">Giveaway Multi-Red (IG, FB, TikTok, YouTube, X)</h4>
            <Field label="Palabra clave / hashtag obligatorio">
              <TextInput value={socialKeyword} onChange={(e) => setSocialKeyword(e.target.value)} />
            </Field>
            <Field label="Comentarios (red | @usuario | comentario)">
              <TextArea
                rows={3}
                value={socialLines}
                onChange={(e) => setSocialLines(e.target.value)}
              />
            </Field>
            <Button
              type="button"
              size="sm"
              disabled={!canEdit || busy}
              onClick={() =>
                run(async () => {
                  const entries = socialLines
                    .split('\n')
                    .map((l) => l.split('|').map((s) => s.trim()))
                    .filter((p) => p.length >= 2)
                    .map(([network, handle, text]) => ({ network, handle, text }))
                  const res = await dinamicasApi.importMultiNetwork(eventId, {
                    entries,
                    keyword: socialKeyword || null,
                    minMentions: 0,
                    deduplicateAcrossNetworks: true,
                  })
                  setNotice(
                    `Bombo multi-red: ${res.qualifiedParticipants} únicos importados (SHA-256: ${res.poolSha256.slice(0, 12)}…).`,
                  )
                })
              }
            >
              Deduplicar e importar multi-red
            </Button>
          </Card>

          {/* #9 Encuesta NPS */}
          <Card className="space-y-3 border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-card">
            <h4 className="text-sm font-bold">9. Sorteo post-encuesta NPS (Survey-to-Win)</h4>
            <p className="text-xs text-slate-500">
              Cada cliente que responde la encuesta NPS en el portal público recibe 1 participación
              automática.
            </p>
            <Field label="Pregunta de la encuesta">
              <TextInput
                disabled={!canEdit}
                value={npsPrompt}
                onChange={(e) => setNpsPrompt(e.target.value)}
              />
            </Field>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                disabled={!canEdit || busy}
                onClick={() =>
                  run(async () => {
                    const res = await dinamicasApi.configureNpsSurvey(eventId, npsPrompt)
                    setNpsPrompt(res.questionPrompt)
                    setNotice('Pregunta de encuesta NPS guardada.')
                  })
                }
              >
                Guardar pregunta
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    const s = await dinamicasApi.getNpsSummary(eventId)
                    setNpsSummary(s)
                    if (s.questionPrompt) setNpsPrompt(s.questionPrompt)
                  })
                }
              >
                Consultar NPS actual
              </Button>
            </div>
            {npsSummary && (
              <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center text-xs dark:bg-slate-900">
                <div>
                  <span className="block text-slate-500">Respuestas</span>
                  <strong className="text-base">{npsSummary.totalResponses}</strong>
                </div>
                <div>
                  <span className="block text-slate-500">NPS</span>
                  <strong className="text-base text-emerald-600">{npsSummary.npsScore}</strong>
                </div>
                <div>
                  <span className="block text-slate-500">Promedio</span>
                  <strong className="text-base">{npsSummary.averageScore}</strong>
                </div>
              </div>
            )}
          </Card>

          {/* #10 Quiniela / Pick'em */}
          <Card className="space-y-3 border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-card">
            <h4 className="text-sm font-bold">
              10. Quiniela deportiva o de eventos (Pick&apos;em)
            </h4>
            <Field label="Título">
              <TextInput value={pickemTitle} onChange={(e) => setPickemTitle(e.target.value)} />
            </Field>
            <Field label="Partidos (ID | Etiqueta | Opción1, Opción2 | Puntos)">
              <TextArea
                rows={3}
                value={pickemMatches}
                onChange={(e) => setPickemMatches(e.target.value)}
              />
            </Field>
            <Button
              type="button"
              size="sm"
              disabled={!canEdit || busy}
              onClick={() =>
                run(async () => {
                  const matches = pickemMatches
                    .split('\n')
                    .map((l) => l.split('|').map((s) => s.trim()))
                    .filter((p) => p.length >= 3)
                    .map(([id, label, opts, pts]) => ({
                      id,
                      label,
                      options: opts
                        .split(',')
                        .map((o) => o.trim())
                        .filter(Boolean),
                      points: Number(pts) || 1,
                    }))
                  const res = await dinamicasApi.configurePickEm(eventId, pickemTitle, matches)
                  setNotice(`Quiniela «${res.title}» publicada con ${res.matchesCount} encuentros.`)
                })
              }
            >
              Publicar quiniela
            </Button>
          </Card>

          {/* #11 Geocerca + QR rotativo */}
          <Card className="space-y-3 border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-card">
            <h4 className="text-sm font-bold">11. Sorteo geolocalizado + QR rotativo (30 s)</h4>
            <div className="grid grid-cols-3 gap-2">
              <Field label="Latitud">
                <TextInput value={geoLat} onChange={(e) => setGeoLat(e.target.value)} />
              </Field>
              <Field label="Longitud">
                <TextInput value={geoLng} onChange={(e) => setGeoLng(e.target.value)} />
              </Field>
              <Field label="Radio (m)">
                <TextInput
                  type="number"
                  value={geoRadius}
                  onChange={(e) => setGeoRadius(e.target.value)}
                />
              </Field>
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                disabled={!canEdit || busy}
                onClick={() =>
                  run(async () => {
                    await dinamicasApi.configureGeofence(eventId, {
                      latitude: Number(geoLat),
                      longitude: Number(geoLng),
                      radiusMeters: Number(geoRadius) || 250,
                    })
                    const tok = await dinamicasApi.getGeofenceRotatingToken(eventId)
                    setGeoToken(tok.rotatingToken)
                    setNotice(`Geocerca activa (${geoRadius} m). Código dinámico de 30 s emitido.`)
                  })
                }
              >
                Activar geocerca
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    const tok = await dinamicasApi.getGeofenceRotatingToken(eventId)
                    setGeoToken(tok.rotatingToken)
                  })
                }
              >
                Rotar código
              </Button>
            </div>
            {geoToken && (
              <p className="rounded-lg bg-slate-100 px-3 py-2 font-mono text-xs font-bold dark:bg-slate-900">
                Código dinámico vigente (30 s): {geoToken}
              </p>
            )}
          </Card>
        </div>
      )}

      {cat === 'b2b' && (
        <div className="grid gap-5 lg:grid-cols-2">
          {/* #12 Fuerza de ventas */}
          <Card className="space-y-3 border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-card">
            <h4 className="text-sm font-bold">
              12. Incentivo fuerza de ventas / corredores (Sell-out)
            </h4>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Código vendedor">
                <TextInput value={sellerCode} onChange={(e) => setSellerCode(e.target.value)} />
              </Field>
              <Field label="Nombre">
                <TextInput value={sellerName} onChange={(e) => setSellerName(e.target.value)} />
              </Field>
              <Field label="Zona / Región">
                <TextInput value={sellerZone} onChange={(e) => setSellerZone(e.target.value)} />
              </Field>
              <Field label="Unidades vendidas">
                <TextInput
                  type="number"
                  value={sellerUnits}
                  onChange={(e) => setSellerUnits(e.target.value)}
                />
              </Field>
            </div>
            <Button
              type="button"
              size="sm"
              disabled={!canEdit || busy}
              onClick={() =>
                run(async () => {
                  const res = await dinamicasApi.recordSellOutSale(eventId, {
                    sellerCode,
                    sellerName,
                    zone: sellerZone,
                    unitsSold: Number(sellerUnits) || 1,
                    unitsPerTicket: 5,
                    milestoneEveryUnits: 10,
                  })
                  setNotice(
                    `${res.sellerName} (${res.zone}): ${res.unitsSold} uds → ${res.ticketsEarned} boletos acumulados.`,
                  )
                })
              }
            >
              Registrar venta y acreditar boletos
            </Button>
          </Card>

          {/* #13 Subasta silenciosa con boletos */}
          <Card className="space-y-3 border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-card">
            <h4 className="text-sm font-bold">
              13. Subasta silenciosa con boletos (Raffle Basket)
            </h4>
            <Field label="Urnas de premios (id | Nombre | Descripción)">
              <TextArea
                rows={3}
                value={basketsText}
                onChange={(e) => setBasketsText(e.target.value)}
              />
            </Field>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                disabled={!canEdit || busy}
                onClick={() =>
                  run(async () => {
                    const baskets = basketsText
                      .split('\n')
                      .map((l) => l.split('|').map((s) => s.trim()))
                      .filter((b) => b.length >= 2)
                      .map(([id, name, description]) => ({ id, name, description }))
                    await dinamicasApi.configureBaskets(eventId, baskets)
                    if (baskets[0]) setBasketIdToDraw(baskets[0].id)
                    setNotice(
                      `Habilitadas ${baskets.length} urnas para que cada participante reparta sus boletos.`,
                    )
                  })
                }
              >
                Publicar urnas
              </Button>
              <TextInput
                value={basketIdToDraw}
                onChange={(e) => setBasketIdToDraw(e.target.value)}
                placeholder="id-urna"
                className="w-36"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    const w = await dinamicasApi.drawBasketWinner(eventId, basketIdToDraw)
                    setBasketWinner(
                      `${w.basketName}: gana ${w.winnerName} (${w.ticketsInBasket}/${w.totalBasketTickets} boletos)`,
                    )
                  })
                }
              >
                Sortear urna
              </Button>
            </div>
            {basketWinner && (
              <p className="text-xs font-extrabold text-emerald-700">{basketWinner}</p>
            )}
          </Card>

          {/* S16 Bingo 75 bolas */}
          <Card className="space-y-3 border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-card">
            <h4 className="text-sm font-bold">Bingo Corporativo (75 bolas + cartones 5×5)</h4>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    const res = await dinamicasApi.callNextBingoBall(eventId)
                    setBingoBall(res.ball.label)
                    setBingoHistory(res.history.map((b) => b.label))
                  })
                }
              >
                Cantar siguiente bola
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!canEdit || busy}
                onClick={() =>
                  run(async () => {
                    const res = await dinamicasApi.generateBingoCards(eventId, 30)
                    setNotice(`Generados ${res.count} cartones únicos 5×5 con centro FREE.`)
                  })
                }
              >
                Generar 30 cartones
              </Button>
            </div>
            {bingoBall && (
              <div>
                <p className="text-3xl font-black text-brand">{bingoBall}</p>
                <p className="mt-1 text-xs text-slate-500">
                  Historial ({bingoHistory.length}/75): {bingoHistory.slice(-12).join(' · ')}
                </p>
              </div>
            )}
          </Card>

          {/* S16 Talonario digital */}
          <Card className="space-y-3 border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-card">
            <h4 className="text-sm font-bold">Talonario digital numerado</h4>
            <div className="flex items-end gap-2">
              <Field label="Cantidad de números">
                <TextInput
                  type="number"
                  min={10}
                  max={1000}
                  value={ticketBookSize}
                  onChange={(e) => setTicketBookSize(e.target.value)}
                />
              </Field>
              <Button
                type="button"
                size="sm"
                disabled={!canEdit || busy}
                onClick={() =>
                  run(async () => {
                    const res = await dinamicasApi.createTicketBook(
                      eventId,
                      Number(ticketBookSize) || 50,
                    )
                    setTicketBookSlots(res.slots.slice(0, 40))
                    setNotice(`Talonario de ${res.totalNumbers} números creado.`)
                  })
                }
              >
                Crear talonario
              </Button>
            </div>
            {ticketBookSlots.length > 0 && (
              <div className="grid grid-cols-8 gap-1.5 pt-1">
                {ticketBookSlots.map((s) => (
                  <button
                    key={s.number}
                    type="button"
                    onClick={() =>
                      run(async () => {
                        if (s.state === 'available') {
                          await dinamicasApi.reserveTicketNumber(eventId, s.number, 'Reservado')
                        } else if (s.state === 'reserved') {
                          await dinamicasApi.payTicketNumber(eventId, s.number, 'Pagado')
                        }
                        setTicketBookSlots((prev) =>
                          prev.map((x) =>
                            x.number === s.number
                              ? { ...x, state: x.state === 'available' ? 'reserved' : 'paid' }
                              : x,
                          ),
                        )
                      })
                    }
                    className={`rounded-md py-1 text-xs font-bold tabular-nums ${
                      s.state === 'paid'
                        ? 'bg-emerald-600 text-white'
                        : s.state === 'reserved'
                          ? 'bg-amber-400 text-slate-900'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                    title="Clic: Disponible → Reservado → Pagado"
                  >
                    {s.number}
                  </button>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {cat === 'auditoria' && (
        <div className="grid gap-5 lg:grid-cols-2">
          {/* Huella SHA-256 y Contingencia Offline */}
          <Card className="space-y-3 border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-card">
            <h4 className="text-sm font-bold">
              Sorteo verificable (SHA-256) y Contingencia Offline
            </h4>
            <p className="text-xs text-slate-500">
              Sella públicamente la huella criptográfica del padrón antes de girar o descarga el
              paquete firmado para operar sin internet.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    const fp = await dinamicasApi.getPoolFingerprint(eventId)
                    setSha256Info(fp)
                  })
                }
              >
                Calcular huella SHA-256
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    const pack = await dinamicasApi.exportOfflinePack(eventId)
                    const blob = new Blob([JSON.stringify(pack, null, 2)], {
                      type: 'application/json',
                    })
                    const url = URL.createObjectURL(blob)
                    const a = document.createElement('a')
                    a.href = url
                    a.download = `contingencia-sorteo-${eventId}.json`
                    a.click()
                    URL.revokeObjectURL(url)
                    setNotice(
                      `Paquete offline exportado (${pack.participantCount} personas, SHA-256 incluido).`,
                    )
                  })
                }
              >
                Descargar paquete sin internet
              </Button>
            </div>
            {sha256Info && (
              <div className="rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-900">
                <p className="font-semibold">
                  {sha256Info.participantCount} participantes · {sha256Info.totalTickets} boletos
                </p>
                <p className="mt-1 break-all font-mono text-[11px] text-slate-600 dark:text-slate-300">
                  SHA-256: {sha256Info.sha256}
                </p>
              </div>
            )}
          </Card>

          {/* Generador de Bases Legales y Reporte de Patrocinadores */}
          <Card className="space-y-3 border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-card">
            <h4 className="text-sm font-bold">
              Bases Legales (Ley 172-13) e Informe de Patrocinadores
            </h4>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Organizador">
                <TextInput value={termsOrg} onChange={(e) => setTermsOrg(e.target.value)} />
              </Field>
              <Field label="Promoción">
                <TextInput value={termsPromo} onChange={(e) => setTermsPromo(e.target.value)} />
              </Field>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                disabled={!canEdit || busy}
                onClick={() =>
                  run(async () => {
                    const today = new Date().toISOString().slice(0, 10)
                    const doc = await dinamicasApi.generateTerms(eventId, {
                      organizerName: termsOrg,
                      promotionName: termsPromo,
                      startDate: today,
                      endDate: today,
                      drawDate: today,
                      prizes: ['Según catálogo oficial del sorteo'],
                    })
                    setTermsOutput(`${doc.termsMarkdown}\n\nConsentimiento:\n${doc.consentText}`)
                  })
                }
              >
                Generar bases y consentimiento
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    const rep = await dinamicasApi.getSponsorReport(eventId)
                    setSponsorStats(rep)
                  })
                }
              >
                Ver métricas de patrocinadores
              </Button>
            </div>
            {termsOutput && <TextArea rows={4} readOnly value={termsOutput} className="text-xs" />}
            {sponsorStats && (
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Alcance: {sponsorStats.totalParticipants} inscritos ·{' '}
                {sponsorStats.checkedInParticipants} presentes · {sponsorStats.totalTickets} boletos
                · {sponsorStats.drawnPrizes} premios sorteados.
              </p>
            )}
          </Card>
        </div>
      )}
    </div>
  )
}

function parseTenureLines(raw: string): TenureKpiEntry[] {
  return raw
    .split('\n')
    .map((l) => l.split(',').map((s) => s.trim()))
    .filter((cols) => cols[0])
    .map(([fullName, email, employeeCode, department, years, mult, comp]) => ({
      fullName,
      email: email || null,
      employeeCode: employeeCode || null,
      department: department || null,
      yearsOfService: Number(years) || 0,
      kpiMultiplier: Number(mult) || 1,
      completedCompliance: /^s[ií]|true|1$/i.test(comp ?? ''),
    }))
}
