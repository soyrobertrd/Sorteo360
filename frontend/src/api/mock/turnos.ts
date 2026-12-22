// Mock: turnos. Métodos de MockApiClient (se montan en el prototipo desde mockClient.ts).
import {
  type CreateStaffShiftRequest,
  type CreateStaffShiftTaskRequest,
  type CreateTeamShareLinkRequest,
  type CreateTeamShareLinkResponse,
  type ListStaffShiftsParams,
  type ResolveTeamShareLinkRequest,
  type ResolveTeamShareLinkResponse,
  type StaffShiftResponse,
  type StaffShiftTaskResponse,
  type TeamShareLinkResponse,
  type UpdateStaffShiftRequest,
  type UpdateStaffShiftTaskRequest,
} from '../types'
import { ApiError } from '../client'
import { currentMockIdentity } from '@/auth/mockIdentity'
import type { MockApiClient } from './mockClient'

export const turnosMock = {
  async listStaffShifts(
    this: MockApiClient,
    eventId: string,
    params?: ListStaffShiftsParams,
  ): Promise<StaffShiftResponse[]> {
    const list = this.staffShiftsByEvent.get(eventId) ?? []
    const filtered = list.filter((s) => {
      if (params?.doorId && s.doorId !== params.doorId) return false
      if (params?.status && s.status !== params.status) return false
      if (params?.activeAt) {
        const at = new Date(params.activeAt).getTime()
        if (new Date(s.startsAt).getTime() > at || new Date(s.endsAt).getTime() < at) return false
      }
      return true
    })
    return structuredClone(filtered)
  },

  async createStaffShift(
    this: MockApiClient,
    eventId: string,
    body: CreateStaffShiftRequest,
  ): Promise<StaffShiftResponse> {
    if (!body.roleTitle.trim() || !body.locationLabel.trim() || !body.assigneeName.trim()) {
      throw new ApiError(
        'Puesto, ubicación y asignado son obligatorios.',
        400,
        undefined,
        'SHIFT_INVALID_INPUT',
      )
    }
    if (new Date(body.endsAt).getTime() <= new Date(body.startsAt).getTime()) {
      throw new ApiError(
        'La hora de fin debe ser posterior a la de inicio.',
        400,
        undefined,
        'SHIFT_INVALID_TIME_RANGE',
      )
    }
    const now = this.now()
    const shiftId = `shift-${++this.sequence}`
    const tasks: StaffShiftTaskResponse[] = (body.tasks ?? []).map((t, idx) => ({
      id: `task-${++this.sequence}`,
      eventId,
      shiftId,
      title: t.title.trim(),
      details: t.details ?? null,
      sortOrder: t.sortOrder ?? idx,
      isCompleted: false,
      completedAt: null,
      completedByName: null,
      createdAt: now,
      updatedAt: now,
    }))
    const shift: StaffShiftResponse = {
      id: shiftId,
      eventId,
      doorId: body.doorId ?? null,
      roleTitle: body.roleTitle.trim(),
      locationLabel: body.locationLabel.trim(),
      assigneeUserId: body.assigneeUserId ?? null,
      assigneeName: body.assigneeName.trim(),
      assigneeContact: body.assigneeContact ?? null,
      startsAt: body.startsAt,
      endsAt: body.endsAt,
      status: 'scheduled',
      notes: body.notes ?? null,
      createdById: currentMockIdentity()?.sub ?? 'mock-user',
      createdAt: now,
      updatedAt: now,
      tasks,
    }
    const list = this.staffShiftsByEvent.get(eventId) ?? []
    list.push(shift)
    this.staffShiftsByEvent.set(eventId, list)
    return structuredClone(shift)
  },

  async updateStaffShift(
    this: MockApiClient,
    eventId: string,
    shiftId: string,
    body: UpdateStaffShiftRequest,
  ): Promise<StaffShiftResponse> {
    const list = this.staffShiftsByEvent.get(eventId) ?? []
    const shift = list.find((s) => s.id === shiftId)
    if (!shift) throw new ApiError('Turno no encontrado.', 404)
    const nextStart = body.startsAt ?? shift.startsAt
    const nextEnd = body.endsAt ?? shift.endsAt
    if (new Date(nextEnd).getTime() <= new Date(nextStart).getTime()) {
      throw new ApiError(
        'La hora de fin debe ser posterior a la de inicio.',
        400,
        undefined,
        'SHIFT_INVALID_TIME_RANGE',
      )
    }
    if (body.updateDoorId) shift.doorId = body.doorId ?? null
    if (body.roleTitle != null) shift.roleTitle = body.roleTitle.trim()
    if (body.locationLabel != null) shift.locationLabel = body.locationLabel.trim()
    if (body.updateAssigneeUserId) shift.assigneeUserId = body.assigneeUserId ?? null
    if (body.assigneeName != null) shift.assigneeName = body.assigneeName.trim()
    if (body.updateAssigneeContact) shift.assigneeContact = body.assigneeContact ?? null
    shift.startsAt = nextStart
    shift.endsAt = nextEnd
    if (body.status != null) shift.status = body.status
    if (body.updateNotes) shift.notes = body.notes ?? null
    shift.updatedAt = this.now()
    return structuredClone(shift)
  },

  async deleteStaffShift(this: MockApiClient, eventId: string, shiftId: string): Promise<void> {
    const list = this.staffShiftsByEvent.get(eventId) ?? []
    const idx = list.findIndex((s) => s.id === shiftId)
    if (idx < 0) throw new ApiError('Turno no encontrado.', 404)
    if (list[idx].status !== 'scheduled') {
      throw new ApiError('Solo se pueden eliminar turnos en estado scheduled.', 409)
    }
    list.splice(idx, 1)
  },

  async addStaffShiftTask(
    this: MockApiClient,
    eventId: string,
    shiftId: string,
    body: CreateStaffShiftTaskRequest,
  ): Promise<StaffShiftTaskResponse> {
    const list = this.staffShiftsByEvent.get(eventId) ?? []
    const shift = list.find((s) => s.id === shiftId)
    if (!shift) throw new ApiError('Turno no encontrado.', 404)
    const now = this.now()
    const task: StaffShiftTaskResponse = {
      id: `task-${++this.sequence}`,
      eventId,
      shiftId,
      title: body.title.trim(),
      details: body.details ?? null,
      sortOrder: body.sortOrder ?? shift.tasks.length,
      isCompleted: false,
      completedAt: null,
      completedByName: null,
      createdAt: now,
      updatedAt: now,
    }
    shift.tasks.push(task)
    shift.updatedAt = now
    return structuredClone(task)
  },

  async updateStaffShiftTask(
    this: MockApiClient,
    eventId: string,
    shiftId: string,
    taskId: string,
    body: UpdateStaffShiftTaskRequest,
    teamLinkToken?: string,
  ): Promise<StaffShiftTaskResponse> {
    let actorName = currentMockIdentity()?.nombre ?? 'Operador'
    if (teamLinkToken) {
      const resolved = await this.resolveTeamShareLink({ token: teamLinkToken })
      if (resolved.eventId !== eventId || resolved.shiftId !== shiftId) {
        throw new ApiError('El enlace no tiene permiso para este turno.', 403)
      }
      actorName = resolved.label
    }
    const list = this.staffShiftsByEvent.get(eventId) ?? []
    const shift = list.find((s) => s.id === shiftId)
    if (!shift) throw new ApiError('Turno no encontrado.', 404)
    const task = shift.tasks.find((t) => t.id === taskId)
    if (!task) throw new ApiError('Tarea no encontrada.', 404)
    const now = this.now()
    if (body.isCompleted !== undefined && body.isCompleted !== null) {
      task.isCompleted = body.isCompleted
      task.completedAt = body.isCompleted ? now : null
      task.completedByName = body.isCompleted ? actorName : null
    }
    if (body.title != null) task.title = body.title.trim()
    if (body.updateDetails) task.details = body.details ?? null
    if (body.sortOrder != null) task.sortOrder = body.sortOrder
    task.updatedAt = now
    shift.updatedAt = now
    return structuredClone(task)
  },

  async deleteStaffShiftTask(
    this: MockApiClient,
    eventId: string,
    shiftId: string,
    taskId: string,
  ): Promise<void> {
    const list = this.staffShiftsByEvent.get(eventId) ?? []
    const shift = list.find((s) => s.id === shiftId)
    if (!shift) throw new ApiError('Turno no encontrado.', 404)
    const idx = shift.tasks.findIndex((t) => t.id === taskId)
    if (idx < 0) throw new ApiError('Tarea no encontrada.', 404)
    shift.tasks.splice(idx, 1)
    shift.updatedAt = this.now()
  },

  // ---------- Fase 3.3: Enlaces de equipo con vencimiento (TeamShareLinks) ----------

  async listTeamShareLinks(this: MockApiClient, eventId: string): Promise<TeamShareLinkResponse[]> {
    const entries = this.teamShareLinksByEvent.get(eventId) ?? []
    const now = Date.now()
    return entries.map(({ link }) => ({
      ...structuredClone(link),
      status: link.revokedAt
        ? 'revoked'
        : new Date(link.expiresAt).getTime() <= now
          ? 'expired'
          : 'active',
    }))
  },

  async createTeamShareLink(
    this: MockApiClient,
    eventId: string,
    body: CreateTeamShareLinkRequest,
  ): Promise<CreateTeamShareLinkResponse> {
    if (!body.label.trim()) {
      throw new ApiError(
        'La etiqueta del enlace es obligatoria.',
        400,
        undefined,
        'TEAM_LINK_INVALID_INPUT',
      )
    }
    const now = new Date()
    const expiresAt = body.expiresAt ?? new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString()
    if (new Date(expiresAt).getTime() <= now.getTime()) {
      throw new ApiError(
        'La fecha de vencimiento debe ser futura.',
        400,
        undefined,
        'TEAM_LINK_INVALID_EXPIRY',
      )
    }
    const id = `tlink-${++this.sequence}`
    const token = `tlk_${id}_${Math.random().toString(36).slice(2, 10)}`
    const link: TeamShareLinkResponse = {
      id,
      eventId,
      doorId: body.doorId ?? null,
      shiftId: body.shiftId ?? null,
      label: body.label.trim(),
      scope: body.scope,
      status: 'active',
      expiresAt,
      revokedAt: null,
      lastUsedAt: null,
      useCount: 0,
      createdAt: now.toISOString(),
    }
    const entries = this.teamShareLinksByEvent.get(eventId) ?? []
    entries.push({ link, token })
    this.teamShareLinksByEvent.set(eventId, entries)
    return {
      link: structuredClone(link),
      token,
      sharePath: `/equipo#${token}`,
    }
  },

  async revokeTeamShareLink(
    this: MockApiClient,
    eventId: string,
    linkId: string,
  ): Promise<TeamShareLinkResponse> {
    const entries = this.teamShareLinksByEvent.get(eventId) ?? []
    const entry = entries.find((e) => e.link.id === linkId)
    if (!entry) throw new ApiError('Enlace de equipo no encontrado.', 404)
    if (!entry.link.revokedAt) {
      entry.link.revokedAt = this.now()
      entry.link.status = 'revoked'
    }
    return structuredClone(entry.link)
  },

  async resolveTeamShareLink(
    this: MockApiClient,
    body: ResolveTeamShareLinkRequest,
  ): Promise<ResolveTeamShareLinkResponse> {
    if (!body.token?.trim()) {
      throw new ApiError('Token requerido.', 400, undefined, 'TEAM_LINK_INVALID_INPUT')
    }
    for (const entries of this.teamShareLinksByEvent.values()) {
      const entry = entries.find((e) => e.token === body.token)
      if (!entry) continue
      if (entry.link.revokedAt) {
        throw new ApiError('El enlace fue revocado.', 410, undefined, 'TEAM_LINK_REVOKED')
      }
      if (new Date(entry.link.expiresAt).getTime() <= Date.now()) {
        throw new ApiError('El enlace expiró.', 410, undefined, 'TEAM_LINK_EXPIRED')
      }
      entry.link.lastUsedAt = this.now()
      entry.link.useCount += 1
      return {
        linkId: entry.link.id,
        eventId: entry.link.eventId,
        doorId: entry.link.doorId,
        shiftId: entry.link.shiftId,
        scope: entry.link.scope,
        label: entry.link.label,
        expiresAt: entry.link.expiresAt,
      }
    }
    throw new ApiError('Enlace de equipo no encontrado.', 404)
  },
}

export type TurnosMock = typeof turnosMock
