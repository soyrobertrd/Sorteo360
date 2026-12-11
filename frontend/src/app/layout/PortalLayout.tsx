import { Outlet } from 'react-router-dom'
import { PortalHeader } from './PortalHeader'
import { PortalFooter } from './PortalFooter'
import { MobileTabBar } from './ModuleMenu'
import { useBarraEventos } from './useModuleMenu'

export function PortalLayout() {
  const barra = useBarraEventos()
  return (
    <div
      className={`flex min-h-screen flex-col bg-background text-foreground transition-colors lg:h-screen dark:bg-card dark:text-foreground ${barra ? 'pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-0' : ''}`}
    >
      <PortalHeader />
      <main className="flex flex-1 flex-col justify-center py-4">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <Outlet />
        </div>
      </main>
      <PortalFooter />
      {barra && <MobileTabBar menu={barra} />}
    </div>
  )
}
