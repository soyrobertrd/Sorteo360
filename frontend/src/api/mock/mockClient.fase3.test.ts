import { describe, expect, it } from 'vitest'
import { MockApiClient } from './mockClient'

describe('MockApiClient — Fase 3.2 (StaffShifts) y 3.3 (TeamShareLinks)', () => {
  it('crea, lista, actualiza, agrega/marca tareas y elimina turnos scheduled', async () => {
    const api = new MockApiClient()
    const eventId = 'ev-0001'
    const start = '2026-12-20T18:00:00Z'
    const end = '2026-12-20T22:00:00Z'

    const created = await api.createStaffShift(eventId, {
      doorId: 'door-1',
      roleTitle: 'Anfitrión VIP',
      locationLabel: 'Puerta Norte',
      assigneeName: 'María Pérez',
      assigneeContact: '809-555-0100',
      startsAt: start,
      endsAt: end,
      notes: 'Traer gafete',
      tasks: [{ title: 'Verificar listado VIP', details: 'En tablet' }],
    })

    expect(created.eventId).toBe(eventId)
    expect(created.status).toBe('scheduled')
    expect(created.tasks).toHaveLength(1)

    const listed = await api.listStaffShifts(eventId, { doorId: 'door-1', status: 'scheduled' })
    expect(listed.some((s) => s.id === created.id)).toBe(true)

    const updated = await api.updateStaffShift(eventId, created.id, {
      locationLabel: 'Puerta Principal',
      updateNotes: true,
      notes: 'Ubicación actualizada',
    })
    expect(updated.locationLabel).toBe('Puerta Principal')
    expect(updated.notes).toBe('Ubicación actualizada')

    const extraTask = await api.addStaffShiftTask(eventId, created.id, {
      title: 'Confirmar radio',
      sortOrder: 2,
    })
    expect(extraTask.isCompleted).toBe(false)

    const toggled = await api.updateStaffShiftTask(eventId, created.id, extraTask.id, {
      isCompleted: true,
    })
    expect(toggled.isCompleted).toBe(true)
    expect(toggled.completedAt).not.toBeNull()

    await api.deleteStaffShiftTask(eventId, created.id, extraTask.id)
    const afterTaskDelete = await api.listStaffShifts(eventId)
    const found = afterTaskDelete.find((s) => s.id === created.id)
    expect(found?.tasks).toHaveLength(1)

    await api.deleteStaffShift(eventId, created.id)
    const afterDelete = await api.listStaffShifts(eventId)
    expect(afterDelete.some((s) => s.id === created.id)).toBe(false)
  })

  it('crea, resuelve, usa para marcar tarea y revoca enlaces de equipo', async () => {
    const api = new MockApiClient()
    const eventId = 'ev-0001'

    const shift = await api.createStaffShift(eventId, {
      roleTitle: 'Voluntario',
      locationLabel: 'Mesa de Registro',
      assigneeName: 'Carlos Gómez',
      startsAt: '2026-12-20T18:00:00Z',
      endsAt: '2026-12-20T22:00:00Z',
      tasks: [{ title: 'Entregar kits' }],
    })

    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString()
    const created = await api.createTeamShareLink(eventId, {
      shiftId: shift.id,
      label: 'Equipo Mesa 1',
      scope: 'shift_tasks',
      expiresAt,
    })

    expect(created.token).toBeTruthy()
    expect(created.link.status).toBe('active')
    expect(created.link.useCount).toBe(0)

    const listed = await api.listTeamShareLinks(eventId)
    expect(listed).toHaveLength(1)
    expect('token' in listed[0]).toBe(false)

    const resolved = await api.resolveTeamShareLink({ token: created.token })
    expect(resolved.linkId).toBe(created.link.id)
    expect(resolved.eventId).toBe(eventId)
    expect(resolved.shiftId).toBe(shift.id)
    expect(resolved.label).toBe('Equipo Mesa 1')

    const updatedTask = await api.updateStaffShiftTask(
      eventId,
      shift.id,
      shift.tasks[0].id,
      { isCompleted: true },
      created.token,
    )
    expect(updatedTask.isCompleted).toBe(true)
    expect(updatedTask.completedByName).toBe('Equipo Mesa 1')

    const revoked = await api.revokeTeamShareLink(eventId, created.link.id)
    expect(revoked.status).toBe('revoked')
    expect(revoked.revokedAt).not.toBeNull()

    await expect(api.resolveTeamShareLink({ token: created.token })).rejects.toMatchObject({
      status: 410,
      code: 'TEAM_LINK_REVOKED',
    })
  })
})
