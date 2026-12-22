// Mock: contactos. Métodos de MockApiClient (se montan en el prototipo desde mockClient.ts).
import {
  ContactClassificationResponse,
  ContactImportResult,
  ContactInput,
  ContactListDetailResponse,
  ContactListResponse,
  ContactRequest,
  ContactResponse,
  CrmPagedResponse,
  ListContactsParams,
} from '../types'
import { type MockContactList } from './seed'
import { ApiError } from '../client'
import { rechazo, rechazoDeCampo } from './mockShared'
import type { MockApiClient } from './mockClient'

export const contactosMock = {
  // ---------- Empresas (crm-service) ----------

  // ---------- Contactos (crm-service) ----------

  /** Paginado y búsqueda del lado del servidor, tal como los hace `ContactReader`. */
  async listContacts(
    this: MockApiClient,
    params: ListContactsParams,
  ): Promise<CrmPagedResponse<ContactResponse>> {
    await this.delay()
    const page = Math.max(params.page ?? 1, 1)
    const pageSize = Math.min(Math.max(params.pageSize ?? 20, 1), 100)
    const term = params.search?.trim().toLowerCase() ?? ''
    // Como `ContactReader`: códigos exactos, varios combinados con OR.
    if ((params.id?.length ?? 0) > 100)
      throw rechazoDeCampo('Id', 'El campo [Id] admite hasta 100 elementos.')
    const codes = [params.classification ?? []]
      .flat()
      .map((code) => code.trim())
      .filter(Boolean)
    // Como el servicio: sin `status` vienen todos, suspendidos incluidos.
    const statuses = [params.status ?? []].flat()
    if (statuses.some((status) => status !== 'Active' && status !== 'Suspended'))
      throw rechazo('contact.unknown_status', 400)

    const matches = this.contacts
      .filter(
        (contact) =>
          term === '' ||
          contact.name.toLowerCase().includes(term) ||
          (contact.email ?? '').toLowerCase().includes(term),
      )
      .filter(
        (contact) =>
          codes.length === 0 ||
          contact.classifications.some((candidate) => codes.includes(candidate.code)),
      )
      .filter((contact) => !params.id?.length || params.id.includes(contact.id))
      .filter((contact) => statuses.length === 0 || statuses.includes(contact.status ?? 'Active'))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))

    return {
      items: matches
        .slice((page - 1) * pageSize, page * pageSize)
        .map((contact) => this.withCompanies(contact)),
      totalCount: matches.length,
      page,
      pageSize,
    }
  },

  async importContacts(
    this: MockApiClient,
    contacts: ContactInput[],
  ): Promise<ContactImportResult> {
    await this.delay()
    const total = { created: 0, updated: 0, skipped: 0 }
    for (const input of contacts) {
      const email = input.email?.trim().toLowerCase() ?? ''
      const firstName = input.firstName?.trim() ?? ''
      if (!firstName || !/^[^\s@]+@[^\s@]+$/.test(email)) {
        total.skipped++
        continue
      }
      const lastName = input.lastName?.trim() ?? ''
      const name = `${firstName} ${lastName}`.trim()
      const company = input.company?.trim()
      const now = this.now()
      const found = this.contacts.find((c) => c.email?.toLowerCase() === email)
      const contact =
        found ??
        ({
          id: this.newId('cnt'),
          email,
          createdAt: now,
          canBeEmailed: true,
          suppressionReason: null,
        } as ContactResponse)
      Object.assign(contact, { firstName, lastName, name, updatedAt: now })
      if (input.phone?.trim()) contact.phone = input.phone.trim()
      if (company) contact.companies = [{ id: contact.id, name: company }]
      if (found) total.updated++
      else {
        this.contacts.push(contact)
        total.created++
      }
    }
    this.persistState()
    return total
  },

  async setContactDoNotInvite(
    this: MockApiClient,
    id: string,
    doNotInvite: boolean,
  ): Promise<void> {
    await this.delay()
    const contact = this.contacts.find((c) => c.id === id)
    if (!contact) throw rechazo('CONTACT_NOT_FOUND', 404)
    contact.doNotInvite = doNotInvite
    if (contact.suppressionReason !== 'opted_out') {
      contact.suppressionReason = doNotInvite ? 'do_not_invite' : null
      contact.canBeEmailed = !doNotInvite
    }
    this.persistState()
  },

  async deleteContact(this: MockApiClient, id: string): Promise<void> {
    await this.delay()
    this.contacts = this.contacts.filter((c) => c.id !== id)
    this.persistState()
  },

  async listContactClassifications(this: MockApiClient): Promise<ContactClassificationResponse[]> {
    await this.delay()
    return structuredClone(
      this.contactClassifications.toSorted((a, b) => a.name.localeCompare(b.name)),
    )
  },

  /**
   * Lo editable de un contacto, normalizado como lo devuelve el servicio. El
   * consentimiento no aparece porque el servicio tampoco lo devuelve: solo su efecto.
   */
  contactFields(
    this: MockApiClient,
    body: ContactRequest,
    doNotInvite: boolean,
    optedOut = false,
    suspended = false,
  ): Omit<ContactResponse, 'id' | 'createdAt' | 'updatedAt' | 'classifications'> {
    return {
      name: `${body.firstName} ${body.lastName}`.trim(),
      firstName: body.firstName,
      lastName: body.lastName,
      email: body.email ?? null,
      phone: body.phone ?? null,
      country: body.country?.trim() || null,
      city: body.city?.trim() || null,
      whatsApp: body.whatsApp?.trim() || null,
      preferredLanguage: body.preferredLanguage ?? null,
      decisionLevel: body.decisionLevel ?? null,
      ...this.mailability(body.email, doNotInvite, optedOut, suspended),
    }
  },

  /** La misma precedencia que `ContactMailability.Evaluate`: la suspensión va antes que no invitar. */
  mailability(
    this: MockApiClient,
    email: string | null | undefined,
    doNotInvite: boolean,
    optedOut: boolean,
    suspended: boolean,
  ): Pick<ContactResponse, 'canBeEmailed' | 'suppressionReason'> {
    const suppressionReason = !email
      ? 'no_email'
      : optedOut
        ? 'opted_out'
        : suspended
          ? 'suspended'
          : doNotInvite
            ? 'do_not_invite'
            : null
    return { canBeEmailed: suppressionReason === null, suppressionReason }
  },

  // ---------- Afiliaciones empresa↔contacto (crm-service) ----------

  /**
   * Como `ContactReader`: las empresas vigentes del contacto, ordenadas por nombre. Vigente
   * es sin fin o con un fin que todavía no llegó. La OPT es la de la empresa actual, como
   * `ContactOptOffice`: el empleo que empezó más tarde y, el mismo día, el registrado después
   * (acá, el que está más adelante en la lista). Sin empresa vigente no tiene OPT.
   */
  withCompanies(this: MockApiClient, contact: ContactResponse): ContactResponse {
    const hoy = this.today()
    const vigentes = this.affiliations.flatMap((a) => {
      const company = this.companies.find((c) => c.id === a.companyId)
      return a.contactId === contact.id && (a.endDate === null || a.endDate >= hoy) && company
        ? [{ affiliation: a, company }]
        : []
    })
    const companies = vigentes
      .map(({ company }) => ({ id: company.id, name: company.name }))
      .sort((a, b) => a.name.localeCompare(b.name))
    const actual = vigentes.reduce<(typeof vigentes)[number] | null>(
      (elegida, candidata) =>
        !elegida || candidata.affiliation.startDate >= elegida.affiliation.startDate
          ? candidata
          : elegida,
      null,
    )
    return {
      ...structuredClone(contact),
      companies,
      optOfficeId: actual?.company.optOfficeId ?? null,
    }
  },

  async findContactList(this: MockApiClient, id: string): Promise<MockContactList> {
    const list = this.contactLists.find((candidate) => candidate.id === id && !candidate.deletedAt)
    if (!list) throw new ApiError('La lista de contactos no fue encontrada.', 404)
    return list
  },

  liveMembers(this: MockApiClient, list: MockContactList): string[] {
    return list.contactIds.filter((contactId) => this.contacts.some((c) => c.id === contactId))
  },

  contactListResponse(this: MockApiClient, list: MockContactList): ContactListResponse {
    const { id, name, createdAt, createdById, updatedAt, updatedById } = list
    const memberCount = this.liveMembers(list).length
    return { id, name, memberCount, createdAt, createdById, updatedAt, updatedById }
  },

  async listContactLists(this: MockApiClient): Promise<ContactListResponse[]> {
    await this.delay()
    return this.contactLists
      .filter((list) => !list.deletedAt)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((list) => this.contactListResponse(list))
  },

  async getContactList(this: MockApiClient, id: string): Promise<ContactListDetailResponse> {
    await this.delay()
    const list = await this.findContactList(id)
    return {
      ...this.contactListResponse(list),
      optOfficeId: list.optOfficeId,
      contactIds: this.liveMembers(list),
    }
  },
}

export type ContactosMock = typeof contactosMock
