import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
}

/**
 * Límite de error global de React por encima del router y los providers.
 * Evita pantallas en blanco cuando un error ocurre fuera de las rutas.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(): State {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Error no controlado en la aplicación:', error, info.componentStack)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-dvh flex-col items-center justify-center p-6 text-center">
          <h1 className="text-xl font-semibold">Ocurrió un error inesperado</h1>
          <p className="mt-2 max-w-md text-sm text-neutral-600">
            La aplicación encontró un problema al renderizar esta vista. Intenta recargar la página.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
          >
            Recargar
          </button>
        </div>
      )
    }
    return this.props.children
  }
}
