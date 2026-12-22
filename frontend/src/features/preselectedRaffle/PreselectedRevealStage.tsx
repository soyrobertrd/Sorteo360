import { useMemo, useState } from 'react'
import { Award, Building2, Eye, RotateCcw, Sparkles, Users } from 'lucide-react'
import { sortWinnersByOrder } from './storage'
import type { PreselectedWinner } from './types'

export interface PreselectedRevealStageProps {
  winners: PreselectedWinner[]
  title?: string
  subtitle?: string
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

export function PreselectedRevealStage({
  winners,
  title = 'Revelación de ganadores',
  subtitle = 'Ganadores preseleccionados del evento',
}: PreselectedRevealStageProps) {
  const ordered = useMemo(() => sortWinnersByOrder(winners), [winners])
  const [revealedCount, setRevealedCount] = useState(0)

  const revealedWinners = ordered.slice(0, Math.min(revealedCount, ordered.length))
  const currentWinner =
    revealedWinners.length > 0 ? revealedWinners[revealedWinners.length - 1] : null
  const allRevealed = ordered.length > 0 && revealedWinners.length >= ordered.length

  const handleRevealNext = () => {
    setRevealedCount((prev) => Math.min(prev + 1, ordered.length))
  }

  const handleReset = () => {
    setRevealedCount(0)
  }

  const handleRevealAll = () => {
    setRevealedCount(ordered.length)
  }

  return (
    <div
      data-testid="preselected-reveal-stage"
      className="flex min-h-[520px] flex-col justify-between gap-6 rounded-2xl bg-slate-950 p-6 text-white shadow-xl sm:p-10"
    >
      {/* Encabezado */}
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-400/15 px-3 py-1 text-xs font-semibold text-amber-200">
            <Sparkles className="h-3.5 w-3.5" />
            Ganadores preseleccionados
          </span>
          <h1 className="text-2xl font-bold tracking-tight sm:text-4xl">{title}</h1>
          <p className="text-sm text-slate-300">{subtitle}</p>
        </div>

        <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-right">
          <p className="text-xs uppercase tracking-wider text-slate-400">Progreso</p>
          <p className="text-lg font-bold tabular-nums">
            {revealedWinners.length} / {ordered.length}
          </p>
        </div>
      </header>

      {/* Escenario principal */}
      <main className="flex flex-1 flex-col items-center justify-center gap-6">
        {ordered.length === 0 ? (
          <div className="text-center text-slate-400">
            <Users className="mx-auto mb-3 h-10 w-10 opacity-60" />
            <p className="text-base font-medium">No hay ganadores cargados para revelar.</p>
          </div>
        ) : !currentWinner ? (
          <div className="space-y-3 text-center">
            <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full border border-white/15 bg-white/5">
              <Award className="h-12 w-12 text-amber-300" />
            </div>
            <p className="text-lg font-semibold text-white">Listo para comenzar</p>
            <p className="text-sm text-slate-400">
              Pulsa «Revelar siguiente» para mostrar al primer ganador en pantalla.
            </p>
          </div>
        ) : (
          <div
            key={currentWinner.id}
            className="grid w-full max-w-4xl items-center gap-6 rounded-2xl border border-white/15 bg-gradient-to-br from-slate-900 to-slate-800/90 p-6 shadow-2xl transition-all duration-500 sm:grid-cols-[240px_1fr] sm:p-8"
          >
            <div className="mx-auto aspect-square w-48 overflow-hidden rounded-2xl border-2 border-amber-300/60 bg-slate-800 shadow-lg sm:w-full">
              {currentWinner.photoUrl ? (
                <img
                  src={currentWinner.photoUrl}
                  alt={currentWinner.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-5xl font-bold text-amber-200">
                  {getInitials(currentWinner.name)}
                </div>
              )}
            </div>

            <div className="space-y-3 text-center sm:text-left">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 px-3 py-1 text-xs font-semibold text-amber-200">
                <Award className="h-3.5 w-3.5" />
                Ganador #{revealedWinners.length} · {currentWinner.prize}
              </span>
              <h2 className="text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
                {currentWinner.name}
              </h2>
              {currentWinner.company && (
                <p className="inline-flex items-center gap-1.5 text-base text-slate-300">
                  <Building2 className="h-4 w-4 text-slate-400" />
                  {currentWinner.company}
                </p>
              )}
              {currentWinner.message && (
                <p className="pt-1 text-base italic text-slate-200/90">“{currentWinner.message}”</p>
              )}
            </div>
          </div>
        )}

        {/* Galería de revelados */}
        {revealedWinners.length > 1 && (
          <div className="w-full max-w-4xl">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Revelados ({revealedWinners.length})
            </p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {revealedWinners.map((winner, index) => (
                <div
                  key={winner.id}
                  className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/5 p-2.5"
                >
                  <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-slate-800">
                    {winner.photoUrl ? (
                      <img
                        src={winner.photoUrl}
                        alt={winner.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-xs font-bold text-amber-200">
                        {getInitials(winner.name)}
                      </div>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-white">
                      #{index + 1} {winner.name}
                    </p>
                    <p className="truncate text-[11px] text-slate-400">{winner.prize}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* Controles de presentación */}
      <footer className="flex flex-wrap items-center justify-center gap-3 border-t border-white/10 pt-4">
        <button
          type="button"
          onClick={handleRevealNext}
          disabled={allRevealed || ordered.length === 0}
          className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Sparkles className="h-4 w-4" />
          Revelar siguiente
        </button>

        <button
          type="button"
          onClick={handleRevealAll}
          disabled={allRevealed || ordered.length === 0}
          className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Eye className="h-4 w-4" />
          Mostrar todos
        </button>

        <button
          type="button"
          onClick={handleReset}
          disabled={revealedCount === 0}
          className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-transparent px-4 py-2.5 text-sm font-semibold text-slate-300 transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <RotateCcw className="h-4 w-4" />
          Reiniciar
        </button>
      </footer>
    </div>
  )
}
