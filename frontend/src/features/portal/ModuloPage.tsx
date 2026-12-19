import { Link, Navigate, useParams } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { ROLES } from '@/auth/roles'
import { useCan } from '@/auth/AuthProvider'
import { useFeatureSwitches, useSetFeatureSwitch } from '@/features/admin/hooks'
import {
  API_ENTRADAS_KEY,
  estiloClasicoActivo,
  FACTURAS_KEY,
  PONDERADO_KEY,
  RULETA_PREMIOS_KEY,
  type NacidaApagadaKey,
} from '@/features/admin/featureSwitches'
import { useEventosConSorteos } from '@/features/sorteo/eventosPadre'
import { useAllRaffles } from '@/features/sorteo/hooks'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ErrorNote, Spinner } from '@/components/ui/Feedback'

interface Modulo {
  titulo: string
  ayuda: string
  /** Interruptores que el módulo necesita encendidos, en el orden en que se activan. */
  interruptores: NacidaApagadaKey[]
  /** Sobre qué se elige: el evento o su sorteo. */
  sobre: 'evento' | 'sorteo'
  destino: (id: string) => string
}

const MODULOS: Record<string, Modulo> = {
  'ruleta-stand': {
    titulo: 'Ruleta de stand',
    ayuda: 'Premios al instante en tu stand. Elige el evento: giran sus invitados.',
    interruptores: [RULETA_PREMIOS_KEY],
    sobre: 'evento',
    destino: (id) => `/eventos/${id}/ruleta`,
  },
  facturas: {
    titulo: 'Facturas',
    ayuda: 'Cada factura aprobada suma boletos al padrón. Elige el evento de la promoción.',
    interruptores: [PONDERADO_KEY, FACTURAS_KEY],
    sobre: 'evento',
    destino: (id) => `/eventos/${id}/facturas`,
  },
  puntos: {
    titulo: 'Puntos de fidelidad',
    ayuda:
      'Cuántos boletos valen un monto o unos puntos, y la API para enviarlos. Elige el sorteo.',
    interruptores: [PONDERADO_KEY, API_ENTRADAS_KEY],
    sobre: 'sorteo',
    destino: (id) => `/sorteo/sorteos/${id}?tab=participantes&api=entradas`,
  },
  dinamicas: {
    titulo: 'Dinámicas de participación',
    ayuda: 'Pasaporte de stands, trivia, álbum, quiniela y referidos. Elige el sorteo.',
    interruptores: [],
    sobre: 'sorteo',
    destino: (id) => `/sorteo/sorteos/${id}?tab=dinamicas`,
  },
}

/** La entrada desde el inicio a un módulo que vive dentro de un evento o de un sorteo. */
export function ModuloPage() {
  const { modulo: clave = '' } = useParams()
  const modulo = MODULOS[clave]
  const { stored } = useFeatureSwitches()
  const setSwitch = useSetFeatureSwitch()
  const puedeActivar = useCan(ROLES.featureSwitchesWrite).allowed
  const eventos = useEventosConSorteos()
  const sorteos = useAllRaffles()
  if (!modulo) return <Navigate to="/app" replace />

  const apagados = modulo.interruptores.filter((k) => !estiloClasicoActivo(stored, k))
  const fuente = modulo.sobre === 'evento' ? eventos : sorteos
  const filas =
    modulo.sobre === 'evento'
      ? eventos.data?.map(({ evento }) => ({ id: evento.id, nombre: evento.name }))
      : sorteos.data?.map((s) => ({ id: s.eventId, nombre: s.eventName }))

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Breadcrumbs items={[{ label: modulo.titulo }]} />
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{modulo.titulo}</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{modulo.ayuda}</p>
      </div>

      {apagados.length > 0 && (
        <Card className="space-y-3 p-5">
          <p className="text-sm text-slate-700 dark:text-slate-300">
            {puedeActivar
              ? 'Esta función está apagada. Actívala para usarla.'
              : 'Esta función está apagada. Pide a un administrador que la active.'}
          </p>
          {setSwitch.error && <ErrorNote error={setSwitch.error} />}
          {puedeActivar && (
            <Button
              type="button"
              disabled={apagados.some((k) => setSwitch.isPending(k))}
              onClick={() => apagados.forEach((k) => setSwitch.set(k, true))}
            >
              Activar
            </Button>
          )}
        </Card>
      )}

      {fuente.isLoading ? (
        <Spinner label="Cargando…" />
      ) : fuente.error != null ? (
        <ErrorNote error={fuente.error} />
      ) : !filas?.length ? (
        <Card className="p-5 text-sm text-slate-600 dark:text-slate-400">
          Todavía no hay {modulo.sobre === 'evento' ? 'eventos' : 'sorteos'}.{' '}
          <Link
            className="font-semibold text-brand underline"
            to={modulo.sobre === 'evento' ? '/eventos?nuevo=1' : '/sorteo/sorteos?nuevo=1'}
          >
            Crear {modulo.sobre}
          </Link>
        </Card>
      ) : (
        <Card className="divide-y divide-slate-100 p-0 dark:divide-slate-800">
          {filas.map((fila) => (
            <Link
              key={fila.id}
              to={modulo.destino(fila.id)}
              className="flex items-center justify-between gap-3 px-5 py-3 text-sm font-semibold text-slate-900 hover:bg-slate-50 dark:text-white dark:hover:bg-slate-800"
            >
              {fila.nombre}
              <ArrowRight size={16} aria-hidden className="shrink-0 text-slate-400" />
            </Link>
          ))}
        </Card>
      )}
    </div>
  )
}
