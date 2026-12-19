import { Link } from 'react-router-dom'
import {
  ChevronRight,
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
import { Encabezado } from '@/components/ui/Encabezado'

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
    title: 'Identidad y logotipos',
    description:
      'Configurar el nombre de la aplicación, organización anfitriona y los logotipos claros y oscuros.',
    icon: IconoMarca,
  },
]

const GRUPOS: readonly { titulo: string; rutas: readonly string[] }[] = [
  { titulo: 'Clientes y planes', rutas: ['/admin/clientes', '/admin/demos', '/admin/planes'] },
  {
    titulo: 'Plataforma',
    rutas: ['/admin/usuarios', '/admin/feature-switches', '/configuracion?tab=marca'],
  },
]

/** `/admin`: las herramientas de Administración, cada una con su propio rol. */
export function AdminHubPage() {
  const { hasRole } = useAuth()
  const visibles = HERRAMIENTAS.filter((h) => !h.role || hasRole(h.role))
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Breadcrumbs items={[{ label: 'Administración' }]} />
      <Encabezado
        titulo="Administración"
        descripcion="Cuentas, accesos y ajustes de la plataforma."
      />
      {GRUPOS.map((grupo) => {
        const filas = visibles.filter((h) => grupo.rutas.includes(h.to))
        if (filas.length === 0) return null
        return (
          <section key={grupo.titulo} className="space-y-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">{grupo.titulo}</h2>
            <Card className="divide-y divide-slate-200 overflow-hidden p-0 dark:divide-slate-800">
              {filas.map((h) => (
                <Link
                  key={h.to}
                  to={h.to}
                  aria-label={`Abrir ${h.title}`}
                  className="flex items-center gap-4 px-5 py-4 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand dark:hover:bg-slate-800/60"
                >
                  <h.icon size={20} aria-hidden className="shrink-0 text-slate-500" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-slate-900 dark:text-white">
                      {h.title}
                    </span>
                    <span className="block text-sm text-slate-600 dark:text-slate-400">
                      {h.description}
                    </span>
                  </span>
                  <ChevronRight size={18} aria-hidden className="shrink-0 text-slate-400" />
                </Link>
              ))}
            </Card>
          </section>
        )
      })}
    </div>
  )
}
