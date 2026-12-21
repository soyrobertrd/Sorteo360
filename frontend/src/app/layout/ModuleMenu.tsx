import { useEffect, useRef, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, Plus } from 'lucide-react'
import { useCan } from '@/auth/AuthProvider'
import { ROLES } from '@/auth/roles'
import { useFeatureSwitches } from '@/features/admin/hooks'
import { useClickOutside } from '@/lib/useClickOutside'
import type { SidebarMenu } from '@/features/admin/sidebarMenus'
import { SidebarBackLink, SidebarLink, SidebarSectionLabel } from './SidebarNav'
import { useSoloUnModulo } from '@/features/portal/modulosVisibles'
import { useMobileEntries, useVisibleEntries } from './useModuleMenu'

/** La barra lateral de escritorio del menú abierto, con el regreso al portal al final. */
export function SidebarMenuNav({ menu, collapsed }: { menu: SidebarMenu; collapsed: boolean }) {
  const entries = useVisibleEntries(menu)
  const soloUnModulo = useSoloUnModulo()
  return (
    <div>
      <SidebarSectionLabel collapsed={collapsed}>{menu.heading}</SidebarSectionLabel>
      <nav className="space-y-0.5">
        <SidebarLink
          to={menu.dashboard.to}
          end
          icon={menu.dashboard.icon}
          label={menu.dashboard.label}
          collapsed={collapsed}
        />
        {entries.map((entry) => (
          <SidebarLink
            key={entry.to}
            to={entry.to}
            icon={entry.icon}
            label={entry.label}
            collapsed={collapsed}
          />
        ))}

        {!soloUnModulo && (
          <div className="mt-3 border-t border-slate-100 pt-3 dark:border-slate-800">
            <SidebarBackLink collapsed={collapsed} />
          </div>
        )}
      </nav>
    </div>
  )
}

const MOBILE_LINK = 'flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold'

/** El menú en el desplegable móvil; cada enlace lo cierra al navegar. */
export function MobileMenuNav({ menu, onNavigate }: { menu: SidebarMenu; onNavigate: () => void }) {
  const items = useMobileEntries(menu)
  const soloUnModulo = useSoloUnModulo()
  return (
    <>
      <span className="px-3 text-[11px] font-bold text-brand dark:text-brand-accent">
        {menu.heading}
      </span>
      {items.map((entry) => (
        <NavLink
          key={entry.to}
          to={entry.to}
          end={entry === menu.dashboard}
          onClick={onNavigate}
          className={({ isActive }) =>
            `${MOBILE_LINK} ${
              isActive
                ? 'bg-brand/10 text-brand-deep dark:bg-brand/20 dark:text-white'
                : 'text-slate-600 active:bg-slate-50 dark:text-slate-300 dark:active:bg-slate-800/60'
            }`
          }
        >
          <entry.icon size={18} />
          {entry.label}
        </NavLink>
      ))}
      {!soloUnModulo && (
        <div className="mt-1 border-t border-slate-100 pt-1 dark:border-slate-800">
          <NavLink
            to="/app"
            onClick={onNavigate}
            className={`${MOBILE_LINK} text-slate-500 dark:text-slate-400`}
          >
            <ArrowLeft size={18} />
            Volver al Portal
          </NavLink>
        </div>
      )}
    </>
  )
}

/** La barra inferior del teléfono: los destinos del módulo al alcance del pulgar. */
export function MobileTabBar({ menu }: { menu: SidebarMenu }) {
  const items = useMobileEntries(menu)
  const puedeCrear = useCan(ROLES.rafflesWrite).allowed && menu.dashboard.to === '/sorteo'
  const mitad = Math.ceil(items.length / 2)
  return (
    <nav
      aria-label={menu.heading}
      className="fixed inset-x-0 bottom-0 z-40 flex border-t border-slate-200/80 bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-2px_10px_rgba(15,23,42,0.05)] backdrop-blur-md lg:hidden dark:border-slate-800 dark:bg-slate-900/95 dark:shadow-none"
    >
      {items.map((entry, i) => [
        puedeCrear && i === mitad && <BotonCrear key="crear" />,
        <NavLink
          key={entry.to}
          to={entry.to}
          end={entry === menu.dashboard}
          className={({ isActive }) =>
            `flex min-h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 text-[11px] font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand focus-visible:bg-slate-100 dark:focus-visible:bg-slate-800 ${
              isActive
                ? 'text-brand-deep dark:text-brand-accent'
                : 'text-slate-500 dark:text-slate-400'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <span
                className={`flex h-7 w-14 items-center justify-center rounded-md transition-colors duration-200 ${
                  isActive ? 'bg-brand/12 dark:bg-brand/20' : ''
                }`}
              >
                <entry.icon size={20} className="stroke-[1.9]" />
              </span>
              <span className="max-w-full truncate">{entry.corto ?? entry.label}</span>
            </>
          )}
        </NavLink>,
      ])}
    </nav>
  )
}

/** El "+" del centro de la barra: crear un evento o un sorteo desde cualquier pantalla del módulo. */
function BotonCrear() {
  const [abierto, setAbierto] = useState(false)
  const caja = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { isEnabled } = useFeatureSwitches()
  useClickOutside(caja, () => setAbierto(false), abierto)
  useEffect(() => setAbierto(false), [pathname])

  const opciones = [
    isEnabled('sorteo.events') && { texto: 'Nuevo evento', ruta: '/eventos?nuevo=1' },
    isEnabled('sorteo.raffles') && { texto: 'Nuevo sorteo', ruta: '/sorteo/sorteos?nuevo=1' },
  ].filter((o) => !!o)
  if (opciones.length === 0) return null

  return (
    <div
      ref={caja}
      className="relative flex min-w-0 flex-1 items-center justify-center"
      onKeyDown={(e) => e.key === 'Escape' && setAbierto(false)}
    >
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        aria-label="Crear evento o sorteo"
        aria-expanded={abierto}
        className="flex size-12 items-center justify-center rounded-full bg-brand text-(--brand-primary-contrast) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        <Plus size={26} aria-hidden />
      </button>
      {abierto && (
        <div className="absolute bottom-full mb-3 w-44 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg dark:border-slate-800 dark:bg-slate-900">
          {opciones.map((o) => (
            <button
              key={o.ruta}
              type="button"
              onClick={() => {
                setAbierto(false)
                navigate(o.ruta)
              }}
              className={`${MOBILE_LINK} w-full text-slate-700 active:bg-slate-100 dark:text-slate-200 dark:active:bg-slate-800`}
            >
              {o.texto}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
