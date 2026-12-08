import { expect, test } from '@playwright/test'
import { abrir } from './sorteo.helpers'

// La conexión con el sistema del cliente se configura sin programar, en modo `mock`.
test('se configura la consulta por código: pide https y {id}, y guarda la credencial sin mostrarla', async ({
  page,
}) => {
  await abrir(page, '/sorteo/sorteos/ev-0001?tab=participantes')
  const consulta = page.locator('section').filter({ hasText: 'Consulta por código' })
  await consulta.getByRole('button', { name: 'Configurar' }).click()

  await consulta.getByLabel('Dirección (https)').fill('http://sistema.cliente.do/personas')
  await consulta.getByLabel('Nombre').fill('nombre')
  await consulta.getByRole('button', { name: 'Guardar conexión' }).click()
  await expect(consulta.getByText(/Revisa la conexión/)).toBeVisible()

  await consulta.getByLabel('Dirección (https)').fill('https://sistema.cliente.do/personas/{id}')
  await consulta.getByLabel('Credencial').selectOption('bearer')
  await consulta.getByLabel('Secreto').fill('token-de-prueba')
  await consulta.getByRole('button', { name: 'Guardar conexión' }).click()
  await expect(page.getByText('Conexión guardada.')).toBeVisible()
  await expect(consulta.getByText(/con credencial guardada/)).toBeVisible()

  await consulta.getByRole('button', { name: 'Editar' }).click()
  await expect(consulta.getByLabel('Secreto')).toHaveValue('')
  await consulta.getByRole('button', { name: 'Probar conexión' }).click()
  await expect(consulta.getByRole('status')).toContainText('En la demo no se llama')
})
