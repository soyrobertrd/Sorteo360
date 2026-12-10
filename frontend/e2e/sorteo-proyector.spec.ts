import { expect, test } from '@playwright/test'
import { abrir, lanzar, salir } from './sorteo.helpers'

// Desde el Inicio, "Modo proyector" abre la pantalla del público y deja la consola en esta pestaña.
// Sin consola, el proyector se queda en "El sorteo empieza en unos minutos".
test('desde el Inicio, el modo proyector abre el proyector y la consola', async ({
  page,
  context,
}) => {
  test.setTimeout(180_000)
  await abrir(page, '/sorteo/sorteos/ev-0001')
  await lanzar(page)
  await salir(page, 'ev-0001')
  await page.goto('/sorteo', { waitUntil: 'domcontentloaded' })

  await page.getByRole('button', { name: 'Ejecutar en vivo' }).click()
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await page.getByRole('button', { name: /Modo proyector/ }).click()
  await page.getByRole('button', { name: 'Siguiente' }).click()
  const ventana = context.waitForEvent('page')
  await page.getByRole('button', { name: 'Iniciar Sorteo en Vivo' }).click()
  const proyector = await ventana

  await expect(proyector).toHaveURL(/\/proyector\/ev-0001$/)
  await expect(page).toHaveURL(/\/sorteos\/ev-0001\/ejecutar$/)
  await expect(proyector.getByText('Preparando el próximo sorteo…')).toBeVisible({
    timeout: 60_000,
  })
})
