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

test('en el teléfono, la barra de Eventos acompaña también en Administración y en el portal', async ({
  page,
}) => {
  for (const ruta of ['/app', '/admin', '/admin/usuarios', '/contactos', '/configuracion']) {
    await page.goto(ruta)
    const barra = page.getByRole('navigation', { name: 'Rifas en vivo' })
    await expect(barra.getByRole('link', { name: 'Eventos' })).toBeVisible()
  }
})

test('en el teléfono, las páginas sin login tienen menú de hamburguesa', async ({ page }) => {
  for (const ruta of ['/', '/sorteo-gratis', '/sorteos', '/terminos', '/publico/eventos']) {
    await page.goto(ruta)
    await page.getByRole('button', { name: 'Abrir el menú' }).click()
    await expect(page.getByRole('navigation', { name: 'Menú' })).toBeVisible()
  }
  await page.getByRole('link', { name: 'Calendario' }).first().click()
  await expect(page).toHaveURL(/\/publico\/calendario/)
})
