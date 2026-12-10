import type { ReactNode } from 'react'
import { PantallaPartida } from '@/components/ui/PantallaPartida'

/** El marco de las páginas anónimas de la cuenta: crear y activar. */
export function CuentaLayout({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <PantallaPartida
      contexto={
        <>
          <p className="text-3xl font-black tracking-tight text-balance lg:text-5xl">
            Tu primer sorteo en vivo empieza aquí
          </p>
          <ul className="mt-6 space-y-3 text-white/80">
            <li>La cuenta empieza en el plan Gratis.</li>
            <li>El enlace de activación vence en 24 horas.</li>
          </ul>
        </>
      }
    >
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 sm:p-8">
        <h1 className="text-2xl font-black text-balance">{titulo}</h1>
        <div className="mt-6">{children}</div>
      </div>
    </PantallaPartida>
  )
}
