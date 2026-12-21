import { toast } from 'sonner'
import { Card } from '@/components/ui/Card'
import { ErrorNote } from '@/components/ui/Feedback'
import { ROLES } from '@/auth/roles'
import { useCan } from '@/auth/AuthProvider'
import { useCuentaActiva } from '@/auth/cuentaActiva'
import { conDiseno, disenoDePlantilla, type DisenoPantalla } from '../diseno'
import { useSaveScreenTemplate, useScreenTemplate } from '../hooks'
import { DisenoPantallaCard } from './DisenoPantallaCard'
import { ModulosPantallaCard } from './ModulosPantallaCard'

/**
 * La plantilla de pantallas de la empresa (Configuración → Marca): el diseño y los módulos con que
 * arranca cada sorteo nuevo. Cada sorteo guarda su copia; cambiar esto no mueve los que ya existen.
 */
export function PlantillaEmpresaCard() {
  const { data } = useScreenTemplate()
  // El soporte que opera dentro de la cuenta de un cliente edita la plantilla de ese cliente.
  const cuentaActiva = useCuentaActiva()
  const guardar = useSaveScreenTemplate()
  const canEdit = useCan(ROLES.rafflesWrite).allowed
  const diseno = disenoDePlantilla(data?.template)
  const base = {
    displaySettings: diseno as Record<string, unknown>,
    visualStyle: 'ball_tombola' as const,
  }
  const aplicar = (cambio: DisenoPantalla) =>
    guardar.mutate(conDiseno(base, cambio), {
      onSuccess: () => toast.success('Plantilla de pantallas guardada.'),
    })

  return (
    <div className="space-y-4">
      <Card className="space-y-2 border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-card">
        <h2 className="font-sans text-lg font-extrabold text-slate-900 dark:text-white">
          Pantallas de la empresa{cuentaActiva ? `: ${cuentaActiva.name}` : ''}
        </h2>
        <p className="text-xs text-slate-600 dark:text-slate-300">
          Lo que fijes aquí es el punto de partida de cada sorteo nuevo de tu empresa. Los sorteos
          ya creados conservan su propio diseño.
          {data?.customScreen &&
            ' Tu empresa tiene una pantalla a la medida: se activa en cada sorteo.'}
        </p>
        {guardar.error && <ErrorNote error={guardar.error} />}
      </Card>
      <DisenoPantallaCard
        sorteo={base}
        canEdit={canEdit && !guardar.isPending}
        title="Diseño de las pantallas"
        onSave={(c) =>
          c.displaySettings &&
          guardar.mutate(c.displaySettings, {
            onSuccess: () => toast.success('Plantilla de pantallas guardada.'),
          })
        }
      />
      <ModulosPantallaCard
        diseno={diseno}
        canEdit={canEdit && !guardar.isPending}
        onChange={aplicar}
      />
    </div>
  )
}
