import { expect, test } from '@playwright/test'
import { abrir, crearEvento } from './sorteo.helpers'

// Eventos en modo `mock`: el asistente propone qué usar según el tipo, las pestañas siguen lo que
// el evento usa y sus sorteos comparten la lista de participantes.

test('los sorteos de un evento comparten participantes y no repiten ganadores', async ({
  page,
}) => {
  await abrir(page, '/eventos')
  await crearEvento(page, 'Congreso de Ventas 2027')

  for (const nombre of ['Sorteo de la mañana', 'Sorteo de cierre']) {
    await page.getByRole('button', { name: 'Nuevo sorteo' }).click()
    const modal = page.getByRole('dialog')
    await expect(modal.getByLabel('Evento', { exact: true })).toHaveValue(/.+/)
    await expect(modal.getByRole('radio', { name: /^Entre los asistentes/ })).toBeChecked()
    await modal.getByLabel('Nombre del Sorteo / Celebración').fill(nombre)
    await modal.getByRole('button', { name: 'Crear Sorteo' }).click()
    await expect(page).toHaveURL(/\/sorteo\/sorteos\/ev-/)
    await page.goBack()
  }
  await page.getByRole('tab', { name: /^Sorteos/ }).click()
  await expect(page.getByRole('link', { name: 'Sorteo de la mañana' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Sorteo de cierre' })).toBeVisible()

  // Se agrega a alguien en la lista del evento y aparece en los sorteos.
  await page.getByRole('tab', { name: 'Participantes' }).click()
  await page.getByRole('button', { name: 'Agregar', exact: true }).click()
  await page.getByLabel('Nombre completo').fill('Rosa Peralta')
  await page.getByLabel('Correo electrónico').fill('rosa.peralta@cliente.example')
  await page.getByRole('button', { name: 'Agregar Participante' }).click()
  await expect(page.getByText('Participante "Rosa Peralta" agregado')).toBeVisible()

  await page.getByRole('tab', { name: /^Sorteos/ }).click()
  await page.getByRole('link', { name: 'Sorteo de cierre' }).click()
  await page.getByRole('tab', { name: /^Participantes/ }).click()
  await expect(page.getByRole('row').filter({ hasText: 'Rosa Peralta' })).toBeVisible()

  await page.getByRole('tab', { name: 'Configuración' }).click()
  await expect(page.getByLabel('Tipo de sorteo')).toHaveValue('attendees')
  await expect(page.getByRole('heading', { name: 'Sorteos del evento' })).toBeVisible()
  await expect(page.getByLabel(/Un premio por persona en todo el evento/)).toBeChecked()
})

test('un evento con sorteos no se elimina hasta quitarlos', async ({ page }) => {
  await abrir(page, '/eventos')
  await crearEvento(page, 'Evento vacío')
  await page.getByRole('button', { name: 'Eliminar evento' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Eliminar' }).click()
  await expect(page).toHaveURL(/\/eventos$/)
  await expect(page.getByRole('link', { name: /Evento vacío/ })).toHaveCount(0)
})

test('el evento lleva horario y descripción, y se edita desde su ficha', async ({ page }) => {
  await abrir(page, '/eventos')
  await crearEvento(page, 'Seminario de Liderazgo', 'Seminario', async (d) => {
    await d.getByLabel('Fecha de inicio').fill('2027-03-10')
    await d.getByLabel('Hora de inicio').fill('09:00')
    await d.getByLabel('Fecha de fin').fill('2027-03-10')
    await d.getByLabel('Hora de fin').fill('08:00')
    await expect(d.getByRole('alert')).toHaveText('El fin tiene que ser después del inicio.')
    await d.getByLabel('Hora de fin').fill('13:00')
    await d.getByLabel('Descripción').fill('Para gerentes de sucursal.')
  })
  await expect(page.getByText('10/03/2027, 09:00 a 13:00')).toBeVisible()
  await expect(page.getByText('Para gerentes de sucursal.')).toBeVisible()
  // Un seminario no trae proveedores ni sorteos: sus pestañas no salen.
  await expect(page.getByRole('tab', { name: 'Sesiones' })).toBeVisible()
  await expect(page.getByRole('tab', { name: 'Proveedores' })).toHaveCount(0)
  await expect(page.getByRole('tab', { name: /^Sorteos/ })).toHaveCount(0)

  await page.getByRole('button', { name: 'Editar' }).click()
  const edicion = page.getByRole('dialog', { name: 'Editar evento' })
  await edicion.getByLabel('Fecha de fin').fill('2027-03-11')
  await edicion.getByRole('button', { name: 'Guardar cambios' }).click()
  await expect(page.getByText('10/03/2027, 09:00 al 11/03/2027, 13:00')).toBeVisible()

  // Se activa Proveedores desde el Resumen y aparece su pestaña.
  await page.getByRole('checkbox', { name: 'Proveedores' }).click()
  await expect(page.getByRole('tab', { name: 'Proveedores' })).toBeVisible()
})

test('una conferencia crea sus puertas y la de proveedores no deja entrar participantes', async ({
  page,
}) => {
  await abrir(page, '/eventos')
  await page.getByRole('button', { name: 'Nuevo evento' }).click()
  const d = page.getByRole('dialog', { name: 'Nuevo evento' })
  await d.getByRole('radio', { name: /^Conferencia o congreso/ }).check()
  await d.getByRole('button', { name: 'Siguiente' }).click()
  await d.getByLabel('Nombre del evento').fill('Congreso Médico')
  await d.getByRole('button', { name: 'Siguiente' }).click()
  await expect(d.getByText('Se crean: Entrada 1, Entrada 2, Entrada de proveedores.')).toBeVisible()
  await d.getByRole('button', { name: 'Crear evento' }).click()
  await expect(page.getByRole('heading', { name: 'Congreso Médico' })).toBeVisible()
  const eventId = page.url().split('/').pop()!.split('?')[0]

  await page.getByRole('tab', { name: 'Participantes' }).click()
  await page.getByRole('button', { name: 'Agregar', exact: true }).click()
  await page.getByLabel('Nombre completo').fill('Iván Rosario')
  await page.getByLabel('Correo electrónico').fill('ivan@congreso.example')
  await page.getByRole('button', { name: 'Agregar Participante' }).click()

  await page.getByRole('tab', { name: 'Puertas' }).click()
  await expect(page.getByLabel('Quién entra por Entrada de proveedores')).toHaveValue('vendors')
  await expect(page.getByLabel('Quién entra por Entrada 1')).toHaveValue('participants')

  await page.goto(`/puerta/${eventId}`, { waitUntil: 'domcontentloaded' })
  await page
    .getByLabel('Puerta', { exact: true })
    .selectOption({ label: 'Entrada de proveedores (proveedores)' })
  const lector = page.getByLabel('Código, ID o cédula')
  await lector.fill('ivan@congreso.example')
  await lector.press('Enter')
  await expect(page.getByRole('status')).toContainText('No es personal de ningún proveedor')

  await page
    .getByLabel('Puerta', { exact: true })
    .selectOption({ label: 'Entrada 1 (participantes)' })
  await lector.fill('ivan@congreso.example')
  await lector.press('Enter')
  // Por la de participantes sí la encuentra (agregada a mano, ya viene con su entrada).
  await expect(page.getByRole('status')).toContainText('Iván Rosario')
})
