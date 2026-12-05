import { expect, test } from '@playwright/test'
import { abrir, lanzar } from './sorteo.helpers'

// El tablero pide la presencia de los ganadores del lote si el sorteo la exige (raffle-0001 sí).
test('tablero: confirma a uno y anula por ausente al resto al acabarse el tiempo', async ({
  page,
}) => {
  test.setTimeout(120_000)
  await page.addInitScript(() => {
    localStorage.setItem('sorteo360.formato.ev-0001', 'tablero')
    localStorage.setItem('sorteo360.presencia.ev-0001', '30')
  })
  await abrir(page, '/sorteo/sorteos/ev-0001')
  await lanzar(page)

  // El grupo de 30 bonos: un lote de 10, sin foto.
  const grupo = page.getByRole('combobox', { name: 'Grupo de premios' })
  const bonos = await grupo.locator('option', { hasText: 'Ronda 3' }).getAttribute('value')
  await grupo.selectOption(bonos!)
  await page.getByRole('button', { name: 'Sortear 10 premios' }).click()
  const dialogo = page.getByRole('dialog', { name: '¿Están en la sala?' })
  await expect(dialogo).toBeVisible({ timeout: 30_000 })
  await expect(page.getByRole('button', { name: 'Esperando presencia…' })).toBeDisabled()
  // La cuenta va en la consola y en la pantalla del público (aquí, la vista previa).
  await expect(page.getByRole('timer')).toHaveCount(2)

  const presentes = dialogo.getByRole('button', { name: 'Presente', exact: true })
  await expect(presentes).toHaveCount(10)
  await presentes.first().click()
  await expect(presentes).toHaveCount(9)

  // A los 30 s se anula a quien falte y la cuenta se cierra.
  await expect(dialogo).toBeHidden({ timeout: 45_000 })
  await expect(page.getByRole('timer')).toHaveCount(0)
  await expect(page.getByText('9 ganadores no se presentaron a tiempo.')).toBeVisible()
  // Solo queda quien se presentó; los 9 premios vuelven al grupo.
  await expect(page.getByRole('button', { name: 'No se presentó' })).toHaveCount(1)
  await expect(page.getByText('Quedan 29 de 30 en este grupo.')).toBeVisible()
  await expect(page.getByRole('button', { name: /^Sortear \d+ premios?$/ })).toBeEnabled()
})
