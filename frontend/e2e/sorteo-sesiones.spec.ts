import { expect, test, type Page } from '@playwright/test'
import { abrir, crearEvento } from './sorteo.helpers'

// Un congreso con sesiones, en modo `mock`: el formulario público no deja inscribirse en dos a la
// misma hora, y la puerta de una sesión deja pasar solo a quien está inscrito (o lo inscribe ahí).
async function sesion(page: Page, nombre: string, desde: string, hasta: string) {
  await page.getByLabel('Sesión', { exact: true }).fill(nombre)
  await page.getByLabel('Desde').fill(desde)
  await page.getByLabel('Hasta').fill(hasta)
  await page.getByLabel('Abierta en el formulario público').check()
  await page.getByRole('button', { name: 'Agregar sesión' }).click()
  await expect(page.locator('li').filter({ hasText: nombre }).first()).toBeVisible()
}

test('inscripción pública sin choques y puerta de sesión', async ({ page }) => {
  test.setTimeout(120_000)
  await abrir(page, '/eventos')
  await crearEvento(page, 'Congreso 2027', 'Conferencia o congreso')
  const eventoUrl = page.url().split('?')[0]
  // El formulario público solo agrega a desconocidos si el evento admite registros nuevos.
  const registro = page.getByRole('checkbox', { name: 'Registro en la puerta' })
  await registro.click()
  await expect(registro).toBeChecked()

  await page.getByRole('tab', { name: 'Sesiones' }).click()
  await sesion(page, 'Conferencia IA', '10:00', '11:00')
  await sesion(page, 'Conferencia Ventas', '10:00', '11:00')
  await sesion(page, 'Cierre', '11:00', '12:00')

  // La puerta de la conferencia de IA.
  await page.getByRole('tab', { name: 'Puertas' }).click()
  await page.getByLabel('Nombre de la puerta nueva').fill('Sala A')
  await page.getByLabel('De qué es la puerta').selectOption({ label: 'Conferencia IA' })
  await page.getByRole('button', { name: 'Agregar puerta' }).click()
  await expect(page.locator('ul').getByText('Sala A', { exact: true })).toBeVisible()

  // El formulario público.
  const eventId = eventoUrl.split('/').pop()!
  await page.goto(`/inscripcion/${eventId}`, { waitUntil: 'domcontentloaded' })
  await page.getByRole('checkbox', { name: /Conferencia IA/ }).check()
  await expect(page.getByRole('checkbox', { name: /Conferencia Ventas/ })).toBeDisabled()
  await page.getByRole('checkbox', { name: /Cierre/ }).check()
  await page.getByLabel('Tu correo o tu ID (cédula, carné)').fill('marta@congreso.example')
  await page.getByLabel('Tu nombre completo').fill('Marta Reyes')
  await page.getByRole('button', { name: 'Inscribirme' }).click()
  await expect(page.getByRole('heading', { name: 'Quedaste inscrito' })).toBeVisible()

  // Otra persona, inscrita solo en Ventas.
  await page.goto(`/inscripcion/${eventId}`, { waitUntil: 'domcontentloaded' })
  await page.getByRole('checkbox', { name: /Conferencia Ventas/ }).check()
  await page.getByLabel('Tu correo o tu ID (cédula, carné)').fill('pablo@congreso.example')
  await page.getByLabel('Tu nombre completo').fill('Pablo Díaz')
  await page.getByRole('button', { name: 'Inscribirme' }).click()
  await expect(page.getByRole('heading', { name: 'Quedaste inscrito' })).toBeVisible()

  // En la puerta de IA: Marta entra; Pablo no está inscrito y se le puede inscribir... salvo que
  // choca con Ventas, a la misma hora.
  await page.goto(`/puerta/${eventId}`, { waitUntil: 'domcontentloaded' })
  await page.getByLabel('Puerta', { exact: true }).selectOption({ label: 'Sala A' })
  const lector = page.getByLabel('Código, ID o cédula')
  await lector.fill('marta@congreso.example')
  await lector.press('Enter')
  await expect(page.getByRole('status')).toContainText('Puede pasar')

  await lector.fill('pablo@congreso.example')
  await lector.press('Enter')
  await expect(page.getByRole('status')).toContainText('No está inscrita en esta sesión')
  await page.getByRole('button', { name: 'Inscribir aquí y registrar la entrada' }).click()
  await expect(page.getByText(/a la misma hora que «Conferencia Ventas»/)).toBeVisible()
})
