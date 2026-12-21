// Constantes y ayudas compartidas por el mock (salidas de mockClient.ts).
import { DoorListItem, EventoVisibility, MONTAJES_EVENTO, MontajeEvento, PagedResponse, VendorDocument, VendorInput, VendorStaffMember, type ApiErrorCode, type HandOverPrizeRequest, type ParticipantResponse, type PrizeDrawSummary, type PrizeDrawVoidCode, type PrizeResponse, type RaffleAttendeeResponse, type ReissueRaffleRequest, type TemplateListItem } from '../types'
import { ApiError } from '../client'
import { apiErrorCodeLabel } from '@/lib/labels'
import { esTelefonoValido } from '@/lib/validation/phone'
import { type MockAttendeeOverride, type MockDoorEntry } from './seed'
import { correoDeClave } from '@/lib/personIdentity'



export const LATENCY_MS = 250

// v2: semilla de fiestas navideñas; la v1 guardada (eventos del sistema anterior) se descarta.
// v3: la demo trae 50 presentes y 39 premios; una versión nueva descarta los datos guardados.
export const SORT_MOCK_PERSIST_KEY = 'sorteo360.mock.state.v4'

export const isBrowserPersist = (() => {
  try {
    return (
      typeof window !== 'undefined' &&
      typeof window.localStorage !== 'undefined' &&
      !import.meta.env?.VITEST
    )
  } catch {
    return false
  }
})()


/**
 * Las cuatro filas que siembra `TemplateSeed.cs`. Fase 1 no tiene create/update/delete, así
 * que el mock no las gestiona — solo las lista, igual que el servicio real.
 */
export const MOCK_TEMPLATES: TemplateListItem[] = [
  {
    templateKey: 'save_the_date',
    language: 'es',
    purpose: 'campaign',
    isCampaignSelectable: true,
    subject: 'Reserva la fecha: {{evento_nombre}}',
  },
  {
    templateKey: 'registration_invite',
    language: 'es',
    purpose: 'campaign',
    isCampaignSelectable: true,
    subject: 'Está invitado a {{evento_nombre}} — registro abierto',
  },
  {
    templateKey: 'direct_message',
    language: 'es',
    purpose: 'campaign',
    isCampaignSelectable: false,
    subject: '{{asunto}}',
  },
  {
    templateKey: 'registration_confirmation',
    language: 'es',
    purpose: 'transactional',
    isCampaignSelectable: false,
    subject: 'Confirmación de registro: {{evento_nombre}}',
  },
  {
    templateKey: 'event_cancelled',
    language: 'es',
    purpose: 'transactional',
    isCampaignSelectable: false,
    subject: 'Cancelado: {{evento_nombre}}',
  },
]


/**
 * Como el servicio (spec 03 §4.1): una campaña cuyo par plantilla-idioma no existe no se puede
 * renderizar, así que el alta, la edición y el lanzamiento la rechazan con 400.
 */
export function assertCampaignTemplate(templateKey: string, language: string): void {
  if (!MOCK_TEMPLATES.some((t) => t.templateKey === templateKey && t.language === language))
    throw rechazo('CAMPAIGN_TEMPLATE_NOT_FOUND', 400)
}


/** Una página de participantes, con el tope de 100 del servicio. */
export function participantsPage(
  rows: ParticipantResponse[],
  params: { page?: number; pageSize?: number },
): PagedResponse<ParticipantResponse> {
  const page = Math.max(params.page ?? 1, 1)
  const pageSize = Math.min(Math.max(params.pageSize ?? 20, 1), 100)
  return {
    items: structuredClone(rows.slice((page - 1) * pageSize, page * pageSize)),
    total: rows.length,
    page,
    pageSize,
  }
}


/**
 * La regla de `CampaignDirectMessage.Check`, con los valores ya resueltos: sin evento si y solo si
 * la plantilla es `direct_message`, y entonces con asunto y texto; una de evento no lleva ninguno.
 */
export function assertDirectMessageRule(campaign: {
  eventId: string | null
  templateKey: string
  subject?: string | null
  message?: string | null
}): void {
  const direct = campaign.templateKey === 'direct_message'
  const conTexto = campaign.subject != null || campaign.message != null
  const completo = Boolean(campaign.subject?.trim()) && Boolean(campaign.message?.trim())
  if ((campaign.eventId == null) !== direct || (direct ? !completo : conTexto))
    throw rechazo('CAMPAIGN_DIRECT_MESSAGE_MISMATCH', 400)
}


