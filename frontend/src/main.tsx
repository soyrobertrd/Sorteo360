import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { iniciarApi } from './api'
import { App } from './app/App'
import { ErrorBoundary } from './components/ErrorBoundary'
import './index.css'
// Aplica los colores de marca guardados antes del primer render.
import './lib/branding'

// Registro del Service Worker para soporte PWA
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.info('SW registration skipped or failed:', err)
    })
  })
}

void iniciarApi()
  .then(() =>
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
      </StrictMode>,
    ),
  )
  .catch((err) => {
    console.error('Error al inicializar la aplicación:', err)
    const root = document.getElementById('root')
    if (root) {
      // Sin innerHTML ni onclick en línea: la CSP no admite scripts en línea.
      const caja = document.createElement('div')
      caja.style.cssText = 'font-family:system-ui,sans-serif;padding:2rem;text-align:center'
      const titulo = document.createElement('h1')
      titulo.textContent = 'No se pudo iniciar la aplicación'
      const aviso = document.createElement('p')
      aviso.textContent =
        'Ocurrió un error al conectar con el servicio. Intenta recargar la página.'
      const boton = document.createElement('button')
      boton.type = 'button'
      boton.textContent = 'Recargar'
      boton.style.cssText = 'padding:0.5rem 1rem;cursor:pointer'
      boton.addEventListener('click', () => window.location.reload())
      caja.append(titulo, aviso, boton)
      root.replaceChildren(caja)
    }
  })
