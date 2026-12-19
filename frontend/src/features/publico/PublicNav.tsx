import { NavLink } from 'react-router-dom'
import { List, CalendarDays } from 'lucide-react'

/**
 * Navegación propia del portal público: las pestañas de la cartelera.
 */
const TABS = [
  { to: '/publico/eventos', label: 'Próximos eventos', icon: List },
  { to: '/publico/calendario', label: 'Calendario', icon: CalendarDays },
]

export function PublicNav() {
  return (
    <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
      <nav className="flex w-fit items-center gap-2">
        {TABS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-bold transition-colors ${
                isActive
                  ? 'border-brand-deep bg-brand-deep text-white'
                  : 'border-transparent bg-card text-muted-foreground shadow-sm hover:text-foreground'
              }`
            }
          >
            <Icon size={14} />
            {label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
