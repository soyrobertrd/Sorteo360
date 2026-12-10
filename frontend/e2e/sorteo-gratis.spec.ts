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
  await expect(page.getByRole('heading', { name: 'Resultado del sorteo' })).toBeVisible()
  await expect(page.getByText('Copiar resultado')).toBeVisible({ timeout: 10_000 })

  // Volver a la herramienta, ya con el cupo del día gastado.
  await page.getByRole('link', { name: 'Sorteos por tipo de evento' }).first().click()
  await page.getByRole('link', { name: 'Sorteo gratis' }).first().click()
  await expect(page.getByRole('heading', { name: 'Resultado del sorteo' })).toBeVisible()

  // Recargar no pierde a los ganadores.
  await page.reload()
  await expect(page.getByText('Copiar resultado')).toBeVisible()
  await expect(page.getByText(/Podrás hacer otro sorteo gratis desde/)).toBeVisible()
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

test('el landing sortea sin registro y desde ahí se pide la demo', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel(/^Participantes/).fill('Ana\nLuis')
  await page.getByLabel(/^Premios/).fill('Uno')
  await page.getByRole('button', { name: 'Sortear ahora' }).click()
  await expect(page.getByRole('heading', { name: 'Resultado del sorteo' })).toBeVisible()
  await page.getByRole('link', { name: 'Solicitar una demo' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
})
