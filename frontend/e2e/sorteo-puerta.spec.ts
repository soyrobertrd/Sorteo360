import { expect, test } from '@playwright/test'
import { abrir } from './sorteo.helpers'

// Las puertas del evento y la entrada por ellas, en modo `mock`.
test('se crea una puerta y se registra la entrada por ID, con aviso si ya entró', async ({
  page,
}) => {
  await abrir(page, '/sorteo/sorteos/ev-0001?tab=participantes')
  await page.getByLabel('Nombre de la puerta nueva').fill('Puerta norte')
  await page.getByRole('button', { name: 'Agregar puerta' }).click()
  await expect(page.locator('ul').getByText('Puerta norte', { exact: true })).toBeVisible()

  // Alguien que todavía no entró.
  await page.getByRole('button', { name: 'Agregar', exact: true }).click()
  await page.getByLabel('Nombre completo').fill('Rosa Peralta')
  await page.getByLabel('Correo electrónico').fill('rosa.peralta@cliente.example')
  await page.getByRole('button', { name: 'Agregar Participante' }).click()
  await expect(page.getByText('Participante "Rosa Peralta" agregado')).toBeVisible()
  // Este sorteo marca la entrada al agregar: se retira para probar la puerta.
  await page.getByLabel('Buscar participantes').fill('Rosa Peralta')
  const fila = page.getByRole('row').filter({ hasText: 'Rosa Peralta' })
  await fila.getByTitle(/clic para retirar el check-in/).click()
  await expect(fila.getByTitle('Clic para marcar el check-in')).toBeVisible()

  await page.goto('/puerta/ev-0001', { waitUntil: 'domcontentloaded' })
  await page.getByLabel('Puerta', { exact: true }).selectOption({ label: 'Puerta norte' })
  const lector = page.getByLabel('Código, ID o cédula')
  await lector.fill('rosa.peralta@cliente.example')
  await lector.press('Enter')
  const resultado = page.getByRole('status')
  await expect(resultado).toContainText('Puede pasar')
  await expect(resultado).toContainText('Rosa Peralta')

  await lector.fill('rosa.peralta@cliente.example')
  await lector.press('Enter')
  await expect(resultado).toContainText('Ya había entrado')
  await expect(resultado).toContainText('por Puerta norte')

  await lector.fill('no-existe-123')
  await lector.press('Enter')
  await expect(resultado).toContainText(/no está en la lista/i)

  await page.getByRole('tab', { name: /nombre/i }).click()
  await page.getByLabel('Buscar por nombre o ID').fill('rosa peralta')
  await expect(page.getByText('Ya entró')).toBeVisible()
})
