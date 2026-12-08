import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Building2,
  CreditCard,
  Inbox,
  ToggleRight,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { IconoMarca } from '@/components/icons/sorteo360'
import { useAuth } from '@/auth/AuthProvider'
import { ROLES, type FunctionRole } from '@/auth/roles'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { Card } from '@/components/ui/Card'

/** Una herramienta de Administración, que solo ve quien tiene su rol. */
interface Herramienta {
  to: string
  title: string
  description: string
  icon: LucideIcon
  role?: FunctionRole
}

const HERRAMIENTAS: readonly Herramienta[] = [
  {
    to: '/admin/clientes',
    title: 'Clientes',
    description:
      'Dar de alta un cliente con su administrador y entrar en su cuenta para prepararle eventos y sorteos.',
    icon: Building2,
    role: ROLES.platformAdmin,
  },
  {
    to: '/admin/demos',
    title: 'Solicitudes de demo',
    description:
      'Las personas que pidieron una demo desde el landing: sus datos, su evento y si ya se les contactó.',
    icon: Inbox,
    role: ROLES.platformAdmin,
  },
  {
    to: '/admin/planes',
    title: 'Solicitudes de plan',
    description:
      'Aprobar o rechazar solicitudes de cambio de plan por transferencia bancaria y fijar el período pagado.',
    icon: CreditCard,
    role: ROLES.platformAdmin,
  },
  {
    to: '/admin/usuarios',
    title: 'Usuarios',
    description:
      'Crear usuarios con su rol, activarlos o desactivarlos y darles una contraseña temporal.',
    icon: Users,
    role: ROLES.usersManage,
  },
  {
    to: '/admin/feature-switches',
    title: 'Interruptores de funciones',
    description:
      'Habilitar o mantener ocultos módulos como Eventos y Convocatorias y sus vistas laterales.',
    icon: ToggleRight,
    role: ROLES.featureSwitchesWrite,
  },
  {
    to: '/configuracion?tab=marca',
    title: 'Marca Blanca & Logos',
    description:
      'Configurar el nombre de la aplicación, organización anfitriona y los logotipos claros y oscuros.',
    icon: IconoMarca,
  },
]

/** `/admin`: las herramientas de Administración, cada una con su propio rol. */
export function AdminHubPage() {
  const { hasRole } = useAuth()
  const visibles = HERRAMIENTAS.filter((h) => !h.role || hasRole(h.role))
  return (
    <div className="space-y-6">
      <Breadcrumbs items={[{ label: 'Administración' }]} />
      <div>
        <h1 className="font-sans text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Administración
        </h1>
        <p className="mt-1 font-body text-sm text-slate-500 dark:text-slate-400">
          Herramientas para configurar la plataforma.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visibles.map((h) => (
          <Card
            key={h.to}
            className="relative flex flex-col justify-between p-5 transition-colors hover:border-slate-300 dark:hover:border-slate-700"
          >
            <div>
              <div className="mb-3 inline-flex text-slate-500 dark:text-slate-400">
                <h.icon size={20} aria-hidden />
              </div>
              <h2 className="mb-1 font-sans text-base font-bold text-slate-900 dark:text-white">
                {h.title}
              </h2>
              <p className="mb-4 text-sm text-slate-600 dark:text-slate-400">{h.description}</p>
            </div>
            <Link
              to={h.to}
              aria-label={`Abrir ${h.title}`}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand transition-colors hover:text-brand-deep dark:text-brand-accent"
            >
              Abrir <ArrowRight size={15} aria-hidden />
            </Link>
          </Card>
        ))}
      </div>
    </div>
  )
}
