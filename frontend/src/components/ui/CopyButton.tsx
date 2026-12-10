import { useEffect, useRef, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { Button, type ButtonProps } from './Button'

/**
 * Botón que copia un texto al portapapeles y confirma con "¡Copiado!" un par de
 * segundos. Reemplaza el estado `copied` + `setTimeout` copiado a mano en el detalle
 * de evento y en convocatorias.
 */
export function CopyButton({
  value,
  label = 'Copiar enlace',
  copiedLabel = '¡Copiado!',
  variant = 'outline',
  size = 'sm',
  className,
  ...rest
}: {
  value: string
  label?: string
  copiedLabel?: string
} & Omit<ButtonProps, 'onClick' | 'children'>) {
  const [estado, setEstado] = useState<'listo' | 'copiado' | 'fallo'>('listo')
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => () => clearTimeout(timer.current), [])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setEstado('copiado')
    } catch {
      // Portapapeles bloqueado: se dice, en vez de fingir que se copió.
      setEstado('fallo')
    }
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setEstado('listo'), 2000)
  }

  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      onClick={copy}
      className={className}
      {...rest}
    >
      {estado === 'copiado' ? (
        <Check size={14} className="mr-1.5 text-emerald-600" />
      ) : (
        <Copy size={14} className="mr-1.5" />
      )}
      <span aria-live="polite">
        {estado === 'copiado' ? copiedLabel : estado === 'fallo' ? 'No se pudo copiar' : label}
      </span>
    </Button>
  )
}
