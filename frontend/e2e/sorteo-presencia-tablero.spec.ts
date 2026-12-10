import { expect, test } from '@playwright/test'
import { abrir } from './sorteo.helpers'

// El tablero pide la presencia de los ganadores del lote si el sorteo la exige (raffle-0001 sí).
test('tablero: confirma a uno y deja sin confirmar al resto, que se confirman o se descartan', async ({
  page,
}) => {
  test.setTimeout(120_000)
  await page.addInitScript(() => {
    localStorage.setItem('sorteo360.formato.ev-0001', 'tablero')
  })
  await abrir(page, '/sorteo/sorteos/ev-0001')
  // El tiempo se guarda en el sorteo: se elige 0:30 en el paso de presentación.
  await page.getByRole('button', { name: 'Iniciar Sorteo', exact: true }).click()
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await page
    .getByRole('group', { name: 'Tiempo para confirmar la presencia' })
    .getByRole('button', { name: '0:30' })
    .click()
  await page.getByRole('button', { name: 'Iniciar Sorteo' }).last().click()
  await expect(page).toHaveURL(/\/ejecutar$/)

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

  // A los 30 s quien falte queda sin confirmar (no se anula) y la cuenta se cierra.
  await expect(dialogo).toBeHidden({ timeout: 45_000 })
  await expect(page.getByRole('timer')).toHaveCount(0)
  await expect(page.getByText('9 ganadores no se presentaron a tiempo.')).toBeVisible()
  await expect(page.getByText('Ganadores sin confirmar (9)')).toBeVisible()
  // Nadie volvió al grupo: siguen siendo ganadores hasta confirmarlos o descartarlos.
  await expect(page.getByText('Quedan 20 de 30 en este grupo.')).toBeVisible()

  // Uno aparece: se confirma. Otro no: se descarta y su premio vuelve al grupo.
  await page.getByRole('button', { name: 'Confirmar presente' }).first().click()
  await expect(page.getByText('Ganadores sin confirmar (8)')).toBeVisible()
  await page.getByRole('button', { name: 'Descartar' }).first().click()
  await page.getByRole('dialog').getByRole('button', { name: 'Descartar' }).click()
  await expect(page.getByText('Ganadores sin confirmar (7)')).toBeVisible()
  await expect(page.getByText('Quedan 21 de 30 en este grupo.')).toBeVisible()
  await expect(page.getByRole('button', { name: /^Sortear \d+ premios?$/ })).toBeEnabled()
})
