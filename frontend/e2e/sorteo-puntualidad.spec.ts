import { expect, test } from '@playwright/test'
import { abrir, pestanaConfiguracion } from './sorteo.helpers'

// Puntualidad: con el interruptor apagado avisa; la hora de corte y el modo quedan guardados.
test('la tarjeta de puntualidad guarda la hora de corte y el premio', async ({ page }) => {
  await abrir(page, '/sorteo/sorteos/ev-0001')
  await pestanaConfiguracion(page).click()
  const modo = page.getByLabel('Premio a la puntualidad')
  await page.getByLabel('Hora de corte (check-in hasta)').fill('2026-12-18T19:00')
  await modo.selectOption('double')
  await expect(page.getByText('La regla de puntualidad todavía no está activada.')).toBeVisible()
  await expect(modo).toHaveValue('off')

  // El mock arranca de `localStorage`: se enciende el interruptor y se recarga.
  await page.evaluate(() => {
    const clave = 'sorteo360.mock.state.v4'
    const estado = JSON.parse(localStorage.getItem(clave) ?? '{}')
    estado.featureSwitches = [
      ...(estado.featureSwitches ?? []),
      { key: 'sorteo.early-bird', enabled: true },
    ]
    localStorage.setItem(clave, JSON.stringify(estado))
  })
  await page.reload({ waitUntil: 'domcontentloaded' })
  await pestanaConfiguracion(page).click()
  await page.getByLabel('Hora de corte (check-in hasta)').fill('2026-12-18T19:00')
  await modo.selectOption('double')
  // El cambio se ve antes de guardarse: se espera a que el mock lo escriba antes de recargar.
  await expect
    .poll(() =>
      page.evaluate(() => {
        const estado = JSON.parse(localStorage.getItem('sorteo360.mock.state.v4') ?? '{}')
        return estado.raffles?.find((r: { eventId: string }) => r.eventId === 'ev-0001')
          ?.earlyBirdMode
      }),
    )
    .toBe('double')

  await page.reload({ waitUntil: 'domcontentloaded' })
  await pestanaConfiguracion(page).click()
  await expect(modo).toHaveValue('double')
  await expect(page.getByLabel('Hora de corte (check-in hasta)')).toHaveValue('2026-12-18T19:00')
})
