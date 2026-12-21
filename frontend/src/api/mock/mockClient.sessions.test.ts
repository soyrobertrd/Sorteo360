import { describe, expect, it } from 'vitest'
import { MockApiClient } from './mockClient'

describe('MockApiClient — sesiones (cuotas) y registro grupal', () => {
  const eventId = 'ev-0001'

  it('guarda y consulta cuotas de sesión con capacidad finita y null', async () => {
    const client = new MockApiClient()

    const saved = await client.saveSessionQuotas(eventId, {
      sessions: [
        {
          sessionId: 'ses-pub',
          name: 'Keynote Principal',
          room: 'Auditorio A',
          capacity: null,
          accessMode: 'public',
        },
        {
          sessionId: 'ses-vip',
          name: 'Taller VIP',
          room: 'Sala 2',
          capacity: 1,
          accessMode: 'registered_only',
        },
      ],
    })

    expect(saved).toHaveLength(2)
    expect(saved[0]).toMatchObject({
      sessionId: 'ses-pub',
      capacity: null,
      reservedCount: 0,
      remainingCapacity: null,
      isFull: false,
      accessMode: 'public',
    })
    expect(saved[1]).toMatchObject({
      sessionId: 'ses-vip',
      capacity: 1,
      reservedCount: 0,
      remainingCapacity: 1,
      isFull: false,
      accessMode: 'registered_only',
    })

    const listed = await client.getSessionQuotas(eventId)
    expect(listed).toEqual(saved)

    const pub = await client.getPublicSessions(eventId)
    expect(pub).toEqual(saved)
  })

  it('reserva en modo public y respeta el cupo máximo y duplicados', async () => {
    const client = new MockApiClient()
    await client.saveSessionQuotas(eventId, {
      sessions: [
        {
          sessionId: 'ses-cap-1',
          name: 'Workshop Cupo 1',
          capacity: 1,
          accessMode: 'public',
        },
      ],
    })

    const res = await client.reservePublicSession(eventId, 'ses-cap-1', {
      email: 'ana@ejemplo.com',
      name: 'Ana Pérez',
    })

    expect(res.sessionId).toBe('ses-cap-1')
    expect(res.attendeeEmail).toBe('ana@ejemplo.com')

    const after = await client.getPublicSessions(eventId)
    expect(after[0].reservedCount).toBe(1)
    expect(after[0].remainingCapacity).toBe(0)
    expect(after[0].isFull).toBe(true)

    await expect(
      client.reservePublicSession(eventId, 'ses-cap-1', {
        email: 'ana@ejemplo.com',
        name: 'Ana Pérez',
      }),
    ).rejects.toMatchObject({ status: 409 })

    await expect(
      client.reservePublicSession(eventId, 'ses-cap-1', {
        email: 'luis@ejemplo.com',
        name: 'Luis Gómez',
      }),
    ).rejects.toMatchObject({ status: 409 })
  })

  it('exige registro previo para registered_only y check-in para checked_in_only', async () => {
    const client = new MockApiClient()
    await client.saveSessionQuotas(eventId, {
      sessions: [
        {
          sessionId: 'ses-reg',
          name: 'Sesión Registrados',
          capacity: 10,
          accessMode: 'registered_only',
        },
        {
          sessionId: 'ses-in',
          name: 'Sesión Check-in',
          capacity: 10,
          accessMode: 'checked_in_only',
        },
      ],
    })

    await expect(
      client.reservePublicSession(eventId, 'ses-reg', {
        email: 'desconocido@ejemplo.com',
        name: 'Desconocido',
      }),
    ).rejects.toMatchObject({ status: 403 })

    // Registrar un grupo deja al líder registrado pero sin check-in.
    const group = await client.registerGroup(eventId, {
      leader: { firstName: 'Carlos', lastName: 'Ruiz', email: 'carlos@ejemplo.com' },
      members: [{ firstName: 'Marta', lastName: 'Díaz', email: 'marta@ejemplo.com' }],
    })

    expect(group.totalRegistered).toBe(2)
    expect(group.members[0].isLeader).toBe(true)
    expect(group.members[1].isLeader).toBe(false)

    // Ahora sí puede reservar en registered_only.
    const regRes = await client.reservePublicSession(eventId, 'ses-reg', {
      email: 'carlos@ejemplo.com',
      name: 'Carlos Ruiz',
    })
    expect(regRes.sessionId).toBe('ses-reg')

    // Pero no en checked_in_only porque aún no tiene check-in.
    await expect(
      client.reservePublicSession(eventId, 'ses-in', {
        email: 'carlos@ejemplo.com',
        name: 'Carlos Ruiz',
      }),
    ).rejects.toMatchObject({ status: 403 })
  })

  it('rechaza registro grupal sin integrantes o con correos duplicados', async () => {
    const client = new MockApiClient()

    await expect(
      client.registerGroup(eventId, {
        leader: { firstName: 'Ana', lastName: 'López', email: 'ana@ejemplo.com' },
        members: [],
      }),
    ).rejects.toMatchObject({ status: 400 })

    await expect(
      client.registerGroup(eventId, {
        leader: { firstName: 'Ana', lastName: 'López', email: 'ana@ejemplo.com' },
        members: [{ firstName: 'Otro', lastName: 'Igual', email: 'ANA@ejemplo.com' }],
      }),
    ).rejects.toMatchObject({ status: 400 })
  })
})
