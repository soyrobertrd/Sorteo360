import { ApiError } from '@/api/client'
import type {
  EntryRule,
  InvoicePromo,
  InvoiceQueue,
  InvoiceQueueFilter,
  InvoiceQueueItem,
  InvoiceStatusView,
  SubmitInvoiceRequest,
} from '@/api/types'

interface StoredInvoice extends Omit<InvoiceQueueItem, 'flags'> {
  eventId: string
  trackingCode: string
  ticketNumber: string | null
  file: string
}

const STORAGE_KEY = 'sorteo360.mock.invoices.v1'
const NCF = /^(B\d{10}|E\d{12})$/
const conflict = (message: string, code: string) => new ApiError(message, 409, undefined, code)
const digits = (value: string) => value.replace(/[\s\-()+]/g, '')

const dataUrl = (file: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })

type Person = { fullName: string; email?: string | null }

const nameKey = (name: string) =>
  name
    .normalize('NFD')
    .replace(/\p{Mn}/gu, '')
    .trim()
    .replace(/\s+/g, ' ')
    .toUpperCase()

export const samePerson = (holder: Person, sender: Person) =>
  nameKey(holder.fullName) === nameKey(sender.fullName) &&
  (!holder.email || holder.email.toLowerCase() === sender.email?.toLowerCase())

/** El portal de facturas en modo mock, con las reglas y los `code` del servicio. */
export class InvoiceMockStore {
  private data: {
    promos: Record<string, InvoicePromo>
    rules: Record<string, EntryRule>
    invoices: StoredInvoice[]
  }

