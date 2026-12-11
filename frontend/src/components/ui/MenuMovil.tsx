import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import { useClickOutside } from '@/lib/useClickOutside'

const ENLACES_SITIO = [
  ['/', 'Inicio'],
  ['/#funciones', 'Funciones'],
  ['/#como-funciona', 'Cómo funciona'],
  ['/sorteos', 'Eventos y formatos'],
  ['/sorteo-gratis', 'Sorteo gratis'],
  ['/?demo=1', 'Solicitar una demo'],
  ['/terminos', 'Términos de uso'],
  ['/privacidad', 'Privacidad'],
  ['/app', 'Entrar'],
] as const

/**
 * La hamburguesa de las páginas sin login, hasta `lg`. El botón toma el color de la cabecera que
 * lo contiene.
 */
export function MenuMovil({
  enlaces = ENLACES_SITIO,
  className = '',
}: {
  enlaces?: readonly (readonly [to: string, texto: string])[]
  className?: string
}) {
  const [abierto, setAbierto] = useState(false)
  const caja = useRef<HTMLDivElement>(null)
  const boton = useRef<HTMLButtonElement>(null)
  const { key } = useLocation()
  useClickOutside(caja, () => setAbierto(false), abierto)
  useEffect(() => setAbierto(false), [key])

  return (
    <div
      ref={caja}
      className="relative lg:hidden"
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || !abierto) return
        setAbierto(false)
        boton.current?.focus()
      }}
    >
      <button
        ref={boton}
        type="button"
        onClick={() => setAbierto((v) => !v)}
        aria-label={abierto ? 'Cerrar el menú' : 'Abrir el menú'}
        aria-expanded={abierto}
        className={`flex size-11 items-center justify-center rounded-xl hover:bg-current/10 focus-visible:outline-2 focus-visible:outline-current ${className}`}
      >
        {abierto ? <X size={22} aria-hidden /> : <Menu size={22} aria-hidden />}
      </button>
      {abierto && (
        <nav
          aria-label="Menú"
          className="absolute right-0 top-full z-50 mt-2 w-60 rounded-xl border border-border bg-card p-1.5 text-foreground shadow-xl"
        >
          {enlaces.map(([to, texto]) => (
            <Link
              key={to}
              to={to}
              onClick={() => setAbierto(false)}
              className="flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold hover:bg-muted focus-visible:outline-2 focus-visible:outline-brand"
            >
              {texto}
            </Link>
          ))}
        </nav>
      )}
    </div>
  )
}
