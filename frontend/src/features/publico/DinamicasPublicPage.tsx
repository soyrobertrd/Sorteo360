import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { dinamicasApi } from '@/api/dinamicasApi'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ErrorNote } from '@/components/ui/Feedback'
import { Field, TextArea, TextInput } from '@/components/ui/Field'
import { PaginaPublica } from '@/components/ui/PaginaPublica'
import { ApiError } from '@/api/client'
import { useBranding } from '@/lib/branding'

type ModuloPublico =
  | 'pasaporte'
  | 'trivia'
  | 'album'
  | 'pin'
  | 'nps'
  | 'quiniela'
  | 'geofence'
  | 'subasta'
  | 'referidos'

const ACTIVIDADES: [ModuloPublico, string, string][] = [
  ['pasaporte', 'Pasaporte de stands', 'Visita los stands y sella cada uno'],
  ['trivia', 'Trivia en vivo', 'Responde cuando el presentador abra la pregunta'],
  ['album', 'Álbum coleccionable', 'Reclama las piezas con sus códigos'],
  ['pin', 'Código promocional', 'Canjea el código impreso'],
  ['nps', 'Encuesta', 'Un minuto'],
  ['quiniela', 'Quiniela', 'Guarda tu pronóstico'],
  ['geofence', 'Check-in en el recinto', 'Con tu ubicación y el código en pantalla'],
  ['subasta', 'Urnas de premios', 'Reparte tus boletos'],
  ['referidos', 'Referidos', '+1 boleto a quien te invitó'],
]

