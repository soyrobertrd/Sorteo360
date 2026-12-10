import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'

/** Un diálogo que se abre con un botón o con `?parametro` en la dirección; cerrarlo limpia ambos. */
export function useAbiertoPorParametro(parametro: string) {
  const [params, setParams] = useSearchParams()
  const [pedido, setPedido] = useState(false)
  const abrir = () => setPedido(true)
  const cerrar = () => {
    setPedido(false)
    if (!params.has(parametro)) return
    const resto = new URLSearchParams(params)
    resto.delete(parametro)
    setParams(resto, { replace: true, preventScrollReset: true })
  }
  return [pedido || params.has(parametro), abrir, cerrar] as const
}