/**
 * Un rechazo con el mismo código y estado que emite el servicio, y con el texto que la
 * UI le pone a ese código: así el modo mock enseña exactamente lo que se ve en http.
 */
export function rechazo(code: ApiErrorCode, status = 409): ApiError {
  return new ApiError(apiErrorCodeLabel[code], status, undefined, code)
}


/**
 * events-service acepta solo un id IANA que resuelva; un id de Windows o inventado es
 * 400 `TIME_ZONE_UNKNOWN`. Intl conoce los mismos ids y rechaza los demás.
 */
export function assertTimeZone(timeZone: string): void {
  if (timeZone) {
    try {
      new Intl.DateTimeFormat('en', { timeZone })
      return
    } catch {
      // Intl no la conoce: el mismo rechazo que el servicio.
    }
  }
  throw rechazo('TIME_ZONE_UNKNOWN', 400)
}


export const VISIBILIDADES: readonly EventoVisibility[] = ['public', 'private']


/**
 * El validator de events-service rechaza una visibilidad fuera del conjunto con un 400 de campo,
 * sin código: el mensaje va sobre el control, no en el banner.
 */
export function assertVisibility(value: string | null | undefined): void {
  if (value == null || VISIBILIDADES.includes(value as EventoVisibility)) return
  const mensaje = `La visibilidad debe ser una de: ${VISIBILIDADES.join(', ')}.`
  throw new ApiError(mensaje, 400, { Visibility: [mensaje] })
}


/**
 * El montaje del salón como lo guarda el servicio: lo reconoce sin importar mayúsculas y lo
 * devuelve en su forma canónica. Un valor fuera de los seis, vacío incluido, es un 400 de campo.
 */
export function montajeDelSalon(value: string | null | undefined): MontajeEvento | null {
  if (value == null) return null
  const montaje = MONTAJES_EVENTO.find((m) => m.toLowerCase() === value.toLowerCase())
  if (montaje) return montaje
  const mensaje = `El montaje del salón debe ser uno de: ${MONTAJES_EVENTO.join(', ')}.`
  throw new ApiError(mensaje, 400, { SeatingLayout: [mensaje] })
}


/** Un 400 de campo sin código, con el texto del validator de crm-service. */

/** Como el servicio: el patrocinador en texto, recortado; en blanco es sin patrocinador. */
export function sponsorDeTexto(nombre: string | null | undefined): PrizeResponse['sponsor'] {
  const n = nombre?.trim().slice(0, 200)
  return n ? { companyName: n } : null
}


export function rechazoDeCampo(campo: string, mensaje: string): ApiError {
  return new ApiError(mensaje, 400, { [campo]: [mensaje] })
}


/** El teléfono de empresas y contactos, con la regla de `PhoneRules` de crm-service. */
export function assertTelefono(phone: string | null | undefined): void {
  if (!esTelefonoValido(phone))
    throw rechazoDeCampo(
      'Phone',
      'El campo [Phone] debe tener entre 7 y 20 caracteres, solo dígitos, espacios y + - ( ).',
    )
}


/**
 * El id con que el mock nombra a un asistente congelado. La fila del mock no trae id, y el correo es
 * único en la lista.
 */
export function mockAttendeeId(attendee: RaffleAttendeeResponse): string {
  return `att-${attendee.identityKey}`
}


/** Las seis autoridades de la reemisión, con el nombre y el tope del validator del servicio. */
export const REISSUE_FIELDS: [keyof ReissueRaffleRequest, string, number][] = [
  ['notaryName', 'El nombre del notario', 200],
  ['notaryIdentityDocument', 'El documento del notario', 100],
  ['witnessOneName', 'El nombre del primer testigo', 200],
  ['witnessOneIdentityDocument', 'El documento del primer testigo', 100],
  ['witnessTwoName', 'El nombre del segundo testigo', 200],
  ['witnessTwoIdentityDocument', 'El documento del segundo testigo', 100],
]


/** El tope del nombre y del cargo de un firmante del certificado, el del validator del servicio. */
export const CERTIFICATE_SIGNER_MAX_LENGTH = 100


/** La empresa para la regla por empresa: recortada y en minúsculas, sin la normalización del servicio. */
export function companyKey(company: string | null | undefined): string | null {
  const key = company?.trim().toLowerCase()
  return key ? key : null
}


/** Como el servicio, el sorteo guarda los suplentes por id; la respuesta solo lleva sus nombres. */
export type MockDraw = PrizeDrawSummary & { alternateAttendeeIds?: string[] }


