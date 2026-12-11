import { useAuth } from '@/auth/AuthProvider'
import { useFeatureSwitches } from '@/features/admin/hooks'
import { CATALOGUE_BY_KEY } from '@/features/admin/featureCatalogue'
import { menuOf, type SidebarEntry, type SidebarMenu } from '@/features/admin/sidebarMenus'

/** Las entradas que este usuario ve: las de su rol y con su interruptor encendido. */
export function useVisibleEntries(menu: SidebarMenu): readonly SidebarEntry[] {
  const { hasRole } = useAuth()
  const { isEnabled } = useFeatureSwitches()
  return menu.entries.filter(
    (entry) => (!entry.role || hasRole(entry.role)) && (!entry.key || isEnabled(entry.key)),
  )
}

/** Las entradas del menú en el teléfono: la de inicio y las visibles. */
export function useMobileEntries(menu: SidebarMenu): readonly SidebarEntry[] {
  return [menu.dashboard, ...useVisibleEntries(menu)]
}

/**
 * La barra inferior del teléfono es la de Eventos y sorteos en todo el panel, no la del módulo
 * abierto. `null` para quien no tiene ese módulo.
 */
export function useBarraEventos(): SidebarMenu | null {
  const { canAccessModule } = useAuth()
  const { isEnabled } = useFeatureSwitches()
  return canAccessModule('sorteo') && isEnabled('sorteo') ? menuOf(CATALOGUE_BY_KEY.sorteo) : null
}
