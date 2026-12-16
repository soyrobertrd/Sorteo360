import { expect, test } from '@playwright/test'

test('el sorteo gratis sortea, valida los topes y bloquea el segundo del día', async ({ page }) => {
  await page.goto('/sorteo-gratis')
  await expect(page).toHaveTitle(/Sorteo gratis online/)
  const sortear = page.getByRole('button', { name: 'Sortear ahora' })
  await expect(sortear).toBeDisabled()

  await page.getByLabel(/^Participantes/).fill('Ana\nLuis')
  await page.getByLabel(/^Premios/).fill('Uno\nDos\nTres')
  await expect(page.getByRole('alert')).toHaveText('No puede haber más premios que participantes.')
  await expect(sortear).toBeDisabled()

  await page.getByLabel(/^Premios/).fill('Uno\nDos')
  await sortear.click()
  const escenario = page.getByRole('dialog', { name: 'Sorteo de premios' })
  // Cada premio espera su clic: nada gira hasta «Sortear».
  await escenario.getByRole('button', { name: 'Sortear', exact: true }).click()
  await escenario.getByRole('button', { name: 'Saltar' }).click()
  await escenario.getByRole('button', { name: 'Ver resultado' }).click()
  await expect(page.getByRole('heading', { name: 'Resultado del sorteo' })).toBeFocused()
  await expect(page.getByText('Copiar resultado')).toBeVisible({ timeout: 10_000 })

  // Volver a la herramienta, ya con el cupo del día gastado.
  await page.getByRole('link', { name: 'Sorteos por tipo de evento' }).first().click()
  await page.getByRole('link', { name: 'Sorteo gratis' }).first().click()
  await expect(page.getByRole('heading', { name: 'Resultado del sorteo' })).toBeVisible()

  // Recargar no pierde a los ganadores.
  await page.reload()
  await expect(page.getByText('Copiar resultado')).toBeVisible()
  await expect(page.getByText(/Podrás hacer otro sorteo gratis en/)).toBeVisible()
})

test('una página programática trae título, h1, JSON-LD y enlaces a la herramienta', async ({
  page,
}) => {
  await page.goto('/sorteos/congresos')
  await expect(page).toHaveTitle(/Sorteo para congresos y convenciones/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Sorteo para congresos y convenciones',
  )
  // El del índice (Organization) y el de la página (migas y preguntas).
  await expect
    .poll(() => page.locator('script[type="application/ld+json"]').last().textContent())
    .toContain('BreadcrumbList')
  await expect(page.getByRole('link', { name: 'Hacer un sorteo gratis' })).toHaveAttribute(
    'href',
    '/sorteo-gratis',
  )
})

test('/?demo=1 abre el formulario de demo', async ({ page }) => {
  await page.goto('/?demo=1')
  await expect(page.getByRole('dialog')).toBeVisible()
})

test('el landing lleva a la página del sorteo, y desde el resultado se pide la demo', async ({
  page,
}) => {
  await page.goto('/')
  await expect(page.getByLabel(/^Participantes/)).toHaveCount(0)
  await page.getByRole('link', { name: 'Sorteo gratis', exact: true }).click()
  await page.getByLabel(/Cargar desde un archivo/).setInputFiles({
    name: 'lista.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('Ana;1\nLuis;2'),
  })
  await expect(page.getByLabel(/^Participantes/)).toHaveValue('Ana\nLuis')
  await page.getByLabel(/^Premios/).fill('Uno')
  await page.getByRole('button', { name: 'Sortear ahora' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('link', { name: 'Solicitar una demo' }).first().click()
  await expect(page.getByRole('dialog')).toBeVisible()
})

test('amigo secreto, equipos y temas: uno al día y con enlace', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/sorteo-gratis')
  const copiado = () => page.evaluate(() => navigator.clipboard.readText())

  await page.getByRole('link', { name: /^Equipos/ }).click()
  await page.getByLabel(/^Participantes/).fill('Ana\nLuis\nMarta\nJosé')
  const armar = page.getByRole('button', { name: 'Armar equipos' })
  await armar.click()
  await page.getByRole('button', { name: 'Sortear', exact: true }).click()
  await page.getByRole('button', { name: 'Saltar' }).click()
  await page.getByRole('button', { name: 'Ver resultado' }).click()
  await expect(page.getByText('Equipo 2')).toBeVisible()
  await expect(armar).toBeDisabled()
  await page.getByRole('button', { name: 'Copiar enlace del resultado' }).click()
  const equipos = await copiado()

  await page.getByRole('link', { name: /^Repartir temas/ }).click()
  await page.getByLabel(/^Capítulos o temas/).fill('Capítulo 1\nCapítulo 2')
  await page.getByRole('button', { name: 'Repartir', exact: true }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Copiar resultado' })).toBeVisible()

  await page.getByRole('link', { name: /^Amigo secreto/ }).click()
  await page.getByRole('button', { name: 'Sortear amigo secreto' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Copiar el enlace de Ana' }).click()
  const angelito = await copiado()

  await page.goto(angelito)
  await expect(page.getByText('Hola, Ana.')).toBeVisible()
  await page.getByRole('button', { name: 'Ver a quién le regalo' }).click()
  await expect(page.getByRole('dialog', { name: 'Tu amigo secreto' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByText(/^(Luis|Marta|José)$/)).toBeVisible()

  await page.goto(equipos)
  await expect(page.getByText('Equipo 2')).toBeVisible()
})