/** Un boleto al azar de todos; gana su dueño, como PickByTickets del servicio. */
export function porBoletos<T extends { tickets?: number }>(from: T[]): T {
  let boleto = Math.floor(Math.random() * from.reduce((n, a) => n + (a.tickets ?? 1), 0))
  return from.find((a) => (boleto -= a.tickets ?? 1) < 0)!
}


/** Toma `count` al azar sin repetir, como PickAlternates del servicio. */
export function tomarAlAzar<T extends { tickets?: number }>(from: T[], count: number): T[] {
  const restantes = [...from]
  const elegidos: T[] = []
  while (elegidos.length < count && restantes.length > 0) {
    const elegido = porBoletos(restantes)
    restantes.splice(restantes.indexOf(elegido), 1)
    elegidos.push(elegido)
  }
  return elegidos
}


/** Base 32 de Crockford: sin I, L, O ni U, como el código del servicio (spec raffles/03 §2). */
export const REDEMPTION_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'


export function mockRedemptionCode(): string {
  const block = () =>
    Array.from(
      { length: 4 },
      () => REDEMPTION_ALPHABET[Math.floor(Math.random() * REDEMPTION_ALPHABET.length)],
    ).join('')
  return `RD-${block()}-${block()}`
}


/**
 * El código como lo compara el servicio: sin mayúsculas, guiones ni espacios, con O leída como 0 e
 * I o L como 1, y el prefijo `RD` opcional. Lo que no queda en ocho caracteres del alfabeto no
 * existe (spec raffles/03 §2.4).
 */
