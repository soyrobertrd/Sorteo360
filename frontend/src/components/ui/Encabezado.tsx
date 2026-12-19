import type { ReactNode } from 'react'

/** El encabezado de una página de gestión: título, una línea de contexto y sus acciones. */
export function Encabezado({
  titulo,
  descripcion,
  acciones,
}: {
  titulo: ReactNode
  descripcion?: ReactNode
  acciones?: ReactNode
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-800">
      <div className="min-w-0">
        <h1 className="font-sans text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
          {titulo}
        </h1>
        {descripcion && (
          <div className="mt-1 max-w-3xl text-sm text-slate-600 dark:text-slate-400">
            {descripcion}
          </div>
        )}
      </div>
      {acciones && <div className="flex flex-wrap items-center gap-2">{acciones}</div>}
    </header>
  )
}
