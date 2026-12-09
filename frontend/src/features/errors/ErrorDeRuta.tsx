import { Button } from '@/components/ui/Button'

/** Lo que se ve si una pantalla revienta o su código no llega (despliegue nuevo, sin red). */
export function ErrorDeRuta() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background px-4 text-center text-foreground">
      <h1 className="text-2xl font-black text-balance">No se pudo abrir esta pantalla</h1>
      <p className="max-w-sm text-sm text-pretty text-muted-foreground">
        Revisa tu conexión y vuelve a cargar. Lo que ya estaba guardado no se pierde.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button onClick={() => window.location.reload()}>Volver a cargar</Button>
        <a href="/" className="self-center text-sm font-semibold underline">
          Ir al inicio
        </a>
      </div>
    </main>
  )
}
