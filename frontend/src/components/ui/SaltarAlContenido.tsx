/** Enlace que solo aparece al tabular: salta la navegación y va al contenido. */
export function SaltarAlContenido({ destino }: { destino: string }) {
  return (
    <a
      href={`#${destino}`}
      className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-card focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:shadow-lg"
    >
      Saltar al contenido
    </a>
  )
}
