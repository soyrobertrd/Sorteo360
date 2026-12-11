import { useEffect, useRef } from 'react'
import QRCode from 'qrcode'

interface QrCodeCanvasProps {
  value: string
  size?: number
  className?: string
  ariaLabel?: string
}

/**
 * Renderiza un código QR escaneable real usando la librería `qrcode`.
 */
export function QrCodeCanvas({
  value,
  size = 160,
  className = '',
  ariaLabel = 'Código QR',
}: QrCodeCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !value) return
    QRCode.toCanvas(canvas, value, {
      width: size,
      margin: 2,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    }).catch(() => {
      // ignorar si falla el render en entorno sin canvas
    })
  }, [value, size])

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      aria-label={ariaLabel}
      data-qr-value={value}
      className={`rounded-lg bg-white ${className}`}
    />
  )
}
