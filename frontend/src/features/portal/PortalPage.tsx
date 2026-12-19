import { Link, Navigate, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  BarChart3,
  CalendarClock,
  FileText,
  Layers,
  ListChecks,
  Lock,
  Settings2,
  Trophy,
  UserCheck,
  Zap,
} from 'lucide-react'
import { IconoEvento, IconoParticipantes, IconoRuleta } from '@/components/icons/sorteo360'
import { Card } from '@/components/ui/Card'
import { useAuth } from '@/auth/AuthProvider'
import { ADMIN_ROLES, landsOnScanner, ROLES } from '@/auth/roles'
import { useFeatureSwitches } from '@/features/admin/hooks'
import { TIPOS_DE_SORTEO } from '@/features/sorteo/tiposDeSorteo'
import type { RaffleKind } from '@/api/types'
import { useRaffleList } from '@/features/sorteo/hooks'
import { ProximoSorteo } from '@/features/sorteo/components/ProximoSorteo'
import { elegirProximo } from '@/features/sorteo/components/proximo'
import { useModulosVisibles } from './modulosVisibles'
import { useBranding } from '@/lib/branding'

type ColorScheme =
  'blue' | 'emerald' | 'purple' | 'amber' | 'rose' | 'cyan' | 'orange' | 'teal' | 'indigo' | 'slate'

interface ModuleCardProps {
  title: string
  description: string
  icon: React.ElementType
  colorScheme: ColorScheme
  to: string
  ctaLabel?: string
  badge?: string
  comingSoon?: boolean
}

const COLOR_STYLES: Record<ColorScheme, string> = {
  blue: 'border-blue-200/80 bg-blue-50/60 text-blue-600 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-400',
  emerald:
    'border-emerald-200/80 bg-emerald-50/60 text-emerald-600 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-400',
  purple:
    'border-purple-200/80 bg-purple-50/60 text-purple-600 dark:border-purple-900/50 dark:bg-purple-950/30 dark:text-purple-400',
  amber:
    'border-amber-200/80 bg-amber-50/60 text-amber-600 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-400',
  rose: 'border-rose-200/80 bg-rose-50/60 text-rose-600 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-400',
  cyan: 'border-cyan-200/80 bg-cyan-50/60 text-cyan-600 dark:border-cyan-900/50 dark:bg-cyan-950/30 dark:text-cyan-400',
  orange:
    'border-orange-200/80 bg-orange-50/60 text-orange-600 dark:border-orange-900/50 dark:bg-orange-950/30 dark:text-orange-400',
  teal: 'border-teal-200/80 bg-teal-50/60 text-teal-600 dark:border-teal-900/50 dark:bg-teal-950/30 dark:text-teal-400',
  indigo:
    'border-indigo-200/80 bg-indigo-50/60 text-indigo-600 dark:border-indigo-900/50 dark:bg-indigo-950/30 dark:text-indigo-400',
  slate:
    'border-slate-200/80 bg-slate-50/60 text-brand-deep dark:border-slate-700 dark:bg-slate-800/40 dark:text-blue-300',
}

const VARIEDAD_VISUAL: Record<RaffleKind, { icon: React.ElementType; colorScheme: ColorScheme }> = {
  attendees: { icon: UserCheck, colorScheme: 'emerald' },
  registered: { icon: ListChecks, colorScheme: 'blue' },
  grand_prize: { icon: Trophy, colorScheme: 'amber' },
  rounds: { icon: Layers, colorScheme: 'purple' },
  session: { icon: CalendarClock, colorScheme: 'indigo' },
  quick: { icon: Zap, colorScheme: 'rose' },
}

