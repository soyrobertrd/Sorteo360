import { expect, test } from '@playwright/test'
import { abrir, lanzar } from './sorteo.helpers'

// Los seis formatos nuevos, en modo `mock`: cada uno revela su lote (de 3, para que el grupo de 30
// alcance para los seis) con el nombre de cada ganador. El formato se guarda en el sorteo desde Configuración.
const FORMATOS = [
  ['cartas', 'Cartas'],
  ['bombo', 'Bombo'],
  ['rodillos', 'Rodillos'],
  ['letrero', 'Letrero de estación'],
  ['sobre', 'Sobre dorado'],
  ['cuadricula', 'Cuadrícula que se apaga'],
] as const

test('cada formato nuevo revela a los ganadores del lote', async ({ page }) => {
  test.setTimeout(240_000)
  await abrir(page, '/sorteo/sorteos/ev-0001?tab=reglas')
  for (const [i, [valor]] of FORMATOS.entries()) {
    await page.goto('/sorteo/sorteos/ev-0001?tab=reglas', { waitUntil: 'domcontentloaded' })
    await page.getByLabel('Formato', { exact: true }).selectOption(valor)
    await expect(page.getByLabel('Formato', { exact: true })).toHaveValue(valor)
    // Guardado de verdad en el sorteo, no solo en pantalla.
    await expect
      .poll(() =>
        page.evaluate(
          (f) => localStorage.getItem('sorteo360.mock.state.v4')?.includes(`"formato":"${f}"`),
          valor,
        ),
      )
      .toBe(true)
    if (i === 0) await lanzar(page)
    else await page.goto('/sorteo/sorteos/ev-0001/ejecutar', { waitUntil: 'domcontentloaded' })

    const grupo = page.getByRole('combobox', { name: 'Grupo de premios' })
    const bonos = await grupo.locator('option', { hasText: 'Ronda 3' }).getAttribute('value')
    await grupo.selectOption(bonos!)
    await page.getByLabel('Por lote').selectOption('3')
    await page.getByRole('button', { name: 'Sortear 3 premios' }).click()
    const ganadores = page.getByRole('list', { name: 'Ganadores' }).first()
    await expect(ganadores.getByRole('listitem')).toHaveCount(3, { timeout: 20_000 })
    await expect(page.locator(`[data-formato="${valor}"]`).first()).toBeVisible()
    // Sin presencia que esperar en este sorteo de prueba, la consola queda lista para otro lote.
    const presencia = page.getByRole('button', { name: 'Todos presentes' })
    if (await presencia.isVisible()) await presencia.click()
  }
})
