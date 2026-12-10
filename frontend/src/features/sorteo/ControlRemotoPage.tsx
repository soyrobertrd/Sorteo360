import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { ChevronRight, Loader2, WifiOff } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/api'
import { useCan } from '@/auth/AuthProvider'
import { ROLES } from '@/auth/roles'
import { config } from '@/lib/config'
import { etiquetaDeRonda } from './tablero'
import { useEvento } from '@/features/eventos/hooks'
import { useCanalEnVivo, type ComandoRemoto } from './remoto'

/**
 * `/control/:eventId`: el teléfono del presentador. No sortea por su cuenta: manda la orden a la
 * consola, que sortea con sus reglas y muestra el resultado en el proyector. Aquí se ve lo mismo.
 */
export function ControlRemotoPage() {
  const { eventId = '' } = useParams<{ eventId: string }>()
  const { data: evento } = useEvento(eventId)
  const canDraw = useCan(ROLES.rafflesDraw)
  const estado = useCanalEnVivo(eventId)
  const [enviando, setEnviando] = useState(false)
  // Pantalla táctil como puntero principal: teléfono o tableta, no una computadora.
  const [esMovil] = useState(() => window.matchMedia('(pointer: coarse)').matches)

  const enviar = async (comando: ComandoRemoto) => {
    setEnviando(true)
    try {
      await api.sendScreenCommand(eventId, comando)
    } catch {
      toast.error('No llegó la orden. Revisa la conexión del teléfono.')
    } finally {
      setEnviando(false)
    }
  }

  const t = estado?.tablero
  return (
    <div className="flex min-h-dvh flex-col bg-slate-950 px-4 pb-6 pt-4 text-white">
      <header className="text-center">
        <p className="text-xs uppercase tracking-widest text-white/50">Control remoto</p>
        <h1 className="truncate text-lg font-bold">{evento?.name ?? 'Sorteo'}</h1>
      </header>

      {!esMovil ? (
        <p className="mt-10 text-center text-white/70">
          El control remoto solo se abre en el teléfono. Escanea con él el código QR de la consola.
        </p>
      ) : !canDraw.allowed ? (
        <p className="mt-10 text-center text-white/70">
          Tu usuario no puede sortear. Entra con uno que tenga ese permiso.
        </p>
      ) : !estado || !t ? (
        <div className="mt-16 flex flex-col items-center gap-3 text-center text-white/70">
          <WifiOff className="h-8 w-8" aria-hidden />
          <p>Esperando a la consola. Abre «En vivo» del sorteo en la computadora.</p>
          {config.apiMode === 'mock' && (
            <p className="text-sm text-amber-300">
              Modo demostración: el teléfono no se puede conectar a la computadora.
            </p>
          )}
        </div>
      ) : (
        <main className="mt-4 flex flex-1 flex-col gap-4">
          <p
            role="status"
            className="flex items-center justify-center gap-2 text-sm font-bold text-brand-accent"
          >
            <span aria-hidden className="size-2.5 rounded-full bg-brand-accent" />
            Conectado a la consola
          </p>
          <label className="block">
            <span className="text-xs text-white/60">Premio en juego</span>
            <select
              aria-label="Premio en juego"
              value={estado.grupoActual ?? ''}
              onChange={(e) => void enviar({ accion: 'grupo', clave: e.target.value })}
              className="mt-1 w-full rounded-xl border border-white/20 bg-white/10 px-3 py-3 text-base"
            >
              {estado.grupos.map((g) => (
                <option key={g.clave} value={g.clave} className="text-slate-900">
                  {g.etiqueta} · quedan {g.quedan}
                </option>
              ))}
            </select>
          </label>

          <section className="rounded-2xl bg-white/5 p-4 text-center">
            {t.ronda != null && (
              <p className="text-sm text-white/60">{etiquetaDeRonda(t.ronda, t.rondaNombre)}</p>
            )}
            <p className="mt-1 text-2xl font-black">{t.premioNombre}</p>
            <p className="mt-1 text-sm text-white/60">
              Quedan {t.quedan} de {t.total}
            </p>
          </section>

          <button
            type="button"
            disabled={!estado.puedeSortear || enviando}
            onClick={() => void enviar({ accion: 'sortear' })}
            className="mx-auto flex aspect-square w-52 items-center justify-center rounded-full bg-brand text-2xl font-black shadow-2xl transition active:scale-95 disabled:opacity-40"
          >
            {enviando ? (
              <Loader2 className="h-8 w-8 animate-spin" aria-label="Enviando" />
            ) : estado.enLote > 1 ? (
              `Sortear ${estado.enLote}`
            ) : (
              'Sortear'
            )}
          </button>
          {estado.motivo && <p className="text-center text-sm text-amber-300">{estado.motivo}</p>}

          <button
            type="button"
            disabled={enviando}
            onClick={() => void enviar({ accion: 'siguiente' })}
            className="inline-flex items-center justify-center gap-1 rounded-xl border border-white/20 py-3 font-semibold"
          >
            Siguiente premio <ChevronRight className="h-4 w-4" aria-hidden />
          </button>

          {t.filas.length > 0 && (
            <section aria-label="Ganadores del último lote">
              <h2 className="text-xs uppercase tracking-widest text-white/50">Ganadores</h2>
              <ul className="mt-2 divide-y divide-white/10 rounded-xl bg-white/5">
                {t.filas.map((f) => (
                  <li key={f.id} className="px-3 py-2">
                    <span className="block font-semibold">{f.nombre}</span>
                    <span className="block text-xs text-white/60">
                      {f.numero}
                      {f.detalle && ` · ${f.detalle}`}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </main>
      )}
    </div>
  )
}
