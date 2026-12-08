import type { VendorAccessEntry, VendorStaffInput } from '@/api/types'

/** Las credenciales de proveedor empiezan por `V-`: van al registro de proveedores, no al padrón. */
export const esCredencialDeProveedor = (code: string) => /^V-[A-Z0-9]{6,}$/i.test(code.trim())

/** Lee la plantilla (o cualquier hoja con esas columnas; "Cédula" vale por "ID"). */
export function filasDeHoja(hoja: Record<string, unknown>[]): VendorStaffInput[] {
  const valor = (fila: Record<string, unknown>, ...nombres: string[]) => {
    const clave = Object.keys(fila).find((k) =>
      nombres.some((n) => k.trim().toLowerCase() === n.toLowerCase()),
    )
    const v = clave ? String(fila[clave] ?? '').trim() : ''
    return v || null
  }
  return hoja
    .map((f) => ({
      fullName: valor(f, 'Nombre', 'Nombre completo') ?? '',
      idNumber: valor(f, 'ID', 'Cédula', 'Cedula', 'Documento') ?? '',
      position: valor(f, 'Cargo', 'Puesto'),
      phone: valor(f, 'Teléfono', 'Telefono'),
      plate: valor(f, 'Placa'),
    }))
    .filter((f) => f.fullName || f.idNumber)
}

export interface HorasPersona {
  vendorName: string
  staffName: string
  minutos: number
  /** Entró y no tiene salida registrada: esas horas no se cuentan. */
  adentro: boolean
}

/**
 * Horas trabajadas por persona a partir del historial: cada entrada válida (permitida o dejada
 * pasar) se cierra con la siguiente salida. Una entrada sin salida no suma.
 */
export function horasTrabajadas(log: VendorAccessEntry[]): HorasPersona[] {
  const porPersona = new Map<string, HorasPersona & { desde: number | null }>()
  const validos = log
    .filter((e) => e.result === 'allowed' || e.result === 'override')
    .sort((a, b) => a.at.localeCompare(b.at))
  for (const e of validos) {
    const p = porPersona.get(e.staffId) ?? {
      vendorName: e.vendorName,
      staffName: e.staffName,
      minutos: 0,
      adentro: false,
      desde: null,
    }
    const t = Date.parse(e.at)
    if (e.direction === 'in') p.desde ??= t
    else if (p.desde !== null) {
      p.minutos += Math.round((t - p.desde) / 60_000)
      p.desde = null
    }
    p.adentro = p.desde !== null
    porPersona.set(e.staffId, p)
  }
  return [...porPersona.values()]
    .map((p) => ({
      vendorName: p.vendorName,
      staffName: p.staffName,
      minutos: p.minutos,
      adentro: p.adentro,
    }))
    .sort(
      (a, b) => a.vendorName.localeCompare(b.vendorName) || a.staffName.localeCompare(b.staffName),
    )
}

/** Minutos como "5 h 07 min". */
export const horasYMinutos = (minutos: number) =>
  `${Math.floor(minutos / 60)} h ${String(minutos % 60).padStart(2, '0')} min`

/** Hoy como `yyyy-MM-dd` en la hora del equipo (una fecha sin hora no tiene zona). */
const hoyLocal = (ahora: Date) =>
  `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, '0')}-${String(ahora.getDate()).padStart(2, '0')}`

/** Un documento vale todo el día en que vence; al día siguiente está vencido. */
export function estadoDocumento(
  expiresOn: string | null,
  ahora = new Date(),
): 'vigente' | 'vencido' | 'sin_vencimiento' {
  if (!expiresOn) return 'sin_vencimiento'
  return expiresOn < hoyLocal(ahora) ? 'vencido' : 'vigente'
}

/** `2026-12-20` → `20/12/2026`, sin pasar por `Date` (que la correría un día por la zona). */
export const fechaCorta = (fecha: string) => fecha.split('-').reverse().join('/')
