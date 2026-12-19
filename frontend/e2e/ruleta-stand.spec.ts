import { test, expect } from '@playwright/test'

test.use({ hasTouch: true })

test.describe('Ruleta de premios en stand (modo mock)', () => {
  test.beforeEach(async ({ page }) => {
    // Encender el interruptor sorteo.prize-wheel en el estado del mock antes de abrir el stand.
    await page.goto('/admin/feature-switches')
    const checkbox = page.getByLabel('Ruleta de premios en stand')
    await expect(checkbox).toBeVisible()
    if (!(await checkbox.isChecked())) {
      await checkbox.click()
      await expect(checkbox).toBeChecked()
      await page.waitForTimeout(400)
    }
  })

  test('doble pulsación real gira una sola vez, soporta toque y tecla, y tecla en resultado solo cierra', async ({
    page,
  }) => {
    await page.goto('/ruleta/wheel-demo-stand-01')

    const spinBtn = page.getByTestId('stand-spin-button')
    await expect(spinBtn).toBeVisible()
    await expect(spinBtn).toBeEnabled()

    // Doble pulsación real con toque (tap) + clic inmediato mientras gira.
    await spinBtn.tap()
    await spinBtn.click({ force: true })
    await expect(spinBtn).toBeDisabled()
    await expect(spinBtn).toContainText('GIRANDO...')

    const modal = page.getByTestId('stand-result-modal')
    await expect(modal).toBeVisible({ timeout: 10000 })

    // Con resultado abierto, pulsar Espacio solo cierra el resultado y NO gira de nuevo (B6).
    await page.keyboard.press('Space')
    await expect(modal).toBeHidden()
    await expect(spinBtn).toBeEnabled()

    // Segunda pulsación de Espacio sí inicia un nuevo giro.
    await page.keyboard.press('Space')
    await expect(spinBtn).toBeDisabled()
    await expect(modal).toBeVisible({ timeout: 10000 })
  })

  test('abrir configuración guardada y guardar sin tocar nada conserva los datos (A1)', async ({
    page,
  }) => {
    // Navegar a la configuración de la ruleta del evento demo.
    await page.goto('/eventos')
    const firstEvent = page.locator('a[href^="/eventos/"]').first()
    await expect(firstEvent).toBeVisible()
    const href = await firstEvent.getAttribute('href')
    const eventId = href?.split('/eventos/')[1]?.split('?')[0] ?? 'evt-demo-1'

    await page.goto(`/eventos/${eventId}/ruleta`)
    const nameInput = page.locator('input[type="text"]').first()
    await expect(nameInput).toBeVisible()
    const originalName = await nameInput.inputValue()

    await page.getByRole('button', { name: /Guardar cambios|Crear ruleta/ }).click()
    await page.reload()

    await expect(page.locator('input[type="text"]').first()).toHaveValue(originalName)
  })

  test('sin conexión el stand avisa, no gira y al volver la red el aviso se cierra', async ({
    page,
    context,
  }) => {
    await page.goto('/ruleta/wheel-demo-stand-01')
    const spinBtn = page.getByTestId('stand-spin-button')
    await expect(spinBtn).toBeEnabled()

    await context.setOffline(true)
    await expect(page.getByTestId('stand-offline-banner')).toBeVisible()
    await spinBtn.click()
    await expect(spinBtn).toHaveText(/GIRAR/)

    await context.setOffline(false)
    await expect(page.getByTestId('stand-offline-banner')).toBeHidden()
  })

  test('cambiar a raspa y gana no gira, y el botón cabe en ventana baja y en móvil', async ({
    page,
  }) => {
    await page.goto('/ruleta/wheel-demo-stand-01')
    const spinBtn = page.getByTestId('stand-spin-button')
    await page.getByRole('button', { name: 'Raspa y gana' }).click()
    await expect(spinBtn).toHaveText(/GIRAR/)
    await page.getByRole('button', { name: 'Ruleta', exact: true }).click()
    await expect(spinBtn).toBeEnabled()

    await page.setViewportSize({ width: 1366, height: 650 })
    await expect(spinBtn).toBeInViewport({ ratio: 1 })
    const rueda = page.getByTestId('stand-wheel-trigger')
    await expect(rueda).toBeInViewport({ ratio: 1 })

    await page.setViewportSize({ width: 390, height: 844 })
    await expect(rueda).toBeInViewport({ ratio: 1 })
    await spinBtn.scrollIntoViewIfNeeded()
    await expect(spinBtn).toBeInViewport({ ratio: 1 })
  })

  test('abrir stand solo se habilita cuando está cerrado; lanzar es un botón aparte', async ({
    page,
  }) => {
    await page.goto('/eventos')
    const href = await page.locator('a[href^="/eventos/"]').first().getAttribute('href')
    const eventId = href?.split('/eventos/')[1]?.split('?')[0]
    await page.goto(`/eventos/${eventId}/ruleta`)

    // El evento puede no traer ruleta: se crea una, que nace cerrada.
    await page.getByRole('button', { name: /Guardar cambios|Crear ruleta/ }).click()

    const abrir = page.getByRole('button', { name: 'Abrir stand' })
    await expect(page.getByRole('button', { name: 'Lanzar ruleta' })).toBeEnabled()
    await expect(abrir).toBeEnabled()
    await abrir.click()
    await expect(abrir).toBeDisabled()
    await page.getByRole('button', { name: 'Acciones del stand' }).click()
    await page.getByRole('button', { name: 'Cerrar stand' }).click()
    await expect(abrir).toBeEnabled()
  })
})
