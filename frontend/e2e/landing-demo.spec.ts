import { expect, test } from '@playwright/test'
import { abrir } from './sorteo.helpers'

// "Solicitar una demo" en modo `mock`: el formulario guarda la solicitud y platform-admin la ve.
test('una solicitud de demo del landing llega a Administración y se marca contactada', async ({
  page,
}) => {
  await abrir(page, '/')
  await page
    .getByRole('button', { name: /Solicitar una demo/ })
    .first()
    .click()
  const modal = page.getByRole('dialog', { name: 'Solicitar una demo' })
  await modal.getByLabel(/^Nombre/).fill('Carla Méndez')
  await modal.getByLabel(/^Empresa/).fill('Hotel del Mar')
  await modal.getByLabel(/^Correo/).fill('carla@hoteldelmar.example')
  await modal.getByLabel('Personas').fill('250')
  await modal.getByRole('button', { name: 'Enviar solicitud' }).click()
  await expect(modal.getByText('Recibimos tu solicitud.')).toBeVisible()

  await abrir(page, '/admin')
  await page.getByRole('link', { name: 'Abrir Solicitudes de demo' }).click()
  await expect(page.getByText('Carla Méndez · Hotel del Mar')).toBeVisible()
  await page.getByRole('button', { name: 'Marcar contactada' }).click()
  await expect(page.getByText('No hay solicitudes en esta vista.')).toBeVisible()
  await page.getByRole('button', { name: /^Contactada/ }).click()
  await expect(page.getByText('Carla Méndez · Hotel del Mar')).toBeVisible()
})
