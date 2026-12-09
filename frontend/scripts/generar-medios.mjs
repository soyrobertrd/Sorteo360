// Genera los medios del SEO multimodal en public/media: la imagen social 1200x630 (se dibuja en
// HTML/SVG con la marca, no es una foto ni sale de un modelo de imágenes), el póster y el video
// del sorteo gratis grabado en vivo contra la app en modo mock.
//   npm run dev -- --port 5198        (en otra terminal)
//   node scripts/generar-medios.mjs   (BASE=http://localhost:5198)
import { chromium } from '@playwright/test'
import { mkdirSync, readFileSync, readdirSync, renameSync, rmSync } from 'node:fs'
import path from 'node:path'

const BASE = process.env.BASE ?? 'http://localhost:5198'
const OUT = path.resolve('public/media')
const TMP = path.resolve('test-results/video-sorteo')
mkdirSync(OUT, { recursive: true })
rmSync(TMP, { recursive: true, force: true })

const logo = readFileSync('public/Sorteo360-logos/SVG/sorteo360-logo-horizontal-blanco.svg', 'utf8')
const gajos = Array.from({ length: 10 }, (_, i) => {
  const a0 = (i * 36 * Math.PI) / 180
  const a1 = ((i + 1) * 36 * Math.PI) / 180
  const p = (a) => `${300 + 260 * Math.cos(a)},${300 + 260 * Math.sin(a)}`
  const fill = i % 2 ? '#0b2f3a' : '#0f766e'
  return `<path d="M300,300 L${p(a0)} A260,260 0 0 1 ${p(a1)} Z" fill="${fill}" stroke="#5eead4" stroke-width="3" opacity=".95"/>`
}).join('')
const html = `<!doctype html><html><body style="margin:0;width:1200px;height:630px;overflow:hidden;
font-family:Inter,Segoe UI,Arial,sans-serif;color:#fff;background:linear-gradient(135deg,#04141b 0%,#07323a 60%,#087f75 140%);position:relative">
<div style="position:absolute;left:64px;top:56px;width:230px">${logo.replace('<svg', '<svg width="230"')}</div>
<div style="position:absolute;left:64px;top:190px;width:600px">
  <div style="font-size:60px;font-weight:900;line-height:1.05;letter-spacing:-1px">Sorteos en vivo, de la puerta al acta notarial</div>
  <div style="margin-top:26px;font-size:26px;line-height:1.35;color:#b8e8e1">Lista de participantes, entrada con QR, sorteo en pantalla grande y acta en PDF.</div>
  <div style="margin-top:34px;display:inline-block;background:#5eead4;color:#04141b;font-weight:800;font-size:24px;padding:14px 26px;border-radius:14px">Sorteo gratis, sin registro</div>
</div>
<svg viewBox="0 0 600 600" width="470" height="470" style="position:absolute;right:50px;top:80px">
  <circle cx="300" cy="300" r="285" fill="#04141b" stroke="#5eead4" stroke-width="6"/>${gajos}
  <circle cx="300" cy="300" r="46" fill="#04141b" stroke="#5eead4" stroke-width="5"/>
  <path d="M300,18 L324,64 L276,64 Z" fill="#fff"/>
</svg>
<div style="position:absolute;right:70px;bottom:46px;background:#fff;color:#04141b;border-radius:16px;padding:14px 22px;font-weight:800;font-size:26px;box-shadow:0 10px 30px #0008">🏆 Ana Pérez · Premio 1</div>
</body></html>`

const browser = await chromium.launch()
{
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
  await page.setContent(html)
  await page.screenshot({ path: path.join(OUT, 'sorteo360-og-1200x630.png') })
  await page.close()
}

// Calentamiento: la primera visita compila la pantalla en el servidor de desarrollo y no debe salir en el video.
{
  const calentar = await browser.newPage()
  await calentar.goto(`${BASE}/sorteo-gratis`)
  await calentar.close()
}

const ctx = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  recordVideo: { dir: TMP, size: { width: 1280, height: 720 } },
})
const page = await ctx.newPage()
await page.goto(`${BASE}/sorteo-gratis`)
await page.getByLabel(/^Participantes/).pressSequentially(
  'Ana Pérez\nLuis Gómez\nMarta Díaz\nJosé Rivera\nCarla Núñez\nPedro Santana',
  { delay: 22 },
)
await page.getByLabel(/^Premios/).pressSequentially('Una cena para dos\nUn bono de regalo\nUna tarjeta de regalo', {
  delay: 22,
})
await page.waitForTimeout(500)
await page.getByRole('button', { name: 'Sortear ahora' }).click()
await page.getByText('Copiar resultado').waitFor({ timeout: 15000 })
await page.waitForTimeout(1500)
await page.screenshot({ path: path.join(OUT, 'sorteo360-sorteo-en-vivo-poster.png') })
await ctx.close() // el video se escribe al cerrar
await browser.close()

const webm = readdirSync(TMP).find((f) => f.endsWith('.webm'))
renameSync(path.join(TMP, webm), path.join(OUT, 'sorteo360-sorteo-en-vivo.webm'))
console.log('listo:', readdirSync(OUT))
