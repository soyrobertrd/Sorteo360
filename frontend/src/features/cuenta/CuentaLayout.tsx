import type { ReactNode } from 'react'
import { Check } from 'lucide-react'
import { PantallaPartida } from '@/components/ui/PantallaPartida'

/** El marco de las páginas anónimas de la cuenta: crear y activar. */
export function CuentaLayout({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <PantallaPartida
      contexto={
        <>
          <p className="text-4xl font-black tracking-tight text-balance lg:text-6xl">
            Tu primer sorteo en vivo empieza aquí
          </p>
          <ul className="mt-8 space-y-3 text-white/85">
            {[
              'La cuenta empieza en el plan Gratis',
              'El enlace de activación vence en 24 horas',
              'Cambias de plan cuando lo necesites',
            ].map((t) => (
              <li key={t} className="flex items-center gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-accent text-brand-night">
                  <Check size={16} strokeWidth={3} aria-hidden />
                </span>
                {t}
              </li>
            ))}
          </ul>
        </>
      }
    >
      <div className="w-full max-w-md rounded-3xl bg-card p-6 shadow-xl sm:p-8">
        <h1 className="text-3xl font-black tracking-tight text-balance">{titulo}</h1>
        <div className="mt-6">{children}</div>
      </div>
    </PantallaPartida>
  )
}
