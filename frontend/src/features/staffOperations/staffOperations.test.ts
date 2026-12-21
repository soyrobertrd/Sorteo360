import { describe, expect, it } from 'vitest'
import {
  buildAbsoluteShareUrl,
  getScopeMeta,
  getShareLinkStatusLabel,
  getShiftStatusLabel,
  isShareLinkActive,
  TEAM_SHARE_SCOPES,
  toDatetimeLocalValue,
  validateShareLinkForm,
  validateShiftForm,
} from './helpers'

describe('staffOperations helpers', () => {
  it('exposes the three expected team share scopes', () => {
    expect(TEAM_SHARE_SCOPES.map((s) => s.value)).toEqual([
      'door_read',
      'door_checkin',
      'shift_tasks',
    ])
    expect(getScopeMeta('door_checkin').label).toBe('Check-in en puerta')
    expect(getScopeMeta('unknown').label).toBe('unknown')
  })

  it('maps shift statuses to Spanish labels', () => {
    expect(getShiftStatusLabel('scheduled')).toBe('Programado')
    expect(getShiftStatusLabel('active')).toBe('En curso')
    expect(getShiftStatusLabel('completed')).toBe('Completado')
    expect(getShiftStatusLabel('cancelled')).toBe('Cancelado')
  })

  it('detects active, revoked, and expired share links', () => {
    const future = new Date(Date.now() + 3600_000).toISOString()
    const past = new Date(Date.now() - 3600_000).toISOString()

    expect(getShareLinkStatusLabel('active', future)).toBe('Activo')
    expect(isShareLinkActive('active', future)).toBe(true)

    expect(getShareLinkStatusLabel('revoked', future)).toBe('Revocado')
    expect(isShareLinkActive('revoked', future)).toBe(false)

    expect(getShareLinkStatusLabel('active', past)).toBe('Vencido')
    expect(isShareLinkActive('active', past)).toBe(false)
  })

  it('builds absolute share URLs safely', () => {
    expect(buildAbsoluteShareUrl('/team/abc', 'https://app.sorteo360.test/')).toBe(
      'https://app.sorteo360.test/team/abc',
    )
    expect(buildAbsoluteShareUrl('team/abc', 'https://app.sorteo360.test')).toBe(
      'https://app.sorteo360.test/team/abc',
    )
    expect(buildAbsoluteShareUrl('https://other.test/t/1', 'https://app.test')).toBe(
      'https://other.test/t/1',
    )
  })

  it('validates shift creation inputs', () => {
    expect(
      validateShiftForm({
        roleTitle: '',
        locationLabel: 'Puerta A',
        assigneeName: 'Ana',
        startsAt: '2026-12-21T10:00',
        endsAt: '2026-12-21T12:00',
      }),
    ).toBe('El puesto es obligatorio.')

    expect(
      validateShiftForm({
        roleTitle: 'Escáner',
        locationLabel: 'Puerta A',
        assigneeName: 'Ana',
        startsAt: '2026-12-21T14:00',
        endsAt: '2026-12-21T12:00',
      }),
    ).toBe('La hora de fin debe ser posterior a la hora de inicio.')

    expect(
      validateShiftForm({
        roleTitle: 'Escáner',
        locationLabel: 'Puerta A',
        assigneeName: 'Ana',
        startsAt: '2026-12-21T10:00',
        endsAt: '2026-12-21T12:00',
      }),
    ).toBeNull()
  })

  it('validates share link creation inputs', () => {
    const futureLocal = toDatetimeLocalValue(new Date(Date.now() + 7200_000))
    const pastLocal = toDatetimeLocalValue(new Date(Date.now() - 7200_000))

    expect(
      validateShareLinkForm({ label: '', scope: 'door_read', expiresAt: futureLocal }),
    ).toBe('La etiqueta del enlace es obligatoria.')

    expect(
      validateShareLinkForm({ label: 'Equipo', scope: 'invalid', expiresAt: futureLocal }),
    ).toBe('Selecciona un alcance válido.')

    expect(
      validateShareLinkForm({ label: 'Equipo', scope: 'shift_tasks', expiresAt: pastLocal }),
    ).toBe('La fecha de vencimiento debe estar en el futuro.')

    expect(
      validateShareLinkForm({
        label: 'Equipo',
        scope: 'shift_tasks',
        expiresAt: futureLocal,
      }),
    ).toBeNull()
  })
})
