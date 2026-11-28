import { createLucideIcon } from 'lucide-react'

/**
 * Iconos propios de Sorteo360 (public/Sorteo360-iconos/SVG). Misma rejilla que lucide (24×24,
 * trazo 2, currentColor), así que se usan donde se espera un `LucideIcon` y toman el color de la
 * marca. Un icono nuevo de la galería se copia aquí con el `d` de su SVG.
 */
const icono = (nombre: string, d: string) =>
  createLucideIcon(nombre, [['path', { d, key: nombre }]])

export const IconoActa = icono('sorteo360-acta', 'M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h5')
export const IconoAnular = icono(
  'sorteo360-anular',
  'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9 9l6 6M15 9l-6 6',
)
export const IconoCheckInQr = icono(
  'sorteo360-check-in-qr',
  'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM18 18h3v3h-3zM6 6h1v1H6zM17 6h1v1h-1zM6 17h1v1H6z',
)
export const IconoConfirmado = icono(
  'sorteo360-confirmado',
  'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12l3 3 5-6',
)
export const IconoCorreo = icono(
  'sorteo360-correo',
  'M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3 7l9 6 9-6',
)
export const IconoEvento = icono(
  'sorteo360-evento',
  'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3 10h18M8 3v4M16 3v4',
)
export const IconoGirar = icono('sorteo360-girar', 'M20 12a8 8 0 1 1-2.3-5.7M20 4v4h-4')
export const IconoImportar = icono('sorteo360-importar', 'M12 3v12M7 10l5 5 5-5M4 17v3h16v-3')
export const IconoParticipantes = icono(
  'sorteo360-participantes',
  'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20a6 6 0 0 1 12 0M17 11.5a2.5 2.5 0 1 0 0-5M16.5 14a5 5 0 0 1 4.5 5',
)
export const IconoPremio = icono(
  'sorteo360-premio',
  'M3 8h18v4H3zM5 12h14v9H5zM12 8v13M12 8C10 4 6 4 6 6.5S10 8 12 8zM12 8c2-4 6-4 6-1.5S14 8 12 8z',
)
export const IconoRuleta = icono(
  'sorteo360-ruleta',
  'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4',
)
export const IconoWebhooks = icono('sorteo360-webhooks', 'M8 8l-5 4 5 4M16 8l5 4-5 4M14 4l-4 16')
export const IconoBitacora = icono(
  'sorteo360-bitacora',
  'M3 6h10M3 11h6M3 16h5M17 20.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM17 14v2l1.5 1.5',
)
export const IconoCertificado = icono(
  'sorteo360-certificado',
  'M9 17H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1h-5M7 8h10M7 11h6M12 19.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM10.5 19l-1 3 2.5-1 2.5 1-1-3',
)
export const IconoDashboard = icono(
  'sorteo360-dashboard',
  'M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z',
)
export const IconoEnVivo = icono(
  'sorteo360-en-vivo',
  'M12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM8.5 8.5a5 5 0 0 0 0 7M15.5 8.5a5 5 0 0 1 0 7M5.6 5.6a9 9 0 0 0 0 12.8M18.4 5.6a9 9 0 0 1 0 12.8',
)
export const IconoExcluirParticipante = icono(
  'sorteo360-excluir-participante',
  'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20a6 6 0 0 1 12 0M16 11h6',
)
export const IconoExportar = icono('sorteo360-exportar', 'M12 15V3M7 8l5-5 5 5M4 17v3h16v-3')
export const IconoGanador = icono(
  'sorteo360-ganador',
  'M8 4h8v6a4 4 0 0 1-8 0zM8 6H5v1a3 3 0 0 0 3 3M16 6h3v1a3 3 0 0 1-3 3M12 14v4M8 21h8l-1-3H9z',
)
export const IconoMarca = icono(
  'sorteo360-marca',
  'M12 21a9 9 0 1 1 9-9c0 2-1.5 3-3.5 3H15a2 2 0 0 0-1.5 3.3c.6.8.1 2.7-1.5 2.7zM7.5 11h.01M10 7h.01M14.5 7h.01M17 11h.01',
)
export const IconoPatrocinador = icono(
  'sorteo360-patrocinador',
  'M4 21V5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v16M15 9h4a1 1 0 0 1 1 1v11M2 21h20M8 8h3M8 12h3M8 16h3',
)
export const IconoProyector = icono(
  'sorteo360-proyector',
  'M2 4h20M4 4v10a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V4M12 15v3M9 21l3-3 3 3M10.5 7.5v4l3.5-2z',
)
