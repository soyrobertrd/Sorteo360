import { afterEach, describe, expect, it, vi } from 'vitest'
import { HttpApiClient } from '../http'
import { MockApiClient } from './mockClient'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('Fase 2 — MockApiClient (formularios dinámicos, aprobación y RSVP)', () => {
  it('devuelve un esquema vacío por defecto y persiste versiones al guardar', async () => {
    const client = new MockApiClient()

    const initial = await client.getRegistrationFormSchema('evt-1', 'vip')
    expect(initial.eventId).toBe('evt-1')
    expect(initial.participantType).toBe('vip')
    expect(initial.version).toBe(1)
    expect(initial.fields).toEqual([])

    const saved = await client.saveRegistrationFormSchema('evt-1', {
      participantType: 'vip',
      fields: [
        {
          key: 'dietary_restriction',
          label: 'Restricción alimentaria',
          type: 'select',
          required: false,
          options: ['ninguna', 'vegetariana', 'otra'],
        },
        {
          key: 'dietary_other',
          label: 'Especifique',
          type: 'text',
          required: true,
          maxLength: 200,
          visibleWhen: { field: 'dietary_restriction', operator: 'eq', value: 'otra' },
        },
      ],
    })
    expect(saved.version).toBe(1)
    expect(saved.fields).toHaveLength(2)

    const updated = await client.saveRegistrationFormSchema('evt-1', {
      participantType: 'vip',
      fields: saved.fields,
      isActive: true,
    })
    expect(updated.version).toBe(2)

    const publicSchema = await client.getPublicFormSchema('evt-1', 'vip')
    expect(publicSchema.version).toBe(2)
    expect(publicSchema.fields).toHaveLength(2)
  })

  it('decide aprobación de una inscripción con nota opcional', async () => {
    const client = new MockApiClient()

    const approved = await client.decideRegistrationApproval('evt-1', 'reg-1', {
      status: 'approved',
      note: 'Confirmado por gerencia',
    })
    expect(approved.registrationId).toBe('reg-1')
    expect(approved.approvalStatus).toBe('approved')
    expect(approved.approvalNote).toBe('Confirmado por gerencia')
    expect(approved.approvalDecidedAt).toBeTruthy()

    const rejected = await client.decideRegistrationApproval('evt-1', 'reg-2', {
      status: 'rejected',
    })
    expect(rejected.approvalStatus).toBe('rejected')
    expect(rejected.approvalNote).toBeNull()
  })

  it('registra RSVP público y rechaza token vacío o con límite', async () => {
    const client = new MockApiClient()

    const yes = await client.submitPublicRsvp({ token: 'demo-privado', status: 'rsvp_yes' })
    expect(yes.rsvpStatus).toBe('rsvp_yes')
    expect(yes.rsvpRespondedAt).toBeTruthy()

    const no = await client.submitPublicRsvp({ token: 'demo-privado', status: 'rsvp_no' })
    expect(no.rsvpStatus).toBe('rsvp_no')

    await expect(client.submitPublicRsvp({ token: '   ', status: 'rsvp_yes' })).rejects.toMatchObject(
      { status: 404, code: 'PUBLIC_REGISTRATION_NOT_FOUND' },
    )

    await expect(
      client.submitPublicRsvp({ token: 'demo-limite', status: 'rsvp_no' }),
    ).rejects.toMatchObject({ status: 429, code: 'RATE_LIMITED' })
  })
})

describe('Fase 2 — HttpApiClient contratos de red', () => {
  it('envía rutas, métodos y cuerpo esperados (token RSVP solo en body)', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () => jsonResponse({}))
    const client = new HttpApiClient()

    await client.getRegistrationFormSchema('evt-1', 'speaker')
    await client.saveRegistrationFormSchema('evt-1', {
      participantType: 'speaker',
      fields: [],
    })
    await client.getPublicFormSchema('evt-1', 'speaker')
    await client.decideRegistrationApproval('evt-1', 'reg-9', {
      status: 'approved',
      note: 'ok',
    })
    await client.submitPublicRsvp({ token: 'tok-secreto-123', status: 'rsvp_yes' })

    expect(fetchMock).toHaveBeenCalledTimes(5)

    const [getSchemaUrl] = fetchMock.mock.calls[0]
    expect(String(getSchemaUrl)).toContain(
      '/v1/convocatorias/events/evt-1/form-schema?participantType=speaker',
    )

    const [saveSchemaUrl, saveSchemaInit] = fetchMock.mock.calls[1]
    expect(String(saveSchemaUrl)).toContain('/v1/convocatorias/events/evt-1/form-schema')
    expect(saveSchemaInit?.method).toBe('PUT')

    const [publicSchemaUrl] = fetchMock.mock.calls[2]
    expect(String(publicSchemaUrl)).toContain(
      '/v1/public/events/evt-1/form-schema?participantType=speaker',
    )

    const [approvalUrl, approvalInit] = fetchMock.mock.calls[3]
    expect(String(approvalUrl)).toContain('/v1/convocatorias/registrations/reg-9/approval')
    expect(approvalInit?.method).toBe('POST')
    expect(JSON.parse(String(approvalInit?.body))).toEqual({ status: 'approved', note: 'ok' })

    const [rsvpUrl, rsvpInit] = fetchMock.mock.calls[4]
    expect(String(rsvpUrl)).toContain('/v1/public/invitations/rsvp')
    expect(String(rsvpUrl)).not.toContain('tok-secreto-123')
    expect(rsvpInit?.method).toBe('POST')
    expect(JSON.parse(String(rsvpInit?.body))).toEqual({
      token: 'tok-secreto-123',
      status: 'rsvp_yes',
    })
  })
})
