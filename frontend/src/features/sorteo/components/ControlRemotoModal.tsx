import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { ExternalLink } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { rutaControl, rutaPantallaPremio } from '../proyeccion'

/**
 * Cómo se conecta el teléfono del presentador: escanea el QR, entra con su usuario (uno con
 * permiso de sortear) y desde ahí sortea. La pantalla del premio se abre en otra pantalla o TV.
 */
export function ControlRemotoModal({ eventId, onClose }: { eventId: string; onClose: () => void }) {
  const url = `${window.location.origin}${rutaControl(eventId)}`
  const [qr, setQr] = useState<string | null>(null)
  useEffect(() => {
    void QRCode.toDataURL(url, { width: 260, margin: 2 }).then(setQr)
  }, [url])

  return (
    <Modal title="Control remoto del presentador" onClose={onClose} width="sm:max-w-md">
      <div className="space-y-4 text-sm">
        <p className="text-slate-600 dark:text-slate-300">
          Escanea el código con el teléfono del presentador y entra con un usuario que pueda
          sortear. Desde el teléfono se elige el premio y se sortea; esta consola y el proyector lo
          muestran.
        </p>
        {qr && (
          <img
            src={qr}
            alt="Código QR del control remoto"
            className="mx-auto h-56 w-56 rounded-lg border border-slate-200"
          />
        )}
        <p className="break-all rounded-md bg-muted px-3 py-2 text-center font-mono text-xs">
          {url}
        </p>
        <a
          href={rutaPantallaPremio(eventId)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 font-semibold text-brand hover:underline"
        >
          <ExternalLink className="h-4 w-4" aria-hidden /> Abrir la pantalla del premio
        </a>
      </div>
    </Modal>
  )
}
