import { test, expect } from '@playwright/test'

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
)

test('sorteo por facturas: reglas, envío público, aprobación y estado (modo mock)', async ({
  page,
}) => {
  for (const name of [
    'Sorteo ponderado por boletos',
    'Sorteo por facturas (requiere el sorteo ponderado)',
  ]) {
    await page.goto('/admin/feature-switches')
    const box = page.getByLabel(name)
    await expect(box).toBeVisible()
    if (!(await box.isChecked())) {
      await box.click()
      await expect(box).toBeChecked()
      await page.waitForTimeout(400)
    }
  }

  await page.goto('/eventos')
  const href = await page.locator('a[href^="/eventos/"]').first().getAttribute('href')
  const eventId = href!.split('/eventos/')[1].split('?')[0]

  await page.goto(`/eventos/${eventId}/facturas`)
  await page.getByRole('button', { name: 'Reglas de la promoción' }).click()
  await page.getByLabel('RD$ por boleto').fill('1000')
  await page.getByLabel('Vigencia desde').fill('2020-01-01')
  await page.getByLabel('Hasta').fill('2099-12-31')
  await page.getByLabel('Bases de la promoción').fill('Bases de prueba.')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByText('Promoción guardada.')).toBeVisible()

  await page.goto(`/facturas/${eventId}`)
  await page
    .getByLabel('Foto de la factura')
    .setInputFiles({ name: 'factura.png', mimeType: 'image/png', buffer: PNG })
  await page.getByLabel('NCF').fill('B0100000123')
  await page.getByLabel('Monto (RD$)').fill('4850')
  await page.getByLabel('Nombre completo').fill('María Pérez')
  await page.getByLabel('Cédula').fill('001-1234567-8')
  await page.getByLabel('Teléfono').fill('809-555-0101')
  await page.getByLabel('Correo').fill('maria@cliente.com')
  await page.getByLabel(/Soy mayor de 18/).check()
  await page.getByRole('button', { name: 'Enviar factura' }).click()
  await expect(page.getByText('En revisión')).toBeVisible()
  await page.screenshot({ path: 'test-results/facturas-publico.png', fullPage: true })

  await page.goto(`/eventos/${eventId}/facturas`)
  await expect(page.getByRole('img', { name: 'Factura B0100000123' })).toBeVisible()
  await page.screenshot({ path: 'test-results/facturas-cola.png' })
  await page.getByRole('button', { name: 'Aprobar y asignar boletos' }).click()
  await expect(page.getByText('Aprobada: 4 boleto(s).')).toBeVisible()

  await page.goto(`/facturas/${eventId}`)
  await expect(page.getByText('Aprobada', { exact: true })).toBeVisible()
  await expect(page.getByText(/4 boleto\(s\)/)).toBeVisible()

  // La misma cédula con otro nombre: se avisa y solo se aprueba confirmando.
  await page.getByRole('button', { name: 'Subir otra factura' }).click()
  await page
    .getByLabel('Foto de la factura')
    .setInputFiles({ name: 'factura.png', mimeType: 'image/png', buffer: PNG })
  await page.getByLabel('NCF').fill('B0100000124')
  await page.getByLabel('Monto (RD$)').fill('1000')
  await page.getByLabel('Nombre completo').fill('Otra Persona')
  await page.getByLabel('Cédula').fill('001-1234567-8')
  await page.getByLabel('Teléfono').fill('809-555-0102')
  await page.getByLabel('Correo').fill('otra@cliente.com')
  await page.getByLabel(/Soy mayor de 18/).check()
  await page.getByRole('button', { name: 'Enviar factura' }).click()
  await expect(page.getByText('En revisión')).toBeVisible()

  await page.goto(`/eventos/${eventId}/facturas`)
  await expect(page.getByRole('cell', { name: 'Los datos no coinciden' })).toBeVisible()
  await page.getByRole('button', { name: 'Aprobar y asignar boletos' }).click()
  await expect(page.getByRole('alert')).toContainText('María Pérez')
  await page.getByRole('button', { name: 'Aprobar de todos modos' }).click()
  await expect(page.getByText('Aprobada: 1 boleto(s).')).toBeVisible()
})
