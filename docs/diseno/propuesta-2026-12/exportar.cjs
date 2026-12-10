// Exporta cada .screen de mockups.html y nuevas.html a PNG. Uso: node exportar.cjs (con frontend/node_modules).
const { createRequire } = require('module')
const path = require('path')
const { pathToFileURL } = require('url')
const requerir = createRequire(path.join(__dirname, '../../../frontend/package.json'))
const { chromium } = requerir('@playwright/test')

;(async () => {
  const navegador = await chromium.launch()
  const pagina = await navegador.newPage({ viewport: { width: 1520, height: 1000 } })
  for (const archivo of ['mockups.html', 'nuevas.html']) {
    await pagina.goto(pathToFileURL(path.join(__dirname, archivo)).href, { waitUntil: 'networkidle' })
  const rotas = await pagina.$$eval('img', (is) => is.filter((i) => !i.naturalWidth).map((i) => i.src))
  if (rotas.length) throw new Error('Imágenes que no cargan: ' + rotas.join(', '))
  for (const pantalla of await pagina.$$('.screen')) {
    await pantalla.screenshot({ path: path.join(__dirname, `${await pantalla.getAttribute('id')}.png`) })
  }
  }
  await navegador.close()
})()