function ModuleCard({
  title,
  description,
  icon: Icon,
  colorScheme,
  to,
  ctaLabel = 'Acceder',
  badge,
  comingSoon,
}: ModuleCardProps) {
  return (
    <Card
      className={`group relative flex flex-col justify-between overflow-hidden p-5 lg:p-6 transition duration-200 hover:border-brand/40 hover:shadow-lg dark:hover:border-brand/40 ${comingSoon ? 'opacity-80' : ''}`}
    >
      {comingSoon && (
        <span className="absolute top-3.5 right-3.5 rounded-md bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
          Próximamente
        </span>
      )}
      {!comingSoon && badge && (
        <span className="absolute top-3.5 right-3.5 rounded-md border border-slate-200/80 bg-slate-50 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300">
          {badge}
        </span>
      )}
      <div>
        <div
          className={`mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border ${COLOR_STYLES[colorScheme]} duration-200 sm:h-14 sm:w-14`}
        >
          <Icon size={26} className="stroke-[1.8]" />
        </div>

        <h2 className="mb-2 font-sans text-lg font-bold tracking-tight text-slate-900 sm:text-xl dark:text-white">
          {title}
        </h2>

        <p className="mb-4 font-body text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          {description}
        </p>
      </div>

      <div className="border-t border-slate-100 pt-4 dark:border-slate-800/80">
        {comingSoon ? (
          <span className="inline-flex items-center gap-2 font-sans text-xs font-bold text-slate-400 sm:text-sm cursor-not-allowed">
            <span>En desarrollo</span>
          </span>
        ) : (
          <Link
            to={to}
            className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2 font-sans text-xs font-semibold text-(--brand-primary-contrast) shadow-sm transition hover:bg-brand-deep hover:shadow sm:text-sm"
          >
            <span>{ctaLabel}</span>
            <ArrowRight size={15} className="stroke-[2.5] duration-200" />
          </Link>
        )}
      </div>
    </Card>
  )
}

