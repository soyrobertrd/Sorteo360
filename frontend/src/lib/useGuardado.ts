import { useEffect, useState } from 'react'

/** Un estado que sobrevive a la recarga en este navegador. Sin almacenamiento, vive en memoria. */
export function useGuardado<T>(clave: string, inicial: T) {
  const [valor, setValor] = useState<T>(() => {
    try {
      const guardado = localStorage.getItem(clave)
      return guardado === null ? inicial : (JSON.parse(guardado) as T)
    } catch {
      return inicial
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(clave, JSON.stringify(valor))
    } catch {
      // Modo privado o cuota llena: no es motivo para romper la pantalla.
    }
  }, [clave, valor])
  return [valor, setValor] as const
}
