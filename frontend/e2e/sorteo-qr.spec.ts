import { expect, test } from '@playwright/test'
import { abrir, pestanaConfiguracion } from './sorteo.helpers'

// Registro por QR: con `walk_ins` y sin exigir check-in, el proyector muestra el QR, quien lo abre
// se registra sin sesiones y el contador sube.
test('el QR del proyector registra al instante y sube el contador', async ({ page }) => {
  await abrir(page, '/sorteo/sorteos/ev-0001')
  await pestanaConfiguracion(page).click()
  await page
    .getByRole('checkbox', { name: /check-in|entrada|llegada/i })
    .first()
    // click y no uncheck: el estado viene del servidor, así que la casilla no cambia al instante (uncheck lo exige).
    .click()
  await expect
    .poll(() =>
      page.evaluate(() => {
        const estado = JSON.parse(localStorage.getItem('sorteo360.mock.state.v4') ?? '{}')
        return estado.raffles?.find((r: { eventId: string }) => r.eventId === 'ev-0001')
          ?.requiresCheckIn
      }),
    )
    .toBe(false)
  await page.evaluate(() => {
    const clave = 'sorteo360.mock.state.v4'
    const estado = JSON.parse(localStorage.getItem(clave)!)
    estado.eventos.find((e: { id: string }) => e.id === 'ev-0001').modules = ['raffles', 'walk_ins']
    localStorage.setItem(clave, JSON.stringify(estado))
  })

  await page.goto('/proyector/ev-0001', { waitUntil: 'domcontentloaded' })
  const qr = page.getByLabel('QR para participar')
  await expect(qr).toBeVisible()
  const contador = page.locator('dl div', { hasText: 'participantes' }).locator('dd')
  await expect(contador).not.toHaveText('')
  const antes = Number(await contador.textContent())

  await page.goto((await qr.getAttribute('data-qr-value'))!, { waitUntil: 'domcontentloaded' })
  await page.getByLabel(/Tu correo o tu ID/).fill('qr.nuevo@example.com')
  await page.getByLabel(/Tu nombre completo/).fill('Persona Del Qr')
  await page.getByRole('button', { name: 'Participar' }).click()
  await expect(page.getByRole('heading', { name: 'Ya estás participando' })).toBeVisible()

  await page.goto('/proyector/ev-0001', { waitUntil: 'domcontentloaded' })
  await expect(contador).toHaveText(String(antes + 1))
})
