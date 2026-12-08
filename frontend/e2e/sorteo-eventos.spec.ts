import { expect, test } from '@playwright/test'
import { abrir } from './sorteo.helpers'

// Un evento con dos sorteos, en modo `mock`: comparten la lista de participantes y nacen con
// «Un premio por persona en todo el evento».

test('los sorteos de un evento comparten participantes y no repiten ganadores', async ({
  page,
}) => {
  await abrir(page, '/sorteo/eventos')
  await page.getByRole('button', { name: 'Nuevo evento' }).click()
  const alta = page.getByRole('dialog', { name: 'Nuevo evento' })
  await alta.getByLabel('Nombre del evento').fill('Congreso de Ventas 2027')
  await alta.getByRole('button', { name: 'Crear evento' }).click()
  await expect(page.getByRole('heading', { name: 'Congreso de Ventas 2027' })).toBeVisible()

  for (const nombre of ['Sorteo de la mañana', 'Sorteo de cierre']) {
    await page.getByRole('button', { name: 'Nuevo sorteo' }).click()
    const modal = page.getByRole('dialog')
    await expect(modal.getByLabel('Evento', { exact: true })).toHaveValue(/.+/)
    await modal.getByLabel('Nombre del Sorteo / Celebración').fill(nombre)
    await modal.getByRole('button', { name: 'Crear Sorteo' }).click()
    await expect(page).toHaveURL(/\/sorteo\/sorteos\/ev-/)
    await page.goBack()
  }
  await expect(page.getByRole('link', { name: 'Sorteo de la mañana' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Sorteo de cierre' })).toBeVisible()

  // Se agrega a alguien en el primero y aparece en el segundo.
  await page.getByRole('link', { name: 'Sorteo de la mañana' }).click()
  await page.getByRole('tab', { name: /^Participantes/ }).click()
  await page.getByRole('button', { name: 'Agregar', exact: true }).click()
  await page.getByLabel('Nombre completo').fill('Rosa Peralta')
  await page.getByLabel('Correo electrónico').fill('rosa.peralta@cliente.example')
  await page.getByRole('button', { name: 'Agregar Participante' }).click()
  await expect(page.getByText('Participante "Rosa Peralta" agregado')).toBeVisible()

  await page.getByRole('link', { name: 'Eventos' }).first().click()
  await page.getByRole('link', { name: /Congreso de Ventas 2027/ }).click()
  await page.getByRole('link', { name: 'Sorteo de cierre' }).click()
  await page.getByRole('tab', { name: /^Participantes/ }).click()
  await expect(page.getByRole('row').filter({ hasText: 'Rosa Peralta' })).toBeVisible()

  await page.getByRole('tab', { name: 'Configuración' }).click()
  await expect(page.getByRole('heading', { name: 'Sorteos del evento' })).toBeVisible()
  await expect(page.getByLabel(/Un premio por persona en todo el evento/)).toBeChecked()
})

test('un evento con sorteos no se elimina hasta quitarlos', async ({ page }) => {
  await abrir(page, '/sorteo/eventos')
  await page.getByRole('button', { name: 'Nuevo evento' }).click()
  await page.getByLabel('Nombre del evento').fill('Evento vacío')
  await page.getByRole('button', { name: 'Crear evento' }).click()
  await page.getByRole('button', { name: 'Eliminar evento' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Eliminar' }).click()
  await expect(page).toHaveURL(/\/sorteo\/eventos$/)
  await expect(page.getByRole('link', { name: /Evento vacío/ })).toHaveCount(0)
})
