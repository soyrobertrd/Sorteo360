// Mock: proveedores. Métodos de MockApiClient (se montan en el prototipo desde mockClient.ts).
import {
  ConnectorInput,
  ConnectorKind,
  ConnectorSyncResult,
  ConnectorTestResult,
  EventConnector,
  EventVendor,
  VendorAccessEntry,
  VendorAccessRequest,
  VendorAccessResponse,
  VendorDocument,
  VendorInput,
  VendorInsideRow,
  VendorPortal,
  VendorStaffInput,
  VendorStaffMember,
  VendorWindow,
} from '../types'
import { ROLES } from '@/auth/roles'
import { currentMockIdentity } from '@/auth/mockIdentity'
import { ApiError } from '../client'
import { FORBIDDEN_MESSAGE } from '@/lib/labels'
import {
  documentoDe,
  fotoDe,
  idNormalizado,
  personaDe,
  rechazo,
  ultimoValido,
  validarProveedor,
} from './mockShared'
import type { MockApiClient } from './mockClient'

export const proveedoresMock = {
  proveedoresDe(this: MockApiClient, eventId: string) {
    this.findEvento(eventId)
    return (this.proveedores[this.padronDe(eventId)] ??= [])
  },

  proveedorDe(this: MockApiClient, eventId: string, vendorId: string) {
    const v = this.proveedoresDe(eventId).find((x) => x.id === vendorId)
    if (!v) throw rechazo('VENDOR_NOT_FOUND', 404)
    return v
  },

  franjasDe(this: MockApiClient, eventId: string): VendorWindow[] {
    return (this.franjas[this.padronDe(eventId)] ??= [])
  },

  conCuentasProveedor(
    this: MockApiClient,
    eventId: string,
    v: EventVendor & { personal: VendorStaffMember[] },
  ): EventVendor {
    const accesos = this.accesosProveedor[this.padronDe(eventId)] ?? []
    const inside = v.personal.filter((s) => ultimoValido(accesos, s.id)?.direction === 'in').length
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { personal, token, ...resto } = v as typeof v & { token?: string }
    return {
      ...structuredClone(resto),
      staff: v.personal.length,
      approved: v.personal.filter((s) => s.status === 'approved').length,
      inside,
    }
  },

  async listVendors(this: MockApiClient, eventId: string): Promise<EventVendor[]> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    return this.proveedoresDe(eventId)
      .map((v) => this.conCuentasProveedor(eventId, v))
      .sort((a, b) => a.name.localeCompare(b.name))
  },

  async createVendor(this: MockApiClient, eventId: string, body: VendorInput, sendEmail = false) {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    validarProveedor(body)
    const token = crypto.randomUUID().replaceAll('-', '')
    const v = {
      ...body,
      name: body.name.trim(),
      id: crypto.randomUUID(),
      status: 'invited' as const,
      portalLinkExpiresAt: null,
      staff: 0,
      approved: 0,
      inside: 0,
      token,
      personal: [] as VendorStaffMember[],
    }
    this.proveedoresDe(eventId).push(v)
    this.persistState()
    // Como el servicio: solo se envía si se pidió y hay correo (la demo no manda nada de verdad).
    const emailed = sendEmail && !!body.contactEmail?.trim()
    return { vendor: this.conCuentasProveedor(eventId, v), portalToken: token, emailed }
  },

  async updateVendor(
    this: MockApiClient,
    eventId: string,
    vendorId: string,
    body: VendorInput,
  ): Promise<EventVendor> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    validarProveedor(body)
    const v = this.proveedorDe(eventId, vendorId)
    Object.assign(v, body, { name: body.name.trim() })
    this.persistState()
    return this.conCuentasProveedor(eventId, v)
  },

  async deleteVendor(this: MockApiClient, eventId: string, vendorId: string): Promise<void> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    this.proveedorDe(eventId, vendorId)
    const roster = this.padronDe(eventId)
    this.proveedores[roster] = this.proveedoresDe(eventId).filter((x) => x.id !== vendorId)
    this.accesosProveedor[roster] = (this.accesosProveedor[roster] ?? []).filter(
      (a) => a.vendorId !== vendorId,
    )
    this.persistState()
  },

  async regenerateVendorLink(
    this: MockApiClient,
    eventId: string,
    vendorId: string,
    sendEmail = false,
  ) {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const v = this.proveedorDe(eventId, vendorId)
    v.token = crypto.randomUUID().replaceAll('-', '')
    this.persistState()
    return { portalToken: v.token, emailed: sendEmail && !!v.contactEmail?.trim() }
  },

  async decideVendor(
    this: MockApiClient,
    eventId: string,
    vendorId: string,
    status: 'approved' | 'rejected',
  ) {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const v = this.proveedorDe(eventId, vendorId)
    v.status = status
    if (status === 'approved')
      for (const s of v.personal) if (s.status === 'pending') s.status = 'approved'
    this.persistState()
    return this.conCuentasProveedor(eventId, v)
  },

  async listVendorStaff(
    this: MockApiClient,
    eventId: string,
    vendorId: string,
  ): Promise<VendorStaffMember[]> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    return structuredClone(this.proveedorDe(eventId, vendorId).personal).sort((a, b) =>
      a.fullName.localeCompare(b.fullName),
    )
  },

  async decideVendorStaff(
    this: MockApiClient,
    eventId: string,
    vendorId: string,
    staffId: string,
    status: VendorStaffMember['status'],
    note?: string | null,
  ): Promise<VendorStaffMember> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const s = this.proveedorDe(eventId, vendorId).personal.find((x) => x.id === staffId)
    if (!s) throw rechazo('VENDOR_STAFF_NOT_FOUND', 404)
    Object.assign(s, { status, note: note?.trim() || null })
    this.persistState()
    return structuredClone(s)
  },

  async setVendorStaffWindows(
    this: MockApiClient,
    eventId: string,
    vendorId: string,
    staffId: string,
    windowIds: string[],
  ): Promise<VendorStaffMember> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const s = this.proveedorDe(eventId, vendorId).personal.find((x) => x.id === staffId)
    if (!s) throw rechazo('VENDOR_STAFF_NOT_FOUND', 404)
    const franjas = this.franjasDe(eventId)
    if (windowIds.some((id) => !franjas.some((w) => w.id === id)))
      throw rechazo('VENDOR_WINDOW_NOT_FOUND', 404)
    s.windowIds = windowIds.length === 0 ? null : [...new Set(windowIds)]
    this.persistState()
    return structuredClone(s)
  },

  /** Como `VendorAccess.WindowsOf`: las franjas propias de la persona, o las de su proveedor. */
  franjasDePersona(
    this: MockApiClient,
    eventId: string,
    s: VendorStaffMember,
    v: { windowIds: string[] },
  ): VendorWindow[] {
    const ids = s.windowIds?.length ? s.windowIds : v.windowIds
    return this.franjasDe(eventId)
      .filter((w) => ids.includes(w.id))
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
  },

  async listVendorWindows(this: MockApiClient, eventId: string): Promise<VendorWindow[]> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    return structuredClone(this.franjasDe(eventId)).sort((a, b) =>
      a.startsAt.localeCompare(b.startsAt),
    )
  },

  async createVendorWindow(
    this: MockApiClient,
    eventId: string,
    body: Omit<VendorWindow, 'id'>,
  ): Promise<VendorWindow> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    if (!body.name.trim() || body.name.trim().length > 60 || body.endsAt <= body.startsAt)
      throw rechazo('VENDOR_INVALID', 400)
    const w = { ...body, name: body.name.trim(), id: crypto.randomUUID() }
    this.franjasDe(eventId).push(w)
    this.persistState()
    return structuredClone(w)
  },

  async deleteVendorWindow(this: MockApiClient, eventId: string, windowId: string): Promise<void> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const roster = this.padronDe(eventId)
    if (!this.franjasDe(eventId).some((w) => w.id === windowId))
      throw rechazo('VENDOR_WINDOW_NOT_FOUND', 404)
    this.franjas[roster] = this.franjasDe(eventId).filter((w) => w.id !== windowId)
    this.persistState()
  },

  async vendorAccessLog(this: MockApiClient, eventId: string): Promise<VendorAccessEntry[]> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    return structuredClone(this.accesosProveedor[this.padronDe(eventId)] ?? []).reverse()
  },

  async vendorsInside(this: MockApiClient, eventId: string): Promise<VendorInsideRow[]> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const accesos = this.accesosProveedor[this.padronDe(eventId)] ?? []
    const ahora = new Date().toISOString()
    return this.proveedoresDe(eventId)
      .map((v) => {
        const adentro = v.personal.filter((s) => ultimoValido(accesos, s.id)?.direction === 'in')
        return {
          vendorId: v.id,
          vendorName: v.name,
          people: adentro.map((s) => s.fullName).sort(),
          outsideWindow: adentro
            .filter(
              (s) =>
                !this.franjasDePersona(eventId, s, v).some(
                  (w) => w.startsAt <= ahora && ahora < w.endsAt,
                ),
            )
            .map((s) => s.fullName)
            .sort(),
        }
      })
      .filter((r) => r.people.length > 0)
  },

  async vendorAccess(
    this: MockApiClient,
    eventId: string,
    body: VendorAccessRequest,
  ): Promise<VendorAccessResponse> {
    await this.delay()
    const roles = currentMockIdentity().roles
    if (!roles.includes(ROLES.checkInWrite) && !roles.includes(ROLES.rafflesWrite))
      throw new ApiError(FORBIDDEN_MESSAGE, 403)
    const codigo = body.code.trim()
    if (!codigo) throw rechazo('VENDOR_INVALID', 400)
    if (body.force && !body.note?.trim()) throw rechazo('VENDOR_INVALID', 400)
    const roster = this.padronDe(eventId)
    const puertas = this.puertasDe(eventId)
    const door = body.doorId ? puertas.find((d) => d.id === body.doorId) : null
    if (body.doorId && !door) throw rechazo('DOOR_NOT_FOUND', 404)
    const id = idNormalizado(codigo)
    const hallados = this.proveedoresDe(eventId).flatMap((v) =>
      v.personal
        .filter(
          (s) =>
            s.credentialCode === codigo.toUpperCase() ||
            (id !== null && idNormalizado(s.idNumber) === id),
        )
        .map((s) => ({ s, v })),
    )
    if (hallados.length !== 1)
      return {
        result: 'not_found',
        direction: null,
        staff: null,
        vendorName: null,
        windowName: null,
        message: 'No es personal de ningún proveedor del evento.',
        entryId: null,
        windows: [],
      }
    const { s, v } = hallados[0]
    const accesos = (this.accesosProveedor[roster] ??= [])
    const direction =
      body.direction ?? (ultimoValido(accesos, s.id)?.direction === 'in' ? 'out' : 'in')
    const mias = this.franjasDePersona(eventId, s, v)
    const ahora = new Date().toISOString()
    const actual = mias.find((w) => w.startsAt <= ahora && ahora < w.endsAt) ?? null
    let result: VendorAccessResponse['result'] = 'allowed'
    let message = `${v.name} · ${actual?.name ?? ''} · entrada`
    if (direction === 'out') message = 'Salida registrada.'
    else if (v.status !== 'approved' || s.status !== 'approved') {
      result = 'denied_status'
      message =
        s.status === 'revoked'
          ? 'Credencial revocada.'
          : v.status !== 'approved'
            ? 'El proveedor no está aprobado.'
            : 'La persona no está aprobada.'
    } else if (!actual) {
      result = 'denied_window'
      message =
        mias.length === 0 ? 'Fuera de horario: no tiene franjas asignadas.' : 'Fuera de horario.'
    } else if (door && actual.doorIds.length > 0 && !actual.doorIds.includes(door.id)) {
      result = 'denied_door'
      message = `Puerta no permitida. Puede entrar por: ${actual.doorIds
        .map((d) => puertas.find((p) => p.id === d)?.name ?? '?')
        .join(', ')}.`
    }
    // Como el servicio: una puerta solo de participantes no deja entrar a un proveedor.
    if (result === 'allowed' && direction === 'in' && door?.audience === 'participants') {
      result = 'denied_door'
      message = 'Esta puerta es solo para participantes: los proveedores entran por la suya.'
    }
    if (result !== 'allowed' && body.force) {
      result = 'override'
      message = `Pasó de todos modos: ${body.note!.trim()}`
    }
    const entrada = {
      id: crypto.randomUUID(),
      staffId: s.id,
      staffName: s.fullName,
      vendorId: v.id,
      vendorName: v.name,
      doorName: door?.name ?? null,
      direction,
      at: ahora,
      byName: currentMockIdentity().nombre ?? null,
      result,
      note: body.note?.trim() || null,
    } as VendorAccessEntry & { staffId: string }
    accesos.push(entrada)
    this.persistState()
    return {
      result,
      direction,
      staff: structuredClone(s),
      vendorName: v.name,
      windowName: actual?.name ?? null,
      message,
      entryId: entrada.id,
      windows: structuredClone(mias),
    }
  },

  porToken(this: MockApiClient, token: string) {
    for (const [roster, lista] of Object.entries(this.proveedores)) {
      const v = lista.find((x) => x.token === token)
      if (v) return { v, roster }
    }
    throw rechazo('VENDOR_PORTAL_CLOSED', 404)
  },

  vistaPortal(this: MockApiClient, token: string): VendorPortal {
    const { v, roster } = this.porToken(token)
    const evento = this.eventos.find((e) => e.id === roster)
    const editable =
      v.status !== 'approved' &&
      v.status !== 'rejected' &&
      (!v.registrationDeadline || new Date().toISOString() <= v.registrationDeadline)
    return {
      eventName: evento?.name ?? 'Evento',
      vendorName: v.name,
      status: v.status,
      maxStaff: v.maxStaff,
      registrationDeadline: v.registrationDeadline,
      editable,
      staff: structuredClone(v.personal),
      windows: structuredClone(
        (this.franjas[roster] ?? []).filter(
          (w) => v.windowIds.includes(w.id) || v.personal.some((s) => s.windowIds?.includes(w.id)),
        ),
      ),
      vendorWindowIds: [...v.windowIds],
      documents: structuredClone(v.documentos ?? []),
    }
  },

  async setVendorStaffPhoto(
    this: MockApiClient,
    eventId: string,
    vendorId: string,
    staffId: string,
    file: File,
  ) {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const s = personaDe(this.proveedorDe(eventId, vendorId), staffId)
    s.photoUrl = await fotoDe(file)
    this.persistState()
    return structuredClone(s)
  },

  async removeVendorStaffPhoto(
    this: MockApiClient,
    eventId: string,
    vendorId: string,
    staffId: string,
  ) {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const s = personaDe(this.proveedorDe(eventId, vendorId), staffId)
    s.photoUrl = null
    this.persistState()
    return structuredClone(s)
  },

  async listVendorDocuments(
    this: MockApiClient,
    eventId: string,
    vendorId: string,
  ): Promise<VendorDocument[]> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    return structuredClone(this.proveedorDe(eventId, vendorId).documentos ?? [])
  },

  async addVendorDocument(
    this: MockApiClient,
    eventId: string,
    vendorId: string,
    body: { name: string; expiresOn: string | null; file: File },
  ) {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const d = documentoDe(this.proveedorDe(eventId, vendorId), body)
    this.persistState()
    return structuredClone(d)
  },

  async deleteVendorDocument(
    this: MockApiClient,
    eventId: string,
    vendorId: string,
    documentId: string,
  ) {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const v = this.proveedorDe(eventId, vendorId)
    if (!(v.documentos ?? []).some((d) => d.id === documentId))
      throw rechazo('VENDOR_DOCUMENT_NOT_FOUND', 404)
    v.documentos = (v.documentos ?? []).filter((d) => d.id !== documentId)
    this.persistState()
  },

  async setVendorPortalPhoto(this: MockApiClient, token: string, staffId: string, file: File) {
    await this.delay()
    const { v } = this.porToken(token)
    const s = personaDe(v, staffId)
    if (s.status === 'revoked' || s.status === 'rejected')
      throw rechazo('VENDOR_STAFF_NOT_FOUND', 404)
    s.photoUrl = await fotoDe(file)
    this.persistState()
    return structuredClone(s)
  },

  async addVendorPortalDocument(
    this: MockApiClient,
    token: string,
    body: { name: string; expiresOn: string | null; file: File },
  ) {
    await this.delay()
    const d = documentoDe(this.porToken(token).v, body)
    this.persistState()
    return structuredClone(d)
  },

  async deleteVendorPortalDocument(this: MockApiClient, token: string, documentId: string) {
    await this.delay()
    const { v } = this.porToken(token)
    if (!(v.documentos ?? []).some((d) => d.id === documentId))
      throw rechazo('VENDOR_DOCUMENT_NOT_FOUND', 404)
    v.documentos = (v.documentos ?? []).filter((d) => d.id !== documentId)
    this.persistState()
  },

  async getVendorPortal(this: MockApiClient, token: string): Promise<VendorPortal> {
    await this.delay()
    return this.vistaPortal(token)
  },

  async saveVendorPortal(
    this: MockApiClient,
    token: string,
    staff: VendorStaffInput[],
    submit: boolean,
  ): Promise<VendorPortal> {
    await this.delay()
    const { v, roster } = this.porToken(token)
    if (!this.vistaPortal(token).editable) throw rechazo('VENDOR_PORTAL_CLOSED', 404)
    if (staff.length > v.maxStaff) throw rechazo('VENDOR_STAFF_LIMIT', 400)
    const vistos = new Set<string>()
    for (const fila of staff) {
      const id = idNormalizado(fila.idNumber)
      if (!fila.fullName.trim() || !id) throw rechazo('VENDOR_INVALID', 400)
      if (vistos.has(id)) throw rechazo('VENDOR_STAFF_DUPLICATE_ID')
      vistos.add(id)
    }
    const otros = (this.proveedores[roster] ?? []).filter((x) => x !== v)
    if (otros.some((o) => o.personal.some((p) => vistos.has(idNormalizado(p.idNumber) ?? ''))))
      throw rechazo('VENDOR_STAFF_DUPLICATE_ID')
    const previos = v.personal
    const nuevos = staff.map((fila): VendorStaffMember => {
      const id = idNormalizado(fila.idNumber)
      const ya = previos.find((p) => idNormalizado(p.idNumber) === id)
      const datos = {
        fullName: fila.fullName.trim(),
        idNumber: fila.idNumber.trim(),
        position: fila.position?.trim() || null,
        phone: fila.phone?.trim() || null,
        plate: fila.plate?.trim() || null,
      }
      if (ya) return Object.assign(ya, datos)
      const alfabeto = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
      const codigo =
        'V-' +
        Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => alfabeto[b % 32]).join('')
      return {
        ...datos,
        id: crypto.randomUUID(),
        status: 'pending' as const,
        credentialCode: codigo,
        note: null,
        windowIds: null,
        photoUrl: null,
      }
    })
    // A un aprobado no lo quita el portal: lo revoca el organizador.
    v.personal = [
      ...nuevos,
      ...previos.filter((p) => !nuevos.includes(p) && p.status !== 'pending'),
    ]
    if (submit) {
      if (nuevos.length === 0) throw rechazo('VENDOR_INVALID', 400)
      v.status = 'submitted'
    }
    this.persistState()
    return this.vistaPortal(token)
  },

  conexionesDe(this: MockApiClient, eventId: string): EventConnector[] {
    this.findEvento(eventId)
    return (this.conexiones[this.padronDe(eventId)] ??= [])
  },

  async listConnectors(this: MockApiClient, eventId: string): Promise<EventConnector[]> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    return structuredClone(this.conexionesDe(eventId))
  },

  async saveConnector(
    this: MockApiClient,
    eventId: string,
    kind: ConnectorKind,
    body: ConnectorInput,
  ): Promise<EventConnector> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    // Las mismas reglas que ConnectorService.Validate.
    const url = body.urlTemplate.trim()
    let https = false
    try {
      https = new URL(url.replace('{id}', '123')).protocol === 'https:'
    } catch {
      https = false
    }
    if (
      !https ||
      url.length > 500 ||
      (kind === 'lookup' && !url.includes('{id}')) ||
      !body.mapping.name.trim() ||
      (body.authType === 'api_key' && !body.authHeaderName?.trim()) ||
      (kind === 'roster_url' &&
        body.intervalMinutes != null &&
        (body.intervalMinutes < 15 || body.intervalMinutes > 1440))
    )
      throw rechazo('CONNECTOR_INVALID', 400)
    const lista = this.conexionesDe(eventId)
    const previa = lista.find((c) => c.kind === kind)
    const conexion: EventConnector = {
      id: previa?.id ?? crypto.randomUUID(),
      kind,
      urlTemplate: url,
      authType: body.authType,
      authHeaderName: body.authHeaderName?.trim() || null,
      hasSecret: body.secret == null ? (previa?.hasSecret ?? false) : body.secret.length > 0,
      mapping: body.mapping,
      intervalMinutes: kind === 'roster_url' ? body.intervalMinutes : null,
      lastSyncAt: previa?.lastSyncAt ?? null,
      lastStatus: previa?.lastStatus ?? null,
    }
    this.conexiones[this.padronDe(eventId)] = [...lista.filter((c) => c.kind !== kind), conexion]
    this.persistState()
    return structuredClone(conexion)
  },

  async deleteConnector(this: MockApiClient, eventId: string, kind: ConnectorKind): Promise<void> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const lista = this.conexionesDe(eventId)
    if (!lista.some((c) => c.kind === kind)) throw rechazo('CONNECTOR_NOT_FOUND', 404)
    this.conexiones[this.padronDe(eventId)] = lista.filter((c) => c.kind !== kind)
    this.persistState()
  },

  async testConnector(
    this: MockApiClient,
    eventId: string,
    kind: ConnectorKind,
  ): Promise<ConnectorTestResult> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    if (!this.conexionesDe(eventId).some((c) => c.kind === kind))
      throw rechazo('CONNECTOR_NOT_FOUND', 404)
    // shortcut: la demo no sale a internet; con el servicio real se ve la respuesta del cliente.
    return {
      httpStatus: null,
      rawPreview: '',
      people: [],
      error: 'En la demo no se llama a sistemas externos.',
    }
  },

  async syncConnectorRoster(this: MockApiClient, eventId: string): Promise<ConnectorSyncResult> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    if (!this.conexionesDe(eventId).some((c) => c.kind === 'roster_url'))
      throw rechazo('CONNECTOR_NOT_FOUND', 404)
    throw rechazo('CONNECTOR_UNAVAILABLE', 503)
  },
}

export type ProveedoresMock = typeof proveedoresMock
