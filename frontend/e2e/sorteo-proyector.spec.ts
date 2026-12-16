import { expect, test } from '@playwright/test'
import { abrir, girar, lanzar, salir } from './sorteo.helpers'

// Desde el Inicio, "Modo proyector" abre la pantalla del público y deja la consola en esta pestaña.
// Antes del primer premio se queda la portadilla sola; que al girar salga el ganador prueba que
// la consola está conectada.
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
  await expect(proyector.getByRole('heading', { level: 1 })).toHaveText(
    'El sorteo empieza en unos minutos',
    { timeout: 60_000 },
  )
  await girar(page)
  await expect(proyector.getByText('Gana', { exact: true })).toBeVisible({ timeout: 60_000 })
})
