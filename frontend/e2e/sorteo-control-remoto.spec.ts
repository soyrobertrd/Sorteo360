import { expect, test } from '@playwright/test'
import { abrir, lanzar } from './sorteo.helpers'

// El teléfono del presentador sortea por la consola, y la pantalla del premio la sigue. En modo
// `mock` el canal en vivo une pestañas del mismo navegador.
test.describe('en el teléfono', () => {
  test.use({ hasTouch: true })

  test('el control remoto sortea un lote y la pantalla del premio muestra a los ganadores', async ({
    page,
    context,
  }) => {
    test.setTimeout(120_000)
    await page.addInitScript(() => {
      localStorage.setItem('sorteo360.formato.ev-0001', 'tablero')
    })
    await abrir(page, '/sorteo/sorteos/ev-0001')
    await lanzar(page)
    const grupo = page.getByRole('combobox', { name: 'Grupo de premios' })
    const bonos = await grupo.locator('option', { hasText: 'Ronda 3' }).getAttribute('value')
    await grupo.selectOption(bonos!)

    const telefono = await context.newPage()
    await telefono.goto('/control/ev-0001', { waitUntil: 'domcontentloaded' })
    const premio = await context.newPage()
    await premio.goto('/pantalla-premio/ev-0001', { waitUntil: 'domcontentloaded' })

    await expect(telefono.getByLabel('Premio en juego')).toHaveValue(bonos!, { timeout: 15_000 })
    await expect(premio.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 15_000 })

    await telefono.getByRole('button', { name: /^Sortear/ }).click()

    // La consola sortea el lote; el teléfono y la pantalla del premio ven a los ganadores.
    await expect(page.getByText('¿Están en la sala?').first()).toBeVisible({ timeout: 30_000 })
    await expect(telefono.getByRole('region', { name: 'Ganadores del último lote' })).toBeVisible({
      timeout: 15_000,
    })
    await expect(premio.getByRole('list', { name: 'Ganadores' }).getByRole('listitem')).toHaveCount(
      10,
      {
        timeout: 15_000,
      },
    )
  })
})

test('en una computadora el control remoto no se abre', async ({ page }) => {
  await abrir(page, '/control/ev-0001')
  await expect(page.getByText('solo se abre en el teléfono')).toBeVisible({ timeout: 60_000 })
  await expect(page.getByRole('button', { name: /^Sortear/ })).toHaveCount(0)
})
