import { LoyaltyCampaignsPanel } from './index'

export function FidelidadPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Campañas de fidelidad
        </h1>
        <p className="text-sm text-muted-foreground">
          Administra campañas de puntos, consulta saldos de participantes y registra o anula
          movimientos.
        </p>
      </div>

      <LoyaltyCampaignsPanel />
    </div>
  )
}
