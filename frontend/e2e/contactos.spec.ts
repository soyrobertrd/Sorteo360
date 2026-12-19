import { expect, test } from '@playwright/test'

test('Contactos: se agrega a mano, se trae de un evento y se marca "no invitar"', async ({
  page,
}) => {
  await page.goto('/contactos', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Contactos' })).toBeVisible()

  await page.getByRole('button', { name: 'Agregar contacto' }).click()
  const dialogo = page.getByRole('dialog')
  await dialogo.getByLabel('Nombre').fill('Zoraida')
  await dialogo.getByLabel('Correo').fill('zoraida@ejemplo.com')
  await dialogo.getByRole('button', { name: 'Guardar' }).click()

  await page.getByLabel('Buscar contactos').fill('zoraida')
  const fila = page.getByRole('row', { name: /zoraida@ejemplo\.com/ })
  await expect(fila).toContainText('Se puede invitar')
  await fila.getByRole('button', { name: 'No invitar' }).click()
  await expect(fila).toContainText('Permitir invitar')

  await page.getByRole('button', { name: 'Acciones de contactos' }).click()
  await page.getByRole('button', { name: 'Traer de un evento' }).click()
  const evento = page.getByRole('dialog').getByLabel('Evento')
  await expect(evento.locator('option').nth(1)).toBeAttached()
  await evento.selectOption({ index: 1 })
  await expect(page.getByRole('dialog').getByRole('status')).toContainText(
    'participantes con correo',
  )
})
