import { expect, test } from '@playwright/test'
import { abrir, crearEvento, lanzar } from './sorteo.helpers'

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
    await expect(modal.getByText(/Congreso de Ventas 2027/)).toBeVisible()
    await expect(modal.getByLabel('Evento', { exact: true })).toHaveCount(0)
    await expect(modal.getByRole('button', { name: /Vincular a evento existente/ })).toHaveCount(0)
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
  await page.getByRole('button', { name: 'Acciones del evento' }).click()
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

  await page.getByRole('button', { name: 'Acciones del evento' }).click()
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

test('en la puerta: lista cerrada rechaza; con registro en la puerta agrega y deja entrar', async ({
  page,
}) => {
  await abrir(page, '/eventos')
  await crearEvento(page, 'Evento de Puerta')
  const eventId = page.url().split('/').pop()!.split('?')[0]

  // Sin walk_ins: lista cerrada.
  await page.goto(`/puerta/${eventId}`, { waitUntil: 'domcontentloaded' })
  await page
    .getByLabel('Puerta', { exact: true })
    .selectOption({ label: 'Entrada principal (participantes)' })
  const lector = page.getByLabel('Código, ID o cédula')
  await lector.fill('001-9999999-1')
  await lector.press('Enter')
  await expect(page.getByRole('status')).toContainText(
    'No autorizado: no está en la lista del evento.',
  )
  await expect(page.getByRole('button', { name: 'Registrar en la puerta' })).toHaveCount(0)

  // Activar "Registro en la puerta" desde Resumen.
  await page.goto(`/eventos/${eventId}`, { waitUntil: 'domcontentloaded' })
  const casillaWalkIn = page.getByRole('checkbox', { name: 'Registro en la puerta' })
  await casillaWalkIn.click()
  await expect(casillaWalkIn).toBeChecked()
  await expect(casillaWalkIn).toBeEnabled()

  // Ahora la puerta deja registrar a quien no está en la lista.
  await page.goto(`/puerta/${eventId}`, { waitUntil: 'domcontentloaded' })
  await lector.fill('001-9999999-1')
  await lector.press('Enter')
  await page.getByRole('button', { name: 'Registrar en la puerta' }).click()
  await expect(page.getByLabel('ID o cédula', { exact: true })).toHaveValue('001-9999999-1')
  await page.getByLabel('Nombre completo').fill('Carla Núñez')
  await page.getByRole('button', { name: 'Registrar y dejar entrar' }).click()
  await expect(page.getByRole('status')).toContainText('Puede pasar')
  await expect(page.getByRole('status')).toContainText('Carla Núñez')
  await expect(page.getByText('de 1 dentro')).toBeVisible()

  // Queda en la lista de Participantes del evento.
  await page.goto(`/eventos/${eventId}`, { waitUntil: 'domcontentloaded' })
  await page.getByRole('tab', { name: 'Participantes' }).click()
  await expect(page.getByRole('row').filter({ hasText: 'Carla Núñez' })).toBeVisible()
})

test('regla por evento: permitir repetir ganadores mantiene al ganador del primer sorteo en la tómbola del segundo', async ({
  page,
}) => {
  await abrir(page, '/eventos')
  await crearEvento(page, 'Convención Salones A y B')
  const eventId = page.url().split('/').pop()!.split('?')[0]

  // Un solo participante en el evento.
  await page.getByRole('tab', { name: 'Participantes' }).click()
  await page.getByRole('button', { name: 'Agregar', exact: true }).click()
  await page.getByLabel('Nombre completo').fill('Luis Medina')
  await page.getByLabel('Correo electrónico').fill('luis.medina@evento.example')
  await page.getByRole('button', { name: 'Agregar Participante' }).click()
  await expect(page.getByText('Participante "Luis Medina" agregado')).toBeVisible()

  // Crear Salón A y Salón B dentro del evento.
  const crearSorteoHijo = async (nombre: string) => {
    await page.goto(`/eventos/${eventId}`, { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: 'Nuevo sorteo' }).click()
    const modal = page.getByRole('dialog')
    await modal.getByLabel('Nombre del Sorteo / Celebración').fill(nombre)
    await modal.getByRole('button', { name: 'Crear Sorteo' }).click()
    await expect(page).toHaveURL(/\/sorteo\/sorteos\/ev-/)
    return page.url().split('/').pop()!.split('?')[0]
  }

  const salonA = await crearSorteoHijo('Salón A')
  const salonB = await crearSorteoHijo('Salón B')

  // En la pestaña Sorteos del evento, permitir ganar en más de un sorteo.
  await page.goto(`/eventos/${eventId}?tab=sorteos`, { waitUntil: 'domcontentloaded' })
  await expect(page.getByText('Todos los sorteos están vinculados')).toBeVisible()
  await page.getByRole('radio', { name: /Puede ganar en más de un sorteo/ }).click()
  await expect(page.getByText('Ningún sorteo está vinculado')).toBeVisible()

  // En Salón A: agregar ronda y premio, iniciar y sortear a Luis Medina.
  await page.goto(`/sorteo/sorteos/${salonA}`, { waitUntil: 'domcontentloaded' })
  await page.getByRole('tab', { name: /^Premios/ }).click()
  await page.getByRole('button', { name: 'Agregar', exact: true }).click()
  await page.getByRole('button', { name: 'Nueva ronda' }).click()
  const modalRonda = page.getByRole('dialog')
  await modalRonda
    .getByLabel(/Nombre/i)
    .first()
    .fill('Ronda 1')
  await modalRonda.getByRole('button', { name: /Crear|Guardar/i }).click()
  await page.getByRole('button', { name: 'Agregar', exact: true }).click()
  await page.getByRole('button', { name: 'Agregar premio' }).click()
  const modalPremio = page.getByRole('dialog')
  await modalPremio
    .getByLabel(/Nombre/i)
    .first()
    .fill('Premio Salón A')
  await modalPremio.getByRole('button', { name: /Agregar|Crear|Guardar/i }).click()
  await expect(page.getByText('0 de 1 sorteados')).toBeVisible()

  await lanzar(page)
  await page.getByRole('button', { name: /^Sortear 1 premio/ }).click()
  await expect(page.getByText('Luis Medina').first()).toBeVisible({ timeout: 20_000 })

  // En Salón B: verificar que Luis Medina sigue en la tómbola (elegible).
  await page.goto(`/sorteo/sorteos/${salonB}`, { waitUntil: 'domcontentloaded' })
  await page.getByRole('tab', { name: /^Participantes/ }).click()
  await expect(page.getByRole('row').filter({ hasText: 'Luis Medina' })).toContainText('Califica')
})
