import { expect, test } from '@playwright/test'
import { abrir } from './sorteo.helpers'

// Panel de usuarios y borrado de sorteos, en modo `mock`. La identidad por defecto es
// Administración General (central_admin): tiene users:manage y events:delete.

test('el administrador crea un usuario con su rol y lo desactiva', async ({ page }) => {
  await abrir(page, '/admin')
  await page.getByRole('link', { name: 'Abrir Usuarios' }).click()
  await expect(page).toHaveURL(/\/admin\/usuarios$/)
  await expect(page.getByRole('cell', { name: 'María Fernández' })).toBeVisible()

  await page.getByRole('button', { name: 'Nuevo usuario' }).click()
  const dialogo = page.getByRole('dialog')
  await dialogo.getByLabel('Nombre').fill('Pedro')
  await dialogo.getByLabel('Apellido').fill('Gómez')
  await dialogo.getByLabel('Correo (es su usuario)').fill('pedro.gomez@banreservas.example')
  await dialogo.getByLabel('Rol').selectOption('opt_director')
  await dialogo.getByLabel('Contraseña temporal').fill('Temporal-2026')
  await dialogo.getByRole('button', { name: 'Crear usuario' }).click()

  const fila = page.getByRole('row').filter({ hasText: 'Pedro Gómez' })
  await expect(fila.getByText('Supervisor')).toBeVisible()
  await expect(fila.getByText('Activo')).toBeVisible()

  await fila.getByRole('button', { name: /^Acciones de / }).click()
  await page.getByRole('button', { name: 'Desactivar', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Desactivar', exact: true }).click()
  await expect(fila.getByText('Desactivado')).toBeVisible()
})

test('el administrador borra un sorteo completado junto con su evento', async ({ page }) => {
  // ev-0003 (Fiesta de Navidad 2025) está completado.
  await abrir(page, '/sorteo/sorteos')
  const fila = page.getByRole('row').filter({ hasText: 'Fiesta de Navidad 2025' })
  await fila.getByRole('button', { name: 'Opciones del sorteo' }).click()
  await page.getByRole('button', { name: 'Eliminar sorteo', exact: true }).click()
  const dialogo = page.getByRole('dialog')
  await expect(dialogo.getByText('se eliminará junto con su evento')).toBeVisible()
  await dialogo.getByRole('button', { name: 'Eliminar sorteo', exact: true }).click()

  await expect(page.getByRole('row').filter({ hasText: 'Fiesta de Navidad 2025' })).toHaveCount(0)
})
