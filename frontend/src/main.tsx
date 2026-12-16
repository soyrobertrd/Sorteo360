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
      root.innerHTML =
        '<div style="font-family:system-ui,sans-serif;padding:2rem;text-align:center">' +
        '<h1>No se pudo iniciar la aplicación</h1>' +
        '<p>Ocurrió un error al conectar con el servicio. Intenta recargar la página.</p>' +
        '<button type="button" onclick="window.location.reload()" style="padding:0.5rem 1rem;cursor:pointer">Recargar</button>' +
        '</div>'
    }
  })
