/**
 * Las rutas que se abren sin login: el landing (`/`), los textos legales (`/terminos`,
 * `/privacidad`), la captación (`/sorteo-gratis`, `/sorteo-gratis/:herramienta`, `/sorteos`, `/sorteos/:slug`), el registro `/crear-cuenta` y su activación `/activar/:token`, la inscripción
 * pública a las sesiones `/inscripcion/:eventId`, el portal del proveedor `/proveedores/:token`, el portal de facturas `/facturas/:eventId`,
 * todo `/publico/*` y el formulario suelto `/registro/:id`.
 * Una ruta pública nueva en `App.tsx` tiene que estar aquí, o en producción pide login.
 */
export function isAnonymousPath(pathname: string): boolean {
  return (
    pathname === '/' ||
    pathname === '/crear-cuenta' ||
    pathname === '/terminos' ||
    pathname === '/privacidad' ||
    /^\/sorteo-gratis(\/[^/]+)?\/?$/.test(pathname) ||
    /^\/sorteos(\/[^/]+)?\/?$/.test(pathname) ||
    /^\/activar\/[^/]+\/?$/.test(pathname) ||
    /^\/inscripcion\/[^/]+\/?$/.test(pathname) ||
    /^\/proveedores\/[^/]+\/?$/.test(pathname) ||
    /^\/publico(\/|$)/.test(pathname) ||
    /^\/registro\/[^/]+\/?$/.test(pathname) ||
    /^\/ruleta\/[^/]+\/registro\/?$/.test(pathname) ||
    /^\/facturas\/[^/]+\/?$/.test(pathname) ||
    /^\/dinamicas\/[^/]+\/?$/.test(pathname) ||
    /^\/angelito\/[^/]+\/?$/.test(pathname) ||
    /^\/verificar\/?$/.test(pathname)
  )
}