  constructor() {
    this.data = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') ?? {
      promos: {},
      rules: {},
      invoices: [],
    }
  }

  private save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data))
    } catch {
      // shortcut: la demo sigue en memoria si las fotos llenan localStorage.
    }
  }

  rule(eventId: string): EntryRule | undefined {
    return this.data.rules[eventId]
  }

  saveRule(eventId: string, rule: EntryRule) {
    this.data.rules[eventId] = { ...rule }
    this.save()
  }

  promo(eventId: string): InvoicePromo {
    const promo = this.data.promos[eventId]
    if (!promo)
      throw new ApiError(
        'No hay una promoción en este evento.',
        404,
        undefined,
        'INVOICE_PROMO_NOT_FOUND',
      )
    return { ...promo }
  }

  savePromo(eventId: string, promo: InvoicePromo): InvoicePromo {
    if (new Date(promo.endsAt) <= new Date(promo.startsAt))
      throw new ApiError('Revisa los datos.', 400, {
        endsAt: ['El cierre debe ser posterior al inicio.'],
      })
    if (!promo.termsText.trim())
      throw new ApiError('Revisa los datos.', 400, { termsText: ['Las bases son obligatorias.'] })
    this.data.promos[eventId] = { ...promo, termsText: promo.termsText.trim() }
    this.save()
    return this.promo(eventId)
  }

  async submit(eventId: string, body: SubmitInvoiceRequest): Promise<string> {
    const promo = this.promo(eventId)
    const now = new Date()
    if (now < new Date(promo.startsAt) || now > new Date(promo.endsAt))
      throw conflict('La promoción no está recibiendo facturas.', 'INVOICE_PROMO_CLOSED')

    const errors: Record<string, string[]> = {}
    const ncf = body.ncf.trim().toUpperCase()
    const cedula = digits(body.cedula)
    let phone = digits(body.phone)
    if (phone.length === 11 && phone.startsWith('1')) phone = phone.slice(1)
    if (!NCF.test(ncf)) errors.ncf = ['El NCF no es válido (ejemplo: B0100000123).']
    if (!(body.amount > 0)) errors.amount = ['El monto debe ser mayor que cero.']
    if (!body.fullName.trim()) errors.fullName = ['El nombre es obligatorio.']
    if (!/^\d{11}$/.test(cedula)) errors.cedula = ['La cédula tiene 11 dígitos.']
    if (!/^\d{10}$/.test(phone)) errors.phone = ['El teléfono tiene 10 dígitos.']
    if (!/^[^\s@]+@[^\s@]+$/.test(body.email.trim())) errors.email = ['El correo no es válido.']
    if (!body.consentAccepted) errors.consentAccepted = ['Debes aceptar las bases de la promoción.']
    if (body.file.size === 0 || body.file.size > 8 * 1024 * 1024)
      errors.file = ['Adjunta la foto o el PDF de la factura (máximo 8 MB).']
    else if (!/^(image\/(jpeg|png|webp)|application\/pdf)$/.test(body.file.type))
      errors.file = ['Solo se admiten fotos JPG, PNG, WEBP o PDF.']
    if (Object.keys(errors).length > 0)
      throw new ApiError('Revisa los datos.', 400, errors, 'INVOICE_INVALID')

    if (
      this.data.invoices.some(
        (i) => i.eventId === eventId && i.ncf === ncf && i.status !== 'rejected',
      )
    )
      throw conflict('Esa factura ya está registrada.', 'INVOICE_DUPLICATE')
    if (
      this.data.invoices.filter((i) => i.eventId === eventId && i.status === 'pending').length >=
      1000
    )
      throw conflict(
        'Hay demasiadas facturas en revisión. Intenta más tarde.',
        'INVOICE_QUEUE_FULL',
      )

    const code = `FAC-${crypto.randomUUID().replace(/-/g, '').slice(0, 10).toUpperCase()}`
    this.data.invoices.push({
      id: crypto.randomUUID(),
      eventId,
      trackingCode: code,
      ncf,
      amount: body.amount,
      fullName: body.fullName.trim(),
      cedula,
      phone,
      email: body.email.trim().toLowerCase(),
      status: 'pending',
      rejectReason: null,
      tickets: 0,
      ticketNumber: null,
      createdAt: now.toISOString(),
      file: await dataUrl(body.file),
    })
    this.save()
    return code
  }

  status(eventId: string, trackingCode: string): InvoiceStatusView {
    const found = this.data.invoices.find(
      (i) => i.eventId === eventId && i.trackingCode === trackingCode,
    )
    if (!found)
      throw new ApiError('No hay una factura con esos datos.', 404, undefined, 'INVOICE_NOT_FOUND')
    const { ncf, amount, status, rejectReason, tickets, ticketNumber, createdAt } = found
    return {
      trackingCode,
      ncf,
      amount,
      status,
      rejectReason,
      tickets,
      ticketNumber,
      createdAt,
    }
  }

  list(
    eventId: string,
    filter: InvoiceQueueFilter,
    holder: (i: StoredInvoice) => Person | undefined,
  ): InvoiceQueue {
    const promo = this.data.promos[eventId]
    const all = this.data.invoices.filter((i) => i.eventId === eventId)
    const flags = (i: StoredInvoice) => {
      const found: InvoiceQueueItem['flags'] = []
      if (i.status !== 'pending') return found
      if (promo?.highAmountFlag && i.amount > promo.highAmountFlag) found.push('high_amount')
      const since = new Date(i.createdAt).getTime() - 86_400_000
      const today = all.filter(
        (o) =>
          o.cedula === i.cedula &&
          new Date(o.createdAt).getTime() > since &&
          o.createdAt <= i.createdAt,
      )
      if (promo?.dailyFlagThreshold && today.length > promo.dailyFlagThreshold)
        found.push('many_today')
      if (all.some((o) => o.status === 'rejected' && o.ncf === i.ncf)) found.push('repeated_ncf')
      const inRoster = holder(i)
      if (
        (inRoster && !samePerson(inRoster, i)) ||
        all.some((o) => o.status !== 'rejected' && o.cedula === i.cedula && !samePerson(o, i))
      )
        found.push('holder_mismatch')
      return found
    }
    const items = all.map((i) => ({ ...i, flags: flags(i) }))
    const count = (status: string) => items.filter((i) => i.status === status).length
    return {
      pending: count('pending'),
      approved: count('approved'),
      rejected: count('rejected'),
      suspicious: items.filter((i) => i.flags.length > 0).length,
      items: items.filter((i) =>
        filter === 'suspicious' ? i.flags.length > 0 : i.status === filter,
      ),
    }
  }

  pendingInvoice(eventId: string, id: string): StoredInvoice {
    const found = this.data.invoices.find((i) => i.eventId === eventId && i.id === id)
    if (!found)
      throw new ApiError('No hay una factura con esos datos.', 404, undefined, 'INVOICE_NOT_FOUND')
    if (found.status !== 'pending')
      throw conflict('Esa factura ya fue revisada.', 'INVOICE_ALREADY_REVIEWED')
    return found
  }

  file(eventId: string, id: string): string {
    const found = this.data.invoices.find((i) => i.eventId === eventId && i.id === id)
    if (!found || found.status === 'rejected')
      throw new ApiError('No hay una factura con esos datos.', 404, undefined, 'INVOICE_NOT_FOUND')
    return found.file
  }

  approve(invoice: StoredInvoice, ncf: string, amount: number, tickets: number, number: string) {
    Object.assign(invoice, {
      ncf,
      amount,
      tickets,
      ticketNumber: number,
      status: 'approved',
    })
    this.save()
  }

  reject(eventId: string, id: string, reason: string) {
    const invoice = this.pendingInvoice(eventId, id)
    if (!reason.trim())
      throw new ApiError('Revisa los datos.', 400, { reason: ['El motivo es obligatorio.'] })
    Object.assign(invoice, { status: 'rejected', rejectReason: reason.trim(), file: '' })
    this.save()
  }
}
