import { cn } from '@/lib/utils'
import { minutosYSegundos, TIEMPOS_PRESENCIA } from '../presencia'

/** Los botones 0:30 · 1:00 · 1:30 · 2:00 del tiempo que tiene el ganador para presentarse. */
export function TiempoPresencia({
  valor,
  onChange,
  disabled = false,
}: {
  valor: number
  onChange: (segundos: number) => void
  disabled?: boolean
}) {
  return (
    <div role="group" aria-label="Tiempo para confirmar la presencia" className="flex gap-1.5">
      {TIEMPOS_PRESENCIA.map((s) => (
        <button
          key={s}
          type="button"
          disabled={disabled}
          aria-pressed={valor === s}
          onClick={() => onChange(s)}
          className={cn(
            'cursor-pointer rounded-lg border px-3 py-1.5 font-mono text-xs font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-60',
            valor === s
              ? 'border-brand bg-brand text-white'
              : 'border-slate-200 bg-white text-slate-700 hover:border-brand-accent dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
          )}
        >
          {minutosYSegundos(s)}
        </button>
      ))}
    </div>
  )
}