export function DinamicasPublicPage() {
  const { eventId = '' } = useParams<{ eventId: string }>()
  const [mod, setMod] = useState<ModuloPublico | null>(null)
  const [identificado, setIdentificado] = useState(false)
  const [ocultos, setOcultos] = useState<ModuloPublico[]>([])
  const branding = useBranding(eventId)
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [okMsg, setOkMsg] = useState<string | null>(null)

  // Pasaporte
  const [stations, setStations] = useState<{ id: string; name: string }[]>([])
  const [visitedIds, setVisitedIds] = useState<string[]>([])
  const [minReq, setMinReq] = useState(1)
  const [stationCode, setStationCode] = useState('')

  // Trivia en vivo
  const [triviaTitle, setTriviaTitle] = useState('Trivia en Vivo')
  const [triviaQuestions, setTriviaQuestions] = useState<
    { id: string; prompt: string; options: string[]; timeLimitMs: number }[]
  >([])
  const [triviaStartedAt, setTriviaStartedAt] = useState<number>(() => Date.now())
  const [triviaChoices, setTriviaChoices] = useState<Record<string, number>>({})

  // Álbum
  const [albumPieces, setAlbumPieces] = useState<{ id: string; label: string }[]>([])
  const [collectedIds, setCollectedIds] = useState<string[]>([])
  const [pieceInput, setPieceInput] = useState('')

  // PIN
  const [pinCode, setPinCode] = useState('')

  // NPS
  const [npsScore, setNpsScore] = useState<number>(10)
  const [npsComment, setNpsComment] = useState('')

  // Quiniela
  const [pickemTitle, setPickemTitle] = useState('Quiniela Oficial')
  const [pickemMatches, setPickemMatches] = useState<
    { id: string; label: string; options: string[]; points: number }[]
  >([])
  const [picks, setPicks] = useState<Record<string, string>>({})

  // Geocerca
  const [geoRotatingToken, setGeoRotatingToken] = useState('')

  // Subasta silenciosa (Urnas)
  const [lookup, setLookup] = useState('')
  const [availableTickets, setAvailableTickets] = useState<number | null>(null)
  const [urns, setUrns] = useState<
    {
      id: string
      name: string
      description?: string | null
      totalTicketsInUrn: number
      participantsCount: number
    }[]
  >([])
  const [allocations, setAllocations] = useState<Record<string, number>>({})

  // Referidos y NPS
  const [referrerCode, setReferrerCode] = useState('')
  const [npsPrompt, setNpsPrompt] = useState(
    '¿Qué tan probable es que nos recomiendes a un amigo o colega?',
  )

  useEffect(() => {
    let cancelled = false
    setError(null)
    setOkMsg(null)
    if (mod === 'pasaporte') {
      dinamicasApi
        .getPassportPublic(eventId, email || undefined)
        .then((r) => {
          if (cancelled) return
          setStations(r.stations)
          setVisitedIds(r.visitedStationIds)
          setMinReq(r.minStationsRequired)
        })
        .catch((e) => {
          if (!cancelled) setError(e)
        })
    } else if (mod === 'trivia') {
      dinamicasApi
        .getLiveTriviaPublic(eventId)
        .then((r) => {
          if (cancelled) return
          setTriviaTitle(r.title)
          setTriviaQuestions(r.questions)
          setTriviaStartedAt(Date.now())
        })
        .catch((e) => {
          if (!cancelled) setError(e)
        })
    } else if (mod === 'album') {
      dinamicasApi
        .getAlbumPublic(eventId, email || undefined)
        .then((r) => {
          if (cancelled) return
          setAlbumPieces(r.pieces)
          setCollectedIds(r.collectedIds)
        })
        .catch((e) => {
          if (!cancelled) setError(e)
        })
    } else if (mod === 'quiniela') {
      dinamicasApi
        .getPickEmPublic(eventId)
        .then((r) => {
          if (cancelled) return
          setPickemTitle(r.title)
          setPickemMatches(r.matches)
        })
        .catch((e) => {
          if (!cancelled) setError(e)
        })
    } else if (mod === 'nps') {
      dinamicasApi
        .getNpsConfigPublic(eventId)
        .then((r) => {
          if (!cancelled && r.questionPrompt) setNpsPrompt(r.questionPrompt)
        })
        .catch((e) => {
          if (!cancelled) setError(e)
        })
    } else if (mod === 'subasta') {
      dinamicasApi
        .getBasketsPublic(eventId, lookup || undefined)
        .then((r) => {
          if (cancelled) return
          setUrns(r.urns)
          if (r.availableTickets != null) setAvailableTickets(r.availableTickets)
        })
        .catch((e) => {
          if (!cancelled) setError(e)
        })
    }
    return () => {
      cancelled = true
    }
  }, [mod, eventId]) // eslint-disable-line react-hooks/exhaustive-deps

  // Solo se ofrecen las actividades que el organizador preparó. Un fallo de red no esconde nada.
  useEffect(() => {
    let cancelled = false
    const sondas: [ModuloPublico, Promise<boolean>][] = [
      ['pasaporte', dinamicasApi.getPassportPublic(eventId).then((r) => r.stations.length === 0)],
      ['trivia', dinamicasApi.getLiveTriviaPublic(eventId).then((r) => r.questions.length === 0)],
      ['album', dinamicasApi.getAlbumPublic(eventId).then((r) => r.pieces.length === 0)],
      ['quiniela', dinamicasApi.getPickEmPublic(eventId).then((r) => r.matches.length === 0)],
      ['subasta', dinamicasApi.getBasketsPublic(eventId).then((r) => r.urns.length === 0)],
      [
        'nps',
        dinamicasApi.getNpsConfigPublic(eventId).then(
          () => false,
          (e) => e instanceof ApiError && e.code === 'SURVEY_NOT_CONFIGURED',
        ),
      ],
    ]
    Promise.all(
      sondas.map(([key, vacia]) =>
        vacia.then(
          (v) => (v ? key : null),
          () => null,
        ),
      ),
    ).then((r) => {
      if (!cancelled) setOcultos(r.filter((k): k is ModuloPublico => k != null))
    })
    return () => {
      cancelled = true
    }
  }, [eventId])

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    setOkMsg(null)
    try {
      await fn()
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-dvh bg-background">
      <header className="bg-brand-deep px-4 py-6 text-white">
        <div className="mx-auto max-w-3xl">
          <img src={branding.logoDarkUrl} alt={branding.appName} className="h-7 w-auto" />
          <h1 className="mt-4 text-2xl font-bold">Participa y suma boletos</h1>
        </div>
      </header>
      <main className="mx-auto max-w-3xl space-y-5 px-4 py-6">
        {!identificado ? (
          <form
            className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 dark:border-slate-800 dark:bg-card"
            onSubmit={(e) => {
              e.preventDefault()
              setIdentificado(true)
            }}
          >
            <Field label="Tu nombre completo" required>
              <TextInput
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Ana Pérez"
              />
            </Field>
            <Field label="Tu correo electrónico" required>
              <TextInput
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ana@ejemplo.com"
              />
            </Field>
            <Button type="submit" className="sm:col-span-2">
              Ver actividades
            </Button>
          </form>
        ) : mod == null ? (
          <>
            <p className="text-sm text-slate-600">
              {fullName} ·{' '}
              <button
                type="button"
                className="font-bold text-brand"
                onClick={() => setIdentificado(false)}
              >
                Cambiar
              </button>
            </p>
            <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-card">
              {ACTIVIDADES.filter(([key]) => !ocultos.includes(key)).map(
                ([key, nombre, detalle]) => (
                  <li key={key}>
                    <button
                      type="button"
                      className="w-full px-4 py-3 text-left"
                      onClick={() => setMod(key)}
                    >
                      <span className="block text-sm font-bold">{nombre}</span>
                      <span className="block text-xs text-slate-500">{detalle}</span>
                    </button>
                  </li>
                ),
              )}
            </ul>
          </>
        ) : (
          <button
            type="button"
            className="text-sm font-bold text-brand"
            onClick={() => setMod(null)}
          >
            Todas las actividades
          </button>
        )}

        {error != null && <ErrorNote error={error} />}
        {okMsg && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-900">
            {okMsg}
          </div>
        )}

        {mod === 'pasaporte' && (
          <Card className="space-y-4 border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-card">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">Pasaporte de Stands</h2>
              <span className="rounded-md bg-slate-100 px-3 py-1 text-xs font-bold dark:bg-slate-800">
                {visitedIds.length} / {minReq} requeridos
              </span>
            </div>
            {stations.length > 0 && (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {stations.map((s) => {
                  const done = visitedIds.includes(s.id)
                  return (
                    <div
                      key={s.id}
                      className={`rounded-xl border p-3 text-xs font-bold ${
                        done
                          ? 'border-emerald-400 bg-emerald-50 text-emerald-900'
                          : 'border-slate-200 bg-slate-50 text-slate-700'
                      }`}
                    >
                      <span className="block">{s.name}</span>
                      <span className="text-[11px] font-normal opacity-75">
                        {done ? 'Sellado' : 'Falta'}
                      </span>
                    </div>
                  )
                })}
              </div>
            )}
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <Field label="Código del stand">
                  <TextInput value={stationCode} onChange={(e) => setStationCode(e.target.value)} />
                </Field>
              </div>
              <Button
                type="button"
                disabled={busy || !fullName || !email || !stationCode}
                onClick={() =>
                  run(async () => {
                    const res = await dinamicasApi.scanPassportStation(eventId, {
                      fullName,
                      email,
                      stationId: stationCode,
                    })
                    setVisitedIds(res.visitedStationIds)
                    setOkMsg(
                      res.unlockedRaffle
                        ? '¡Pasaporte completado! Ya estás inscrito en el sorteo.'
                        : `Stand sellado (${res.visitedCount}/${res.minStationsRequired}).`,
                    )
                  })
                }
              >
                Sellar stand
              </Button>
            </div>
          </Card>
        )}

        {mod === 'trivia' && (
          <Card className="space-y-4 border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-card">
            <h2 className="text-base font-bold">{triviaTitle}</h2>
            {triviaQuestions.length === 0 ? (
              <p className="text-sm text-slate-500">
                El presentador aún no ha abierto una pregunta en vivo.
              </p>
            ) : (
              <>
                {triviaQuestions.map((q) => (
                  <div key={q.id} className="space-y-2">
                    <p className="text-sm font-bold">{q.prompt}</p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {q.options.map((opt, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setTriviaChoices((prev) => ({ ...prev, [q.id]: idx }))}
                          className={`rounded-xl border px-4 py-3 text-left text-sm font-bold transition ${
                            triviaChoices[q.id] === idx
                              ? 'border-brand bg-brand text-white'
                              : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
                <Button
                  type="button"
                  disabled={busy || !fullName || !email}
                  onClick={() =>
                    run(async () => {
                      const elapsed = Math.max(500, Date.now() - triviaStartedAt)
                      const answers = Object.entries(triviaChoices).map(
                        ([questionId, chosenIndex]) => ({
                          questionId,
                          chosenIndex,
                          elapsedMs: elapsed,
                        }),
                      )
                      const res = await dinamicasApi.submitLiveTriviaPublic(eventId, {
                        fullName,
                        email,
                        answers,
                      })
                      setOkMsg(
                        `Puntaje: ${res.points} pts (${res.correctCount} aciertos) → Ganaste ${res.ticketsEarned} boletos.`,
                      )
                    })
                  }
                >
                  Enviar respuestas rápidas
                </Button>
              </>
            )}
          </Card>
        )}

        {mod === 'album' && (
          <Card className="space-y-4 border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-card">
            <h2 className="text-base font-bold">Álbum Coleccionable</h2>
            {albumPieces.length > 0 && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {albumPieces.map((p) => {
                  const hasIt = collectedIds.includes(p.id)
                  return (
                    <div
                      key={p.id}
                      className={`rounded-2xl border-2 p-4 text-center ${
                        hasIt
                          ? 'border-amber-400 bg-amber-50 text-amber-950'
                          : 'border-dashed border-slate-200 text-slate-400'
                      }`}
                    >
                      <p className="text-xs font-bold">{p.id}</p>
                      <p className="mt-1 text-sm font-bold">{p.label}</p>
                    </div>
                  )
                })}
              </div>
            )}
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <Field label="Código de pieza">
                  <TextInput
                    value={pieceInput}
                    onChange={(e) => setPieceInput(e.target.value)}
                    placeholder="P1"
                  />
                </Field>
              </div>
              <Button
                type="button"
                disabled={busy || !fullName || !email || !pieceInput}
                onClick={() =>
                  run(async () => {
                    const res = await dinamicasApi.claimAlbumPiece(eventId, {
                      fullName,
                      email,
                      pieceId: pieceInput,
                    })
                    setCollectedIds(res.collectedIds)
                    setOkMsg(
                      res.completed
                        ? '¡Álbum completado al 100%! Ya entraste al gran sorteo.'
                        : `Pieza desbloqueada (${res.progressPercent}% del álbum).`,
                    )
                  })
                }
              >
                Reclamar pieza
              </Button>
            </div>
          </Card>
        )}

        {mod === 'pin' && (
          <Card className="space-y-4 border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-card">
            <h2 className="text-base font-bold">Canje de Código Promocional (PIN)</h2>
            <Field label="Código impreso bajo tapa o empaque">
              <TextInput
                value={pinCode}
                onChange={(e) => setPinCode(e.target.value)}
                placeholder="VER27-XXXX-XXXX"
                className="font-mono uppercase"
              />
            </Field>
            <Button
              type="button"
              disabled={busy || !fullName || !email || !pinCode}
              onClick={() =>
                run(async () => {
                  const res = await dinamicasApi.redeemPromoPin(eventId, {
                    pin: pinCode,
                    fullName,
                    email,
                  })
                  setPinCode('')
                  setOkMsg(
                    `¡Código canjeado con éxito! Tienes ${res.totalTickets} boletos acumulados.`,
                  )
                })
              }
            >
              Canjear código
            </Button>
          </Card>
        )}

        {mod === 'nps' && (
          <Card className="space-y-4 border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-card">
            <h2 className="text-base font-bold">Encuesta rápida: responde y participa</h2>
            <p className="text-sm text-slate-600">{npsPrompt}</p>
            <div className="grid grid-cols-11 gap-1">
              {Array.from({ length: 11 }, (_, n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setNpsScore(n)}
                  className={`rounded-lg py-2.5 text-xs font-bold ${
                    npsScore === n
                      ? 'bg-brand text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
            <Field label="Comentario breve (opcional)">
              <TextArea
                rows={2}
                value={npsComment}
                onChange={(e) => setNpsComment(e.target.value)}
              />
            </Field>
            <Button
              type="button"
              disabled={busy || !fullName || !email}
              onClick={() =>
                run(async () => {
                  await dinamicasApi.submitNpsSurvey(eventId, {
                    fullName,
                    email,
                    score: npsScore,
                    comment: npsComment,
                  })
                  setOkMsg('¡Gracias por tu opinión! Ya quedaste inscrito en el sorteo.')
                })
              }
            >
              Enviar opinión y participar
            </Button>
          </Card>
        )}

        {mod === 'quiniela' && (
          <Card className="space-y-4 border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-card">
            <h2 className="text-base font-bold">{pickemTitle}</h2>
            {pickemMatches.length === 0 ? (
              <p className="text-sm text-slate-500">
                Aún no hay encuentros abiertos para pronosticar.
              </p>
            ) : (
              <>
                {pickemMatches.map((m) => (
                  <div key={m.id} className="space-y-1.5">
                    <p className="text-sm font-bold">
                      {m.label}{' '}
                      <span className="text-xs font-normal text-slate-500">({m.points} pts)</span>
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {m.options.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setPicks((prev) => ({ ...prev, [m.id]: opt }))}
                          className={`rounded-xl border px-4 py-2 text-xs font-bold ${
                            picks[m.id] === opt
                              ? 'border-brand bg-brand text-white'
                              : 'border-slate-200 bg-slate-50'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
                <Button
                  type="button"
                  disabled={busy || !fullName || !email || Object.keys(picks).length === 0}
                  onClick={() =>
                    run(async () => {
                      const res = await dinamicasApi.submitPickEmPublic(eventId, {
                        fullName,
                        email,
                        picks,
                      })
                      setOkMsg(`Pronóstico guardado (${res.picksSaved} selecciones).`)
                    })
                  }
                >
                  Guardar mi quiniela
                </Button>
              </>
            )}
          </Card>
        )}

        {mod === 'geofence' && (
          <Card className="space-y-4 border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-card">
            <h2 className="text-base font-bold">Check-in Geolocalizado en el Evento</h2>
            <p className="text-xs text-slate-500">
              Confirma tu presencia física dentro del recinto junto con el código dinámico que
              aparece en pantalla.
            </p>
            <Field label="Código dinámico de pantalla (30 s)">
              <TextInput
                value={geoRotatingToken}
                onChange={(e) => setGeoRotatingToken(e.target.value)}
                placeholder="a1b2c3d4..."
                className="font-mono"
              />
            </Field>
            <Button
              type="button"
              disabled={busy || !fullName || !email || !geoRotatingToken}
              onClick={() =>
                run(async () => {
                  const pos = await new Promise<GeolocationPosition>((resolve, reject) =>
                    navigator.geolocation.getCurrentPosition(resolve, reject, {
                      enableHighAccuracy: true,
                      timeout: 10000,
                    }),
                  )
                  await dinamicasApi.geofenceCheckInPublic(eventId, {
                    fullName,
                    email,
                    latitude: pos.coords.latitude,
                    longitude: pos.coords.longitude,
                    rotatingToken: geoRotatingToken,
                  })
                  setOkMsg('¡Ubicación y código verificados! Ya estás dentro del bombo en vivo.')
                })
              }
            >
              Verificar mi ubicación y entrar
            </Button>
          </Card>
        )}

        {mod === 'subasta' && (
          <Card className="space-y-4 border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-card">
            <h2 className="text-base font-bold">Urnas de premios: reparte tus boletos</h2>
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <Field label="Tu correo o código de boleto">
                  <TextInput
                    value={lookup}
                    onChange={(e) => setLookup(e.target.value)}
                    placeholder="Código QR de tu invitación"
                  />
                </Field>
              </div>
              <Button
                type="button"
                variant="outline"
                disabled={busy || !lookup}
                onClick={() =>
                  run(async () => {
                    const r = await dinamicasApi.getBasketsPublic(eventId, lookup)
                    setUrns(r.urns)
                    setAvailableTickets(r.availableTickets ?? null)
                    if (r.myAllocations) setAllocations(r.myAllocations)
                  })
                }
              >
                Consultar mis boletos
              </Button>
            </div>

            {availableTickets != null && (
              <p className="text-sm font-bold text-brand">
                Dispones de {availableTickets} boletos para repartir.
              </p>
            )}

            <div className="space-y-3">
              {urns.map((u) => (
                <div
                  key={u.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3"
                >
                  <div>
                    <p className="text-sm font-bold">{u.name}</p>
                    {u.description && <p className="text-xs text-slate-500">{u.description}</p>}
                    <p className="text-[11px] text-slate-400">
                      {u.totalTicketsInUrn} boletos depositados en esta urna
                    </p>
                  </div>
                  <TextInput
                    type="number"
                    min={0}
                    value={String(allocations[u.id] ?? 0)}
                    onChange={(e) =>
                      setAllocations((prev) => ({
                        ...prev,
                        [u.id]: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="w-24 text-center font-bold"
                  />
                </div>
              ))}
            </div>

            {urns.length > 0 && (
              <Button
                type="button"
                disabled={busy || !lookup}
                onClick={() =>
                  run(async () => {
                    const list = Object.entries(allocations).map(([basketId, tickets]) => ({
                      basketId,
                      tickets,
                    }))
                    await dinamicasApi.allocateBasketsPublic(eventId, lookup, list)
                    setOkMsg('¡Tus boletos fueron depositados en las urnas elegidas!')
                  })
                }
              >
                Depositar mis boletos
              </Button>
            )}
          </Card>
        )}

        {mod === 'referidos' && (
          <Card className="space-y-4 border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-card">
            <h2 className="text-base font-bold">
              Inscripción por Referido (+1 boleto a quien te invitó)
            </h2>
            <Field label="Código o correo de quien te invitó">
              <TextInput
                value={referrerCode}
                onChange={(e) => setReferrerCode(e.target.value)}
                placeholder="Código QR o correo del referente"
              />
            </Field>
            <Button
              type="button"
              disabled={busy || !fullName || !email || !referrerCode}
              onClick={() =>
                run(async () => {
                  const res = await dinamicasApi.registerReferral(eventId, {
                    referrerCode,
                    fullName,
                    email,
                  })
                  setOkMsg(
                    `¡Inscrito! ${res.referrerName || 'Quien te invitó'} recibió +${res.bonusTicketsAwarded} boleto extra.`,
                  )
                })
              }
            >
              Inscribirme con código de referido
            </Button>
          </Card>
        )}
      </main>
    </div>
  )
}

export function AngelitoRevealPage() {
  const { token = '' } = useParams<{ token: string }>()
  const [data, setData] = useState<{
    title: string
    budget?: string | null
    giverName: string
    receiverName: string
    receiverWishlist?: string | null
  } | null>(null)
  const [revealed, setRevealed] = useState(false)
  const [error, setError] = useState<unknown>(null)

  useEffect(() => {
    let cancelled = false
    setData(null)
    setError(null)
    setRevealed(false)
    dinamicasApi
      .revealSecretSanta(token)
      .then((res) => {
        if (!cancelled) setData(res)
      })
      .catch((err) => {
        if (!cancelled) setError(err)
      })
    return () => {
      cancelled = true
    }
  }, [token])

  return (
    <main className="mx-auto max-w-md px-4 py-14 text-center">
      <Card className="space-y-5 border border-slate-200 bg-white p-8 shadow-lg dark:border-slate-800 dark:bg-card">
        <p className="text-xs font-bold text-brand">Angelito Privado</p>
        {error != null && <ErrorNote error={error} />}
        {data && (
          <>
            <h1 className="text-2xl font-bold">{data.title}</h1>
            <p className="text-sm text-slate-600">
              Hola <strong>{data.giverName}</strong>
              {data.budget ? ` · Presupuesto sugerido: ${data.budget}` : ''}
            </p>
            {!revealed ? (
              <Button type="button" size="lg" onClick={() => setRevealed(true)}>
                Descubrir a quién le regalo
              </Button>
            ) : (
              <div className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-6 text-slate-900">
                <p className="text-xs font-bold uppercase text-amber-700">Te tocó regalarle a</p>
                <p className="mt-2 text-3xl font-bold">{data.receiverName}</p>
                {data.receiverWishlist && (
                  <p className="mt-3 text-sm text-slate-700">
                    <strong>Lista de deseos:</strong> {data.receiverWishlist}
                  </p>
                )}
              </div>
            )}
          </>
        )}
      </Card>
    </main>
  )
}

export function VerificarSorteoPage() {
  const [code, setCode] = useState('')
  const [cert, setCert] = useState<{
    code: string
    prizeName: string
    winnerName: string
    drawnAt: string
    poolSha256: string
  } | null>(null)
  const [error, setError] = useState<unknown>(null)
  const [busy, setBusy] = useState(false)

  return (
    <PaginaPublica>
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Comprueba un ganador</h1>
        <p className="text-sm text-slate-600">
          Escribe el código que aparece en el certificado del premio.
        </p>
        <form
          className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-card"
          onSubmit={async (event) => {
            event.preventDefault()
            setBusy(true)
            setError(null)
            setCert(null)
            try {
              setCert(await dinamicasApi.verifyPublicCode(code))
            } catch (e) {
              setError(e)
            } finally {
              setBusy(false)
            }
          }}
        >
          <Field label="Código de verificación">
            <TextInput
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="S360-A1B2-C3D4"
              className="font-mono uppercase"
            />
          </Field>
          <Button type="submit" className="w-full" disabled={busy || !code.trim()}>
            Verificar
          </Button>
        </form>

        {error != null && <ErrorNote error={error} />}

        {cert && (
          <dl className="divide-y divide-slate-100 rounded-2xl border border-emerald-300 bg-white text-sm dark:bg-card">
            <div className="p-4">
              <dt className="text-xs font-bold text-emerald-700">
                Certificado válido ({cert.code})
              </dt>
              <dd className="mt-1 text-lg font-bold">{cert.winnerName}</dd>
              <dd className="text-slate-600">{cert.prizeName}</dd>
            </div>
            <div className="p-4">
              <dt className="text-xs font-bold text-slate-500">Fecha del sorteo</dt>
              <dd>{new Date(cert.drawnAt).toLocaleString('es-DO')}</dd>
            </div>
            <div className="p-4">
              <dt className="text-xs font-bold text-slate-500">Huella del padrón (SHA-256)</dt>
              <dd className="break-all font-mono text-xs">{cert.poolSha256}</dd>
            </div>
          </dl>
        )}
      </div>
    </PaginaPublica>
  )
}
