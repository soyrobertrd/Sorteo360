// Mock: facturas. Métodos de MockApiClient (se montan en el prototipo desde mockClient.ts).
import { InvoiceMockStore, samePerson } from './invoiceMock'
import { ApiError } from '../client'
import {
  EntryHistoryItem,
  EntryRule,
  InvoicePromo,
  InvoicePromoInfo,
  InvoiceQueue,
  InvoiceQueueFilter,
  InvoiceStatusView,
  SubmitInvoiceRequest,
  type RaffleTicketChange,
} from '../types'
import { ROLES } from '@/auth/roles'
import { getPlanDefinition, planPorClave } from '@/features/cuenta/planes'
import { rechazo, rechazoDeCampo } from './mockShared'
import type { MockApiClient } from './mockClient'

export const facturasMock = {
  invoices(this: MockApiClient): InvoiceMockStore {
    return (this.invoiceStore ??= new InvoiceMockStore())
  },

  ensureInvoicePortal(this: MockApiClient): void {
    const on = (key: string) => this.featureSwitches.some((r) => r.key === key && r.enabled)
    if (!on('sorteo.invoices') || !on('sorteo.weighted-tickets'))
      throw new ApiError(
        'El sorteo por facturas todavía no está activado.',
        403,
        undefined,
        'FEATURE_DISABLED',
      )
  },

  async getInvoicePromoInfo(this: MockApiClient, eventId: string): Promise<InvoicePromoInfo> {
    await this.delay()
    this.ensureInvoicePortal()
    const promo = this.invoices().promo(eventId)
    const now = new Date()
    return {
      eventName: this.eventos.find((e) => e.id === eventId)?.name ?? 'Evento',
      amountPerTicket: this.invoices().rule(eventId)?.amountPerTicket ?? null,
      startsAt: promo.startsAt,
      endsAt: promo.endsAt,
      termsText: promo.termsText,
      isOpen: now >= new Date(promo.startsAt) && now <= new Date(promo.endsAt),
    }
  },

  async submitInvoice(
    this: MockApiClient,
    eventId: string,
    body: SubmitInvoiceRequest,
  ): Promise<{ trackingCode: string }> {
    await this.delay()
    this.ensureInvoicePortal()
    return { trackingCode: await this.invoices().submit(eventId, body) }
  },

  async getInvoiceStatus(
    this: MockApiClient,
    eventId: string,
    trackingCode: string,
  ): Promise<InvoiceStatusView> {
    await this.delay()
    this.ensureInvoicePortal()
    return this.invoices().status(eventId, trackingCode)
  },

  async getInvoicePromo(this: MockApiClient, eventId: string): Promise<InvoicePromo> {
    await this.delay()
    return this.invoices().promo(eventId)
  },

  async saveInvoicePromo(
    this: MockApiClient,
    eventId: string,
    promo: InvoicePromo,
  ): Promise<InvoicePromo> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    this.ensureInvoicePortal()
    return this.invoices().savePromo(eventId, promo)
  },

  async listInvoices(
    this: MockApiClient,
    eventId: string,
    filter: InvoiceQueueFilter,
  ): Promise<InvoiceQueue> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    return this.invoices().list(eventId, filter, (i) =>
      (this.raffleParticipants[this.padronDe(eventId)] ?? []).find(
        (p) => p.employeeCode === i.cedula || p.email === i.email,
      ),
    )
  },

  async getInvoiceFile(this: MockApiClient, eventId: string, invoiceId: string): Promise<Blob> {
    await this.delay()
    return (await fetch(this.invoices().file(eventId, invoiceId))).blob()
  },

  async approveInvoice(
    this: MockApiClient,
    eventId: string,
    invoiceId: string,
    body: { ncf: string; amount: number; confirmHolder?: boolean },
  ): Promise<{ tickets: number }> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    this.ensureInvoicePortal()
    const invoice = this.invoices().pendingInvoice(eventId, invoiceId)
    const rule = this.invoices().rule(eventId)
    if (!rule?.amountPerTicket)
      throw new ApiError(
        'Falta la regla de boletos por monto en este evento.',
        409,
        undefined,
        'ENTRY_RULE_MISSING',
      )
    const roster = () => this.raffleParticipants[this.padronDe(eventId)] ?? []
    const mine = () =>
      roster().find((p) => p.employeeCode === invoice.cedula || p.email === invoice.email)
    const holder = mine()
    if (!body.confirmHolder && holder && !samePerson(holder, invoice))
      throw new ApiError(
        `Los boletos irían a ${holder.fullName} (${holder.email}), que ya está en el sorteo con esa cédula o correo y no coincide con quien envió la factura.`,
        409,
        undefined,
        'INVOICE_HOLDER_MISMATCH',
      )
    const current = holder?.tickets ?? 0
    const tickets = Math.max(
      0,
      Math.min(
        Math.floor(body.amount / rule.amountPerTicket),
        rule.maxTicketsPerEntry ?? 10_000,
        (rule.maxTicketsPerPerson ?? 10_000) - current,
      ),
    )
    if (tickets > 0)
      this.importarPadron(eventId, {
        participants: [
          {
            fullName: invoice.fullName,
            email: invoice.email,
            employeeCode: invoice.cedula,
            phone: invoice.phone,
            tickets: current + tickets,
          },
        ],
        replaceExisting: false,
      })
    this.invoices().approve(invoice, body.ncf, body.amount, tickets, mine()?.ticketNumber ?? '')
    return { tickets }
  },

  async rejectInvoice(
    this: MockApiClient,
    eventId: string,
    invoiceId: string,
    reason: string,
  ): Promise<void> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    this.invoices().reject(eventId, invoiceId, reason)
  },

  async getEntryRule(this: MockApiClient, eventId: string): Promise<EntryRule> {
    await this.delay()
    return structuredClone(
      this.invoices().rule(eventId) ?? {
        amountPerTicket: null,
        pointsPerTicket: null,
        maxTicketsPerEntry: null,
        maxTicketsPerPerson: null,
      },
    )
  },

  async saveEntryRule(this: MockApiClient, eventId: string, rule: EntryRule): Promise<EntryRule> {
    await this.delay()
    if (rule.amountPerTicket == null && rule.pointsPerTicket == null)
      throw rechazoDeCampo('amountPerTicket', 'Indique el monto o los puntos que valen un boleto.')
    const on = (key: string) => this.featureSwitches.some((r) => r.key === key && r.enabled)
    if (!(on('api.entries') || on('sorteo.invoices')) || !on('sorteo.weighted-tickets'))
      throw new ApiError(
        'La API de facturas y puntos todavía no está activada.',
        403,
        undefined,
        'FEATURE_DISABLED',
      )
    const plan = this.currentAccountRecord().plan
    if (
      !(on('sorteo.invoices') || getPlanDefinition(plan).features.api) ||
      !planPorClave(plan).sorteoPonderado
    )
      throw rechazo('PLAN_FEATURE_NOT_INCLUDED', 403)
    this.invoices().saveRule(eventId, rule)
    return structuredClone(rule)
  },

  async listRaffleEntries(this: MockApiClient): Promise<EntryHistoryItem[]> {
    await this.delay()
    return []
  },

  async listRaffleTicketHistory(
    this: MockApiClient,
    eventId: string,
  ): Promise<RaffleTicketChange[]> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    return structuredClone(this.ticketChanges[this.padronDe(eventId)] ?? [])
  },
}

export type FacturasMock = typeof facturasMock
