import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const FRONTEND_ROOT = path.resolve(__dirname, '../..')
const nginxConf = fs.readFileSync(path.join(FRONTEND_ROOT, 'nginx.conf'), 'utf8')
const viteConfig = fs.readFileSync(path.join(FRONTEND_ROOT, 'vite.config.ts'), 'utf8')

const EVENTS_PUBLIC_REGEX_STR =
  '^/v1/public/(raffles/verify/|secret-santa/|events/[^/]+/(baskets|passport|speed-trivia|survey-config|survey-entry|pickem|geofence|referrals|album|promo-pins|peer-messages|sessions|calendar\\.ics))'

describe('Proxy routing & Permissions-Policy parity (nginx.conf / vite.config.ts)', () => {
  it('allows self geolocation in nginx Permissions-Policy for geofence check-in', () => {
    expect(nginxConf).toContain('geolocation=(self)')
    expect(nginxConf).not.toContain('geolocation=()')
  })

  it('routes events-service public endpoints to events-service in nginx.conf and vite.config.ts', () => {
    expect(nginxConf).toContain(`location ~ ${EVENTS_PUBLIC_REGEX_STR}`)
    expect(viteConfig).toContain(EVENTS_PUBLIC_REGEX_STR.replace(/\\/g, '\\\\'))
  })

  it('matches events-service public routes without hijacking convocatorias public routes', () => {
    const regex = new RegExp(EVENTS_PUBLIC_REGEX_STR)

    const eventsRoutes = [
      '/v1/public/raffles/verify/ABC-123',
      '/v1/public/secret-santa/tok-xyz',
      '/v1/public/events/11111111-1111-1111-1111-111111111111/baskets',
      '/v1/public/events/11111111-1111-1111-1111-111111111111/baskets/allocate',
      '/v1/public/events/11111111-1111-1111-1111-111111111111/passport',
      '/v1/public/events/11111111-1111-1111-1111-111111111111/passport/scan',
      '/v1/public/events/11111111-1111-1111-1111-111111111111/speed-trivia/live',
      '/v1/public/events/11111111-1111-1111-1111-111111111111/survey-config',
      '/v1/public/events/11111111-1111-1111-1111-111111111111/survey-entry',
      '/v1/public/events/11111111-1111-1111-1111-111111111111/pickem/fixtures',
      '/v1/public/events/11111111-1111-1111-1111-111111111111/geofence/check-in',
      '/v1/public/events/11111111-1111-1111-1111-111111111111/referrals',
      '/v1/public/events/11111111-1111-1111-1111-111111111111/album/claim',
      '/v1/public/events/11111111-1111-1111-1111-111111111111/promo-pins/redeem',
      '/v1/public/events/11111111-1111-1111-1111-111111111111/sessions/2222/waitlist',
      '/v1/public/events/11111111-1111-1111-1111-111111111111/calendar.ics',
    ]
    for (const route of eventsRoutes) {
      expect(regex.test(route), `expected events-service to match ${route}`).toBe(true)
    }

    const convocatoriasRoutes = [
      '/v1/public/events',
      '/v1/public/events/11111111-1111-1111-1111-111111111111',
      '/v1/public/registrations/resolve',
      '/v1/public/registrations',
      '/v1/public/unsubscribe/tok-123',
    ]
    for (const route of convocatoriasRoutes) {
      expect(regex.test(route), `expected convocatorias-service to keep ${route}`).toBe(false)
    }
  })
})