export function PortalPage() {
  const { hasRole, user } = useAuth()
  const { modulos, listo } = useModulosVisibles()
  const { isEnabled } = useFeatureSwitches()
  const isLoading = !listo
  const branding = useBranding()
  const navigate = useNavigate()
  const { data: lista } = useRaffleList(modulos.includes('sorteo') && isEnabled('sorteo.raffles'))
  const proximo = elegirProximo(lista?.items ?? [])
  if (user && landsOnScanner(user.roles)) return <Navigate to="/scanner" replace />

  const tieneSorteo = modulos.includes('sorteo')
  const tieneConvocatorias = modulos.includes('convocatorias')
  const tieneContactos = modulos.includes('contactos')
  const puedeCrearSorteo = tieneSorteo && isEnabled('sorteo.raffles') && hasRole(ROLES.rafflesWrite)

  const spaceCards: ModuleCardProps[] = []

  if (tieneSorteo && isEnabled('sorteo.raffles')) {
    spaceCards.push({
      title: 'Rifas en vivo',
      description:
        'Arma la tómbola con tu padrón, gira cada premio en pantalla grande, controla suplentes y genera el acta firmada.',
      icon: IconoRuleta,
      colorScheme: 'amber',
      to: '/sorteo/sorteos',
    })
  } else if (tieneSorteo) {
    spaceCards.push({
      title: 'Rifas en vivo',
      description: 'Resumen operativo de tus sorteos y eventos en curso.',
      icon: IconoRuleta,
      colorScheme: 'amber',
      to: '/sorteo',
    })
  }

  if (tieneSorteo && isEnabled('sorteo.events')) {
    spaceCards.push({
      title: 'Eventos y padrón',
      description:
        'Organiza tus eventos, sesiones, puertas de acceso QR, proveedores y listas de participantes.',
      icon: IconoEvento,
      colorScheme: 'blue',
      to: '/eventos',
    })
  }

  if (tieneSorteo && isEnabled('sorteo.winners-history')) {
    spaceCards.push({
      title: 'Historial de ganadores',
      description:
        'Consulta ganadores históricos, actas, entregas de premios y métricas de tus sorteos.',
      icon: BarChart3,
      colorScheme: 'emerald',
      to: '/sorteo/historial',
    })
  }

  if (tieneConvocatorias) {
    spaceCards.push({
      title: 'Invitaciones',
      description:
        'Envía la invitación por correo, recibe las confirmaciones en un formulario y sigue quién viene.',
      icon: FileText,
      colorScheme: 'purple',
      to: '/convocatorias',
    })
  }

  if (tieneContactos) {
    spaceCards.push({
      title: 'Contactos',
      description:
        'Las personas a las que invitas: impórtalas de Excel o tráelas de eventos anteriores.',
      icon: IconoParticipantes,
      colorScheme: 'cyan',
      to: '/contactos',
    })
  }

  if (ADMIN_ROLES.some((role) => hasRole(role))) {
    spaceCards.push({
      title: 'Marca y ajustes',
      description: 'Tus colores y logos, y qué módulos ve tu equipo en la plataforma.',
      icon: Settings2,
      colorScheme: 'slate',
      to: '/admin',
    })
  }

  // Si solo hay una tarjeta en todo el portal (por ejemplo, un rol limitado únicamente a Contactos),
  // entra directo en vez de mostrar una página con una sola opción.
  if (listo && spaceCards.length === 1 && !puedeCrearSorteo) {
    return <Navigate to={spaceCards[0].to} replace />
  }

  return (
    <div className="relative space-y-10 py-4 sm:py-6 lg:py-8">
      {/* Sección Hero / Título Principal */}
      <div className="-mt-2">
        {branding.organizationName.trim() && (
          <span className="mb-3 inline-flex items-center gap-2 rounded-md border border-brand/20 bg-brand/8 px-3 py-1 text-xs font-semibold text-brand-deep dark:border-brand/30 dark:bg-brand/15 dark:text-brand-accent">
            <span className="h-1.5 w-1.5 rounded-full bg-brand dark:bg-brand-accent" />
            {branding.organizationName}
          </span>
        )}
        <h1 className="max-w-4xl font-sans text-2xl font-bold tracking-tight text-slate-900 sm:text-4xl lg:text-[42px] leading-tight dark:text-white">
          {branding.appName}
        </h1>
        <p className="mt-2.5 max-w-2xl text-sm text-slate-600 sm:text-base dark:text-slate-400">
          {branding.appSubtitle}
        </p>
      </div>

      {/* Lo que sigue primero: el próximo sorteo y lo que le falta */}
      {proximo && (
        <ProximoSorteo
          sorteo={proximo}
          onEjecutar={() => navigate(`/sorteo/sorteos/${proximo.eventId}/ejecutar`)}
        />
      )}

      {/* Espacios y funciones principales */}
      {spaceCards.length > 0 || isLoading ? (
        <section className="space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-sans text-sm font-bold text-slate-500 dark:text-slate-400">
              Accesos rápidos
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
            {spaceCards.map((card) => (
              <ModuleCard key={card.title} {...card} />
            ))}
          </div>
        </section>
      ) : (
        <Card className="p-8 text-center">
          <Lock size={36} className="mx-auto mb-3 text-slate-400" />
          <h3 className="text-lg font-bold text-slate-800 dark:text-slate-200">
            Sin acceso a módulos
          </h3>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Tu cuenta no tiene permisos asignados para acceder a los módulos operativos. Contacta al
            administrador de la plataforma.
          </p>
        </Card>
      )}

      {/* Variedades de sorteos: acceso directo para crear cada modalidad */}
      {puedeCrearSorteo && (
        <section className="space-y-4">
          <div>
            <h2 className="font-sans text-sm font-bold text-slate-500 dark:text-slate-400">
              Variedades de sorteos
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              Elige una modalidad para arrancar el sorteo con sus reglas listas; podrás ajustar
              cualquier detalle después.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
            {TIPOS_DE_SORTEO.map((tipo) => {
              const visual = VARIEDAD_VISUAL[tipo.kind]
              return (
                <ModuleCard
                  key={tipo.kind}
                  title={tipo.nombre}
                  description={tipo.descripcion}
                  icon={visual.icon}
                  colorScheme={visual.colorScheme}
                  badge={tipo.participan}
                  ctaLabel="Crear sorteo"
                  to={`/sorteo/sorteos?nuevo=1&tipo=${encodeURIComponent(tipo.kind)}`}
                />
              )
            })}
            <ModuleCard
              title="Ruleta de stand"
              description="Quien visita tu stand gira la ruleta y sabe al instante qué premio ganó."
              icon={IconoRuleta}
              colorScheme="amber"
              badge="Visitantes del stand"
              ctaLabel="Abrir"
              to="/sorteo/modulos/ruleta-stand"
            />
          </div>
        </section>
      )}

      {puedeCrearSorteo && (
        <section className="space-y-4">
          <h2 className="font-sans text-sm font-bold text-slate-500 dark:text-slate-400">
            Más formas de participar
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
            <ModuleCard
              title="Facturas"
              description="Tus clientes suben su factura y cada una aprobada suma boletos."
              icon={FileText}
              colorScheme="blue"
              ctaLabel="Abrir"
              to="/sorteo/modulos/facturas"
            />
            <ModuleCard
              title="Puntos de fidelidad"
              description="Convierte montos o puntos de tu programa en boletos, a mano o por API."
              icon={Layers}
              colorScheme="blue"
              ctaLabel="Abrir"
              to="/sorteo/modulos/puntos"
            />
            <ModuleCard
              title="Dinámicas"
              description="Pasaporte de stands, trivia, álbum, quiniela y referidos para sumar boletos."
              icon={Zap}
              colorScheme="blue"
              ctaLabel="Abrir"
              to="/sorteo/modulos/dinamicas"
            />
          </div>
        </section>
      )}
    </div>
  )
}
