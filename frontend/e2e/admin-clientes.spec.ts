import { expect, test } from '@playwright/test'
import { abrir } from './sorteo.helpers'

// Clientes de la plataforma, en modo `mock`. La identidad por defecto (central_admin) trae
// platform-admin.

test('se da de alta un cliente, se ve su contraseña temporal y se entra en su cuenta', async ({
  page,
}) => {
  await abrir(page, '/admin')
  await page.getByRole('link', { name: 'Abrir Clientes' }).click()
  await expect(page).toHaveURL(/\/admin\/clientes$/)
  await expect(page.getByRole('cell', { name: 'Banreservas', exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Nuevo cliente' }).click()
  const alta = page.getByRole('dialog', { name: 'Nuevo cliente' })
  await alta.getByLabel('Empresa').fill('Hotel del Mar')
  await alta.getByLabel('Nombre del administrador').fill('Laura Núñez')
  await alta.getByLabel('Correo del administrador').fill('laura@hoteldelmar.example')
  await alta.getByLabel('Plan').selectOption('basic')
  await alta.getByRole('button', { name: 'Crear cliente' }).click()

  const datos = page.getByRole('dialog', { name: 'Hotel del Mar ya tiene cuenta' })
  await expect(datos.getByText('laura@hoteldelmar.example')).toBeVisible()
  await expect(datos.getByText(/^[A-Za-z0-9]{4}-[A-Za-z0-9]{4}-[A-Za-z0-9]{4}$/)).toBeVisible()
  await datos.getByRole('button', { name: 'Entrar en su cuenta' }).click()

  const barra = page.getByRole('status').filter({ hasText: 'Estás en la cuenta de' })
  await expect(barra).toContainText('Hotel del Mar')
  await expect(page).toHaveURL(/\/sorteo\/sorteos$/)

  await barra.getByRole('button', { name: 'Salir' }).click()
  await expect(barra).toHaveCount(0)
  await expect(page).toHaveURL(/\/admin\/clientes$/)
  const fila = page.getByRole('row').filter({ hasText: 'Hotel del Mar' })
  await expect(fila.getByText('Básico')).toBeVisible()
})

test('la cuenta principal no se puede suspender', async ({ page }) => {
  await abrir(page, '/admin/clientes')
  const fila = page.getByRole('row').filter({ hasText: 'Banreservas' })
  await fila.getByRole('button', { name: /^Acciones de / }).click()
  await page.getByRole('button', { name: 'Suspender', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Suspender', exact: true }).click()
  await expect(
    page.getByText('La cuenta principal de la plataforma no se puede suspender.').first(),
  ).toBeVisible()
})
