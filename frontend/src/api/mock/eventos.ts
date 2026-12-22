// Mock: eventos. Métodos de MockApiClient (se montan en el prototipo desde mockClient.ts).
import {
  CreateEventoRequest,
  DoorEventResponse,
  EventoDetail,
  EventoImage,
  EventoListItem,
  ListEventosParams,
  PagedResponse,
  PublicEvento,
  PublicEventoDetail,
  UpdateEventoRequest,
} from '../types'
import { ApiError } from '../client'
import { assertTimeZone, assertVisibility, montajeDelSalon, rechazo } from './mockShared'
import type { MockApiClient } from './mockClient'

export const eventosMock = {
  // ---------- Eventos ----------

  /**
   * Como el servicio (spec convocatorias/10 §4): de un día antes de empezar a un día después de
   * terminar, por fecha UTC, sin los cancelados, y solo los campos del selector.
   */
  async listDoorEvents(this: MockApiClient): Promise<DoorEventResponse[]> {
    await this.delay()
    const shift = (date: string, days: number) => {
      const d = new Date(`${date.slice(0, 10)}T00:00:00Z`)
      d.setUTCDate(d.getUTCDate() + days)
      return d.toISOString().slice(0, 10)
    }
    const today = this.now().slice(0, 10)
    return this.eventos
      .filter(
        (e) =>
          e.status !== 'cancelled' &&
          (e.status === 'in_progress' ||
            (shift(e.startDate, -1) <= today && today <= shift(e.endDate, 1))),
      )
      .sort((a, b) => a.startDate.localeCompare(b.startDate) || a.name.localeCompare(b.name))
      .map((e) => ({
        id: e.id,
        name: e.name,
        startDate: e.startDate,
        endDate: e.endDate,
        cities: structuredClone(e.cities),
      }))
  },

  async listEventos(
    this: MockApiClient,
    params: ListEventosParams,
  ): Promise<PagedResponse<EventoListItem>> {
    await this.delay()
    if (params.active !== undefined && params.status) {
      throw new ApiError('Los filtros "status" y "active" son mutuamente excluyentes.', 400)
    }
    let items = [...this.eventos]
    if (params.type) items = items.filter((e) => e.type === params.type)
    if (params.status) items = items.filter((e) => e.status === params.status)
    assertVisibility(params.visibility)
    if (params.visibility) items = items.filter((e) => e.visibility === params.visibility)
    if (params.active !== undefined) {
      const activos = new Set(['planning', 'in_progress'])
      items = items.filter((e) => activos.has(e.status) === params.active)
    }
    if (params.startDateFrom) items = items.filter((e) => e.startDate >= params.startDateFrom!)
    if (params.startDateTo) items = items.filter((e) => e.startDate <= params.startDateTo!)

    if (params.searchTerm) {
      const term = params.searchTerm.toLowerCase()
      items = items.filter((e) => e.name.toLowerCase().includes(term))
    }

    const field = params.sortField || 'startDate'
    const order = params.sortOrder || (params.sortField ? 'asc' : 'desc')

    const STATUS_ORDER: Record<string, number> = {
      planning: 1,
      in_progress: 2,
      closed: 3,
      cancelled: 4,
    }

    items.sort((a, b) => {
      let cmp = 0
      if (field === 'totalCost') {
        const costA = a.totalCost
        const costB = b.totalCost
        if (!costA && !costB) cmp = 0
        else if (!costA) cmp = 1
        else if (!costB) cmp = -1
        else if (costA.currency !== costB.currency) {
          cmp = costA.currency === 'USD' ? -1 : 1
        } else {
          cmp = order === 'asc' ? costA.amount - costB.amount : costB.amount - costA.amount
        }
      } else {
        let valA: unknown
        let valB: unknown
        if (field === 'status') {
          valA = STATUS_ORDER[a.status] || 99
          valB = STATUS_ORDER[b.status] || 99
        } else {
          valA = a[field as keyof typeof a] ?? ''
          valB = b[field as keyof typeof b] ?? ''
        }

        if (typeof valA === 'string' && typeof valB === 'string') {
          cmp = valA.localeCompare(valB)
        } else if (typeof valA === 'number' && typeof valB === 'number') {
          cmp = valA - valB
        }
        if (order === 'desc') cmp = -cmp
      }

      if (cmp !== 0) return cmp
      const dateCmp = b.createdAt.localeCompare(a.createdAt)
      if (dateCmp !== 0) return dateCmp
      return a.id.localeCompare(b.id)
    })

    const page = params.page ?? 1
    const pageSize = params.pageSize ?? 20
    const slice = items.slice((page - 1) * pageSize, page * pageSize)
    return {
      total: items.length,
      page,
      pageSize,
      items: slice.map((e) => ({
        id: e.id,
        type: e.type,
        name: e.name,
        status: e.status,
        visibility: e.visibility,
        startDate: e.startDate,
        endDate: e.endDate,
        startTime: e.startTime ?? null,
        modules: e.modules ?? null,
        endTime: e.endTime ?? null,
        language: e.language,
        invitedCount: e.invitedCount,
        estimatedBudget: e.estimatedBudget,
        externalUrl: e.externalUrl,
        cover: e.images?.find((img) => img.kind === 'Cover') ?? null,
        totalCost: e.totalCost,
        seatingLayout: e.seatingLayout ?? null,
        cities: e.cities,
        createdAt: e.createdAt,
        updatedAt: e.updatedAt,
      })),
    }
  },

  async getEvento(this: MockApiClient, id: string): Promise<EventoDetail> {
    await this.delay()
    return structuredClone(this.findEvento(id))
  },

  async createEvento(this: MockApiClient, body: CreateEventoRequest): Promise<string> {
    await this.delay()
    assertVisibility(body.visibility)
    assertTimeZone(body.timeZone)
    const seatingLayout = montajeDelSalon(body.seatingLayout)
    // Como `EventService.CreateAsync`: el padre es un evento de la cuenta y no un sorteo de otro.
    if (body.parentEventId) {
      const padre = this.eventos.find((e) => e.id === body.parentEventId)
      if (!padre || padre.parentEventId) throw rechazo('EVENT_PARENT_INVALID', 400)
    }
    const id = this.newId('ev')

    this.eventos.unshift({
      id,
      type: body.type,
      name: body.name,
      startDate: body.startDate,
      endDate: body.endDate,
      startTime: body.startTime ?? null,
      endTime: body.endTime ?? null,
      modules: body.modules ?? null,
      status: 'planning',
      // Sin visibilidad nace privado, como en el servicio.
      visibility: body.visibility ?? 'private',
      // Sin idioma se crea en español: es opcional en el cuerpo y obligatorio en la columna.
      language: body.language ?? 'es',
      externalUrl: body.externalUrl ?? null,
      invitedCount: body.invitedCount ?? null,
      estimatedBudget: body.estimatedBudget ?? null,
      description: body.description ?? null,
      totalCost: null,
      cancellationReason: null,
      seatingLayout,
      parentEventId: body.parentEventId ?? null,
      cities: [
        {
          id: this.newId('ciu'),
          name: body.city,
          country: body.country,
          date: body.startDate,
          displayOrder: 1,
          timeZone: body.timeZone,
        },
      ],
      createdAt: this.now(),
      updatedAt: this.now(),
    })
    this.persistState()
    return id
  },

  async updateEvento(
    this: MockApiClient,
    id: string,
    body: UpdateEventoRequest,
  ): Promise<EventoDetail> {
    await this.delay()
    const evento = this.findEvento(id)
    this.assertEditable(evento)
    // El PATCH reemplaza la representación editable completa, así que un idioma nulo borraría
    // el guardado. Se rechaza con el mismo código y estado que el servicio.
    if (!body.language) throw rechazo('EVENT_LANGUAGE_REQUIRED', 400)
    assertVisibility(body.visibility)
    Object.assign(evento, {
      name: body.name,
      startDate: body.startDate,
      endDate: body.endDate,
      startTime: body.startTime ?? null,
      endTime: body.endTime ?? null,
      // Como el servicio: sin lista, queda la que tenía.
      modules: body.modules ?? evento.modules ?? null,
      language: body.language,
      // El único campo que omitir no borra: sin valor, queda la visibilidad que tenía.
      visibility: body.visibility ?? evento.visibility,
      // Como en el servicio (ADR-0009), omitir cualquiera de estos lo borra.
      externalUrl: body.externalUrl ?? null,
      invitedCount: body.invitedCount ?? null,
      estimatedBudget: body.estimatedBudget ?? null,
      description: body.description ?? null,
      seatingLayout: montajeDelSalon(body.seatingLayout),
      updatedAt: this.now(),
    })
    this.persistState()
    return structuredClone(evento)
  },

  async iniciarEvento(this: MockApiClient, id: string): Promise<EventoDetail> {
    await this.delay()
    const evento = this.findEvento(id)
    if (evento.status !== 'planning') {
      throw new ApiError('Solo un evento en planificación puede iniciarse.', 409)
    }
    evento.status = 'in_progress'
    evento.updatedAt = this.now()
    this.persistState()
    return structuredClone(evento)
  },

  async cerrarEvento(this: MockApiClient, id: string): Promise<EventoDetail> {
    await this.delay()
    const evento = this.findEvento(id)
    if (evento.status !== 'in_progress') {
      throw new ApiError('Solo un evento en progreso puede cerrarse.', 409)
    }
    evento.totalCost = null
    evento.status = 'closed'
    evento.updatedAt = this.now()
    this.persistState()
    return structuredClone(evento)
  },

  async cancelarEvento(this: MockApiClient, id: string, razon: string): Promise<EventoDetail> {
    await this.delay()
    const evento = this.findEvento(id)
    this.assertEditable(evento)
    evento.status = 'cancelled'
    evento.cancellationReason = razon
    evento.updatedAt = this.now()
    this.persistState()
    return structuredClone(evento)
  },

  async uploadEventoImage(
    this: MockApiClient,
    eventId: string,
    file: File,
    kind: 'Cover' | 'Gallery',
  ): Promise<EventoImage> {
    await this.delay()
    const evento = this.findEvento(eventId)

    // Validar tipo de archivo
    const isAllowed =
      ['image/jpeg', 'image/png', 'image/webp'].includes(file.type || '') ||
      file.name.toLowerCase().endsWith('.jpg') ||
      file.name.toLowerCase().endsWith('.jpeg') ||
      file.name.toLowerCase().endsWith('.png') ||
      file.name.toLowerCase().endsWith('.webp')

    if (!isAllowed) {
      throw rechazo('FILE_TYPE_NOT_ALLOWED', 400)
    }

    if (!evento.images) evento.images = []

    if (kind === 'Gallery') {
      const galleryCount = evento.images.filter((img) => img.kind === 'Gallery').length
      if (galleryCount >= 20) {
        throw rechazo('EVENT_GALLERY_IMAGE_LIMIT_REACHED', 400)
      }
    }

    // Si es Cover, reemplazamos la anterior
    if (kind === 'Cover') {
      evento.images = evento.images.filter((img) => img.kind !== 'Cover')
    }

    const image: EventoImage = {
      id: this.newId('img'),
      storedFileId: this.newId('file'),
      fileName: file.name,
      contentType: file.type || 'image/jpeg',
      sizeBytes: file.size,
      createdAt: this.now(),
      kind,
      missing: false,
    }

    evento.images.push(image)
    evento.updatedAt = this.now()
    return image
  },

  async listEventoImages(
    this: MockApiClient,
    eventId: string,
    kind?: 'Cover' | 'Gallery',
  ): Promise<EventoImage[]> {
    await this.delay()
    const evento = this.findEvento(eventId)
    let list = evento.images ?? []
    if (kind) {
      list = list.filter((img) => img.kind === kind)
    }
    return structuredClone(list)
  },

  async deleteEventoImage(this: MockApiClient, eventId: string, imageId: string): Promise<void> {
    await this.delay()
    const evento = this.findEvento(eventId)
    if (!evento.images) evento.images = []
    const origLen = evento.images.length
    evento.images = evento.images.filter((img) => img.id !== imageId)
    if (evento.images.length === origLen) {
      throw new ApiError('Imagen no encontrada.', 404)
    }
    evento.updatedAt = this.now()
  },

  // ---------- Cartelera pública (convocatorias-service) ----------

  /**
   * La vista recortada que republica convocatorias: el listado solo trae eventos públicos y
   * activos; el detalle también sirve los cerrados. Un privado, un cancelado y uno desconocido
   * son el mismo 404. El mock no modela la ventana de inscripción, así que siempre está abierta,
   * que es lo que el servicio responde cuando no hay fila.
   */
  async listPublicEventos(this: MockApiClient): Promise<PublicEvento[]> {
    await this.delay()
    return this.eventos
      .filter(
        (e) => e.visibility === 'public' && (e.status === 'planning' || e.status === 'in_progress'),
      )
      .map((e) => this.toPublicEvento(e))
  },

  async getPublicEvento(this: MockApiClient, id: string): Promise<PublicEventoDetail> {
    await this.delay()
    const evento = this.eventos.find((e) => e.id === id)
    if (!evento || evento.visibility !== 'public' || evento.status === 'cancelled') {
      throw new ApiError('Evento no encontrado.', 404, undefined, 'PUBLIC_EVENT_NOT_FOUND')
    }
    return {
      ...this.toPublicEvento(evento),
      description: evento.description ?? null,
      organizer: null,
      registrationType: evento.registrationType ?? null,
    }
  },

  toPublicEvento(this: MockApiClient, e: EventoDetail): PublicEvento {
    return {
      id: e.id,
      name: e.name,
      type: e.type,
      language: e.language ?? 'es',
      startDate: e.startDate,
      endDate: e.endDate,
      externalUrl: e.externalUrl ?? null,
      // Sin reordenar, como el servicio: el orden es el que tiene el evento.
      cities: e.cities.map((c) => ({
        name: c.name,
        country: c.country,
        date: c.date ?? null,
        displayOrder: c.displayOrder ?? null,
      })),
      registrationOpen: this.registrationWindows.get(e.id)?.open ?? true,
    }
  },
}

export type EventosMock = typeof eventosMock
