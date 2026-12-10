import { useEffect } from 'react'
import { isRouteErrorResponse, useRouteError } from 'react-router-dom'
import { Button } from '@/components/ui/Button'

const CHUNK_RELOAD_KEY = 'sorteo360:chunk-reload'

function esErrorDeChunk(error: unknown): boolean {
  if (!(error instanceof Error)) return false
  const msg = error.message.toLowerCase()
  return (
    error.name === 'ChunkLoadError' ||
    msg.includes('failed to fetch dynamically imported module') ||
    msg.includes('importing a module script failed')
  )
}

/** Lo que se ve si una pantalla revienta o su código no llega (despliegue nuevo, sin red). */
export function ErrorDeRuta() {
  const error = useRouteError()
  const es404 = isRouteErrorResponse(error) && error.status === 404
  const esChunk = esErrorDeChunk(error)

  useEffect(() => {
    if (!esChunk) return
    try {
      if (!sessionStorage.getItem(CHUNK_RELOAD_KEY)) {
        sessionStorage.setItem(CHUNK_RELOAD_KEY, '1')
        window.location.reload()
      }
    } catch {
      // sessionStorage no disponible (modo privado estricto): el usuario puede recargar manualmente.
    }
  }, [esChunk])

  const titulo = es404
    ? 'Página no encontrada'
    : esChunk
      ? 'Hay una versión nueva disponible'
      : 'No se pudo abrir esta pantalla'

  const descripcion = es404
    ? 'La dirección que buscas no existe o cambió de lugar.'
    : esChunk
      ? 'Se actualizó la aplicación. Recarga para continuar; lo que ya estaba guardado no se pierde.'
      : 'Revisa tu conexión y vuelve a cargar. Lo que ya estaba guardado no se pierde.'

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background px-4 text-center text-foreground">
      <h1 className="text-2xl font-black text-balance">{titulo}</h1>
      <p className="max-w-sm text-sm text-pretty text-muted-foreground">{descripcion}</p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button onClick={() => window.location.reload()}>Volver a cargar</Button>
        <a href="/" className="self-center text-sm font-semibold underline">
          Ir al inicio
        </a>
      </div>
    </main>
  )
}
