import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import type { VendorStaffMember, VendorWindow } from '@/api/types'
import { formatDateTime } from '@/lib/format'
import { FotoPersona } from './ArchivosProveedor'

function Qr({ texto }: { texto: string }) {
  const [src, setSrc] = useState('')
  useEffect(() => {
    void QRCode.toDataURL(texto, { margin: 1, width: 240 }).then(setSrc)
  }, [texto])
  return src ? (
    <img src={src} alt={`QR ${texto}`} className="h-32 w-32" />
  ) : (
    <div className="h-32 w-32" />
  )
}

/**
 * Las credenciales del personal aprobado de un proveedor, listas para imprimir: QR con el código
 * `V-…` (también se puede teclear), nombre, empresa, cargo y franjas.
 */
export function CredencialesProveedor({
  evento,
  proveedor,
  personal,
  franjas,
  franjasProveedor,
}: {
  evento: string
  proveedor: string
  personal: VendorStaffMember[]
  franjas: VendorWindow[]
  /** Las franjas del proveedor: las de quien no tiene propias. */
  franjasProveedor: string[]
}) {
  const franjasDe = (s: VendorStaffMember) => {
    const ids = s.windowIds?.length ? s.windowIds : franjasProveedor
    return franjas.filter((w) => ids.includes(w.id))
  }
  const aprobados = personal.filter((s) => s.status === 'approved')
  if (aprobados.length === 0)
    return <p className="text-sm text-slate-500">No hay personas aprobadas todavía.</p>
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 print:grid-cols-2">
      {aprobados.map((s) => (
        <article
          key={s.id}
          aria-label={`Credencial de ${s.fullName}`}
          className="flex break-inside-avoid gap-3 rounded-xl border-2 border-slate-300 bg-white p-3 text-slate-900"
        >
          <div className="flex shrink-0 flex-col items-center gap-2">
            {s.photoUrl && <FotoPersona persona={s} tamano="h-20 w-20" />}
            <Qr texto={s.credentialCode} />
          </div>
          <div className="min-w-0 space-y-0.5 text-sm">
            <p className="text-xs font-semibold text-slate-500">{evento} · Proveedor</p>
            <p className="text-lg leading-tight font-black">{s.fullName}</p>
            <p>{proveedor}</p>
            {s.position && <p className="text-slate-600">{s.position}</p>}
            <p className="font-mono text-xs">{s.credentialCode}</p>
            {franjasDe(s).map((w) => (
              <p key={w.id} className="text-xs text-slate-600">
                {w.name}: {formatDateTime(w.startsAt)} a {formatDateTime(w.endsAt)}
              </p>
            ))}
          </div>
        </article>
      ))}
    </div>
  )
}