export function normalizeRedemptionCode(code: string): string | null {
  let key = code.toUpperCase().replace(/[-\s]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1')
  if (key.length === 10 && key.startsWith('RD')) key = key.slice(2)
  return key.length === 8 && [...key].every((c) => REDEMPTION_ALPHABET.includes(c)) ? key : null
}


/** Los dos campos de texto de la entrega, con el nombre y el tope del validator del servicio. */
export const HANDOVER_FIELDS: [keyof HandOverPrizeRequest & string, string, string, number][] = [
  [
    'receiverName',
    'El nombre de quien retira el premio es obligatorio.',
    'El nombre de quien retira no puede superar 200 caracteres.',
    200,
  ],
  [
    'receiverIdentityDocument',
    'El documento de identidad de quien retira el premio es obligatorio.',
    'El documento de identidad no puede superar 100 caracteres.',
    100,
  ],
]


export const VOID_CODES: readonly PrizeDrawVoidCode[] = ['absent', 'declined', 'ineligible', 'other']


/** El ajuste a mano sobre la puerta: como el servicio, solo la exclusión manual saca. */
export function classifyDoorEntry(
  entry: MockDoorEntry,
  manual: MockAttendeeOverride | undefined,
): RaffleAttendeeResponse {
  const exclusionReason = manual?.decision === 'excluded' ? ('manually_excluded' as const) : null
  return {
    email: correoDeClave(entry.identityKey),
    identityKey: entry.identityKey,
    tickets: entry.tickets ?? 1,
    firstName: entry.firstName,
    lastName: entry.lastName,
    company: entry.company,
    qualified: exclusionReason === null,
    exclusionReason,
    manualDecision: manual?.decision ?? null,
    overruledReason: null,
    manualNote: manual?.note ?? null,
    manualDecidedById: manual?.decidedById ?? null,
    manualDecidedAt: manual?.decidedAt ?? null,
  }
}


/** PRNG determinista (mulberry32), para generar filas de carga que no cambian entre corridas. */
export function mockMulberry32(seed: number) {
  let state = seed
  return function next(): number {
    state |= 0
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}


export function mockHashString(str: string): number {
  let hash = 2166136261
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}


/** Una entrada de demostración que existe sin haberse inscrito: `/publico/entrada/<este>`. */
export const MOCK_DEMO_QR = 'demo-entrada-0000000000000000000000000000000'


/** Una inscripción vista desde la puerta, con lo que el servicio usa para buscarla y no devuelve. */
export type MockDoorRegistration = Omit<DoorListItem, 'checkedInAt'> & {
  email: string
  qrCode: string | null
}


/** 32 bytes al azar en base64url, 43 caracteres, como el `qr_code` del servicio. */
export function mockQrCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}


/**
 * Una imagen con forma de QR, determinista por código. No es un QR legible: en modo mock no hay
 * servicio que genere el de verdad, y el código no sale del navegador.
 */
export function mockQrImage(qrCode: string): string {
  const n = 25
  const next = mockMulberry32(mockHashString(qrCode))
  const esGuia = (x: number, y: number) =>
    [
      [0, 0],
      [n - 7, 0],
      [0, n - 7],
    ].some(([gx, gy]) => {
      const dx = x - gx
      const dy = y - gy
      if (dx < 0 || dy < 0 || dx > 6 || dy > 6) return false
      return (
        dx === 0 || dy === 0 || dx === 6 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4)
      )
    })
  const enGuia = (x: number, y: number) =>
    (x < 8 && y < 8) || (x > n - 9 && y < 8) || (x < 8 && y > n - 9)
  let celdas = ''
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const negra = enGuia(x, y) ? esGuia(x, y) : next() < 0.5
      if (negra) celdas += `<rect x="${x}" y="${y}" width="1" height="1"/>`
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -2 ${n + 4} ${n + 4}" shape-rendering="crispEdges"><rect x="-2" y="-2" width="${n + 4}" height="${n + 4}" fill="#fff"/>${celdas}</svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}


  export function ultimoValido(
    accesos: { staffId: string; result: string; direction: string }[],
    staffId: string,
  ) {
    return [...accesos]
      .reverse()
      .find((a) => a.staffId === staffId && (a.result === 'allowed' || a.result === 'override'))
  }


  export function validarProveedor(body: VendorInput): void {
    if (!body.name.trim() || body.name.trim().length > 120) throw rechazo('VENDOR_INVALID', 400)
    if (body.maxStaff < 1 || body.maxStaff > 500) throw rechazo('VENDOR_INVALID', 400)
    if (body.contactEmail && !body.contactEmail.includes('@')) throw rechazo('VENDOR_INVALID', 400)
  }


  // Fotos y documentos: las mismas reglas que el servicio. La foto se guarda achicada en el estado;
  // el documento vive solo mientras dure la pestaña (un PDF no cabe en localStorage).
  export async function fotoDe(file: File): Promise<string> {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
      throw rechazoDeCampo('File', 'La foto tiene que ser JPG, PNG o WebP.')
    if (file.size > 25 * 1024 * 1024) throw rechazo('FILE_TOO_LARGE', 400)
    return reducirImagen(file, 400)
  }


  export function documentoDe(
    v: { documentos?: VendorDocument[] },
    body: { name: string; expiresOn: string | null; file: File },
  ): VendorDocument {
    if ((v.documentos ?? []).length >= 10) throw rechazo('VENDOR_DOCUMENT_LIMIT', 400)
    if (body.file.size > 25 * 1024 * 1024) throw rechazo('FILE_TOO_LARGE', 400)
    if (!/^(application\/pdf|image\/(jpeg|png|webp))$/.test(body.file.type))
      throw rechazo('FILE_TYPE_NOT_ALLOWED', 400)
    const name = body.name.trim() || body.file.name.replace(/\.[^.]+$/, '')
    const d: VendorDocument = {
      id: crypto.randomUUID(),
      name: name.slice(0, 120),
      expiresOn: body.expiresOn,
      fileName: body.file.name,
      contentType: body.file.type,
      url: URL.createObjectURL(body.file),
      createdAt: new Date().toISOString(),
    }
    ;(v.documentos ??= []).push(d)
    return d
  }


  export function personaDe(v: { personal: VendorStaffMember[] }, staffId: string) {
    const s = v.personal.find((x) => x.id === staffId)
    if (!s) throw rechazo('VENDOR_STAFF_NOT_FOUND', 404)
    return s
  }


  /** Como `PersonText.NormalizeId`: solo letras y cifras, en mayúsculas y sin ceros a la izquierda. */
  export function idNormalizado(id: string | null | undefined): string | null {
    const solo = (id ?? '').replace(/[^A-Za-z0-9]/g, '').toUpperCase()
    if (!solo) return null
    return solo.replace(/^0+/, '') || '0'
  }


/** La imagen achicada a `lado` px en su lado mayor. PNG y WebP conservan la transparencia. */
export async function reducirImagen(file: File, lado: number): Promise<string> {
  const bitmap = await createImageBitmap(file)
  const escala = Math.min(1, lado / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * escala)
  canvas.height = Math.round(bitmap.height * escala)
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return file.type === 'image/jpeg'
    ? canvas.toDataURL('image/jpeg', 0.82)
    : canvas.toDataURL(file.type === 'image/webp' ? 'image/webp' : 'image/png')
}
