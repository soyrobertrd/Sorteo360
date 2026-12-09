import { useEffect } from 'react'
import { config } from '@/lib/config'

interface Seo {
  title: string
  description: string
  /** Ruta canónica (`/terminos`). Sin `VITE_SITE_URL` no hay URL absoluta y se omite. */
  path: string
  /** Datos estructurados de la página; se quitan al salir de ella. */
  jsonLd?: object
}

/** Pone una etiqueta del <head> y devuelve cómo deshacerlo: restaura el valor o la quita si la creó. */
function tag(selector: string, make: () => HTMLElement, attr: string, value: string) {
  let el = document.head.querySelector<HTMLElement>(selector)
  const created = !el
  if (!el) {
    el = make()
    document.head.append(el)
  }
  const prev = el.getAttribute(attr)
  el.setAttribute(attr, value)
  return () => (created || prev === null ? el.remove() : el.setAttribute(attr, prev))
}

const meta = (attr: 'name' | 'property', key: string, value: string) =>
  tag(
    `meta[${attr}="${key}"]`,
    () => Object.assign(document.createElement('meta'), { [attr]: key }),
    'content',
    value,
  )

/** Título, descripción, canónica, Open Graph y JSON-LD de la página montada; al desmontar vuelve lo de antes. */
export function useSeo({ title, description, path, jsonLd }: Seo) {
  const ld = jsonLd ? JSON.stringify(jsonLd) : ''
  useEffect(() => {
    const prevTitle = document.title
    document.title = title
    const undo = [
      meta('name', 'description', description),
      meta('property', 'og:title', title),
      meta('property', 'og:description', description),
    ]
    if (config.siteUrl) {
      const url = config.siteUrl + path
      undo.push(
        tag(
          'link[rel="canonical"]',
          () => Object.assign(document.createElement('link'), { rel: 'canonical' }),
          'href',
          url,
        ),
        meta('property', 'og:url', url),
      )
    }
    let script: HTMLScriptElement | undefined
    if (ld) {
      script = Object.assign(document.createElement('script'), {
        type: 'application/ld+json',
        textContent: ld,
      })
      document.head.append(script)
    }
    return () => {
      document.title = prevTitle
      undo.forEach((u) => u())
      script?.remove()
    }
  }, [title, description, path, ld])
}
