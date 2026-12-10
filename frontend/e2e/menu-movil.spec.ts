import { expect, test } from '@playwright/test'

test.use({ viewport: { width: 390, height: 844 } })

test('en el teléfono, el botón central de la barra crea un evento o un sorteo', async ({
  page,
}) => {
  await page.goto('/sorteo')
  const crear = page.getByRole('button', { name: 'Crear evento o sorteo' })
  await expect(page.getByRole('button', { name: 'Nuevo sorteo' })).toBeHidden()

  await crear.click()
  await page.getByRole('button', { name: 'Nuevo evento' }).click()
  await expect(page).toHaveURL(/\/eventos\?nuevo=1/)
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.getByRole('button', { name: 'Cerrar' }).click()
  await expect(page).toHaveURL(/\/eventos$/)

  await crear.click()
  await page.getByRole('button', { name: 'Nuevo sorteo' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
})
