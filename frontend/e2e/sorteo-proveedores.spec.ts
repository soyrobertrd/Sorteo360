import { expect, test } from '@playwright/test'
import { abrir } from './sorteo.helpers'

// Un PNG de 1×1 para la foto.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==',
  'base64',
)

const local = (d: Date) => {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60_000)
  return z.toISOString().slice(0, 16)
}

// Proveedores en modo `mock`: alta, portal, aprobación, credencial, entrada y salida en la puerta.
test('un proveedor registra a su personal, se aprueba y entra y sale por la puerta', async ({
  page,
}) => {
  await abrir(page, '/sorteo/sorteos/ev-0001?tab=proveedores')
  const tarjeta = page

  const ahora = Date.now()
  await tarjeta.getByLabel('Franja', { exact: true }).fill('Montaje')
  await tarjeta.getByLabel('Inicio de la franja').fill(local(new Date(ahora - 3_600_000)))
  await tarjeta.getByLabel('Fin de la franja').fill(local(new Date(ahora + 3 * 3_600_000)))
  await tarjeta.getByRole('button', { name: 'Agregar franja' }).click()
  await expect(
    page.getByRole('region', { name: 'Franjas de acceso' }).getByText('Montaje'),
  ).toBeVisible()

  await tarjeta.getByLabel(/^Empresa/).fill('Banquetes Caribe')
  await tarjeta.getByLabel('Servicio', { exact: true }).fill('Banquete')
  await page
    .getByRole('form', { name: 'Nuevo proveedor' })
    .getByRole('checkbox', { name: 'Montaje' })
    .check()
  await tarjeta.getByRole('button', { name: 'Agregar proveedor' }).click()
  const enlace = await tarjeta.getByLabel('Enlace del portal').inputValue()
  expect(enlace).toContain('/proveedores/')

  // El portal del proveedor, sin sesión.
  await page.goto(new URL(enlace).pathname, { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Banquetes Caribe' })).toBeVisible()
  await page.getByRole('button', { name: 'Agregar persona' }).click()
  await page.getByLabel('Nombre 1').fill('Pedro Almonte')
  await page.getByLabel('ID 1').fill('402-5555555-1')
  await page.getByRole('button', { name: 'Enviar para aprobación' }).click()
  await expect(page.getByText('Lista enviada para aprobación.')).toBeVisible()
  await expect(page.getByText('Por aprobar')).toBeVisible()

  // Guardada la lista, sube la foto de la persona y un documento ya vencido.
  await page
    .getByLabel('Foto de Pedro Almonte')
    .setInputFiles({ name: 'pedro.png', mimeType: 'image/png', buffer: PNG })
  await expect(page.getByText('Foto de Pedro Almonte guardada.')).toBeVisible()
  await expect(page.getByAltText('Foto de Pedro Almonte')).toBeVisible()
  await page.getByLabel('Nombre del documento').fill('Póliza de seguro')
  await page.getByLabel('Vence').fill('2020-01-31')
  await page
    .locator('input[type=file][accept^="application/pdf"]')
    .setInputFiles({
      name: 'poliza.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4'),
    })
  await page.getByRole('button', { name: 'Subir documento' }).click()
  await expect(page.getByText('Vencido el 31/01/2020')).toBeVisible()

  // El organizador aprueba al proveedor (y con él a su personal pendiente).
  await abrir(page, '/sorteo/sorteos/ev-0001?tab=proveedores')
  await page.getByRole('button', { name: 'Ver personal' }).click()
  await expect(page.getByRole('cell', { name: 'Pedro Almonte', exact: true })).toBeVisible()
  await expect(page.getByAltText('Foto de Pedro Almonte')).toBeVisible()
  await expect(
    page.getByRole('region', { name: 'Documentos' }).getByText('Póliza de seguro'),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Aprobar proveedor' }).click()
  await expect(page.getByRole('cell', { name: 'Aprobada' })).toBeVisible()
  await expect(page.getByLabel('Franjas de Pedro Almonte')).toHaveText('Montaje (del proveedor)')
  await page.getByLabel('Franjas de Pedro Almonte').click()
  await page.getByRole('cell').getByRole('checkbox', { name: 'Montaje' }).click()
  await expect(page.getByLabel('Franjas de Pedro Almonte')).toHaveText('Montaje')

  // Aprobado, el portal muestra la credencial con su código.
  await page.goto(new URL(enlace).pathname, { waitUntil: 'domcontentloaded' })
  const codigo = (
    await page.getByLabel('Credencial de Pedro Almonte').locator('.font-mono').innerText()
  ).trim()
  expect(codigo).toMatch(/^V-/)

  await page.goto('/puerta/ev-0001', { waitUntil: 'domcontentloaded' })
  const lector = page.getByLabel('Código, ID o cédula')
  const resultado = page.getByRole('status')
  await lector.fill(codigo)
  await lector.press('Enter')
  await expect(resultado).toContainText('Entrada de proveedor')
  await expect(resultado).toContainText('Pedro Almonte')

  await lector.fill(codigo)
  await lector.press('Enter')
  await expect(resultado).toContainText('Salida')
})

test('una credencial revocada no entra, salvo que la dejen pasar con nota', async ({ page }) => {
  await abrir(page, '/sorteo/sorteos/ev-0001?tab=proveedores')
  const tarjeta = page
  await tarjeta.getByLabel(/^Empresa/).fill('Sonido Total')
  await tarjeta.getByLabel('Correo del contacto').fill('montaje@sonidototal.do')
  await expect(
    tarjeta.getByRole('checkbox', { name: 'Enviar el enlace del portal al correo del contacto' }),
  ).toBeChecked()
  await tarjeta.getByRole('button', { name: 'Agregar proveedor' }).click()
  await expect(tarjeta.getByText(/enviado a montaje@sonidototal\.do/)).toBeVisible()
  const enlace = await tarjeta.getByLabel('Enlace del portal').inputValue()

  await page.goto(new URL(enlace).pathname, { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Agregar persona' }).click()
  await page.getByLabel('Nombre 1').fill('Rita Gómez')
  await page.getByLabel('ID 1').fill('031-7777777-2')
  await page.getByRole('button', { name: 'Enviar para aprobación' }).click()
  await expect(page.getByText('Por aprobar')).toBeVisible()

  // Sin aprobar: se lee por su ID (no está en el padrón, sí en proveedores) y no entra.
  await page.goto('/puerta/ev-0001', { waitUntil: 'domcontentloaded' })
  const lector = page.getByLabel('Código, ID o cédula')
  const resultado = page.getByRole('status')
  await lector.fill('031-7777777-2')
  await lector.press('Enter')
  await expect(resultado).toContainText('No puede entrar')
  await expect(resultado).toContainText('El proveedor no está aprobado.')

  await abrir(page, '/sorteo/sorteos/ev-0001?tab=proveedores')
  await page.getByRole('button', { name: 'Ver personal' }).last().click()
  await page.getByRole('button', { name: 'Aprobar proveedor' }).click()
  await page.getByRole('button', { name: 'Revocar' }).click()
  await expect(page.getByRole('cell', { name: 'Revocada' })).toBeVisible()

  await page.goto('/puerta/ev-0001', { waitUntil: 'domcontentloaded' })
  await lector.fill('03177777772')
  await lector.press('Enter')
  await expect(resultado).toContainText('Credencial revocada.')
  await page.getByLabel('Nota para dejar pasar').fill('Lo autorizó producción')
  await page.getByRole('button', { name: 'Pasar de todos modos' }).click()
  await expect(resultado).toContainText('Pasó de todos modos: Lo autorizó producción')

  // Un ID que no es de nadie sigue diciendo que no está en la lista.
  await lector.fill('999-0000000-9')
  await lector.press('Enter')
  await expect(resultado).toContainText('No está en la lista')
})
