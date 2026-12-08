import { useEffect, useSyncExternalStore } from 'react'
import { api } from '@/api'
import { config } from '@/lib/config'

export interface GlobalBranding {
  appName: string
  appSubtitle: string
  organizationName: string
  logoUrl: string
  logoDarkUrl: string
  /** Color principal de la marca, en hex (#rrggbb): barra, botones, enlaces. */
  primaryColor: string
  /** Color de acento, en hex (#rrggbb): resaltados, gráficos, insignias. */
  accentColor: string
}

export interface RaffleBranding {
  companyName?: string
  logoUrl?: string
}

interface BrandingStoreState {
  global: GlobalBranding
  byEvent: Record<string, RaffleBranding>
}

const STORAGE_KEY = 'sorteo360.branding.v1'

export const DEFAULT_GLOBAL_BRANDING: GlobalBranding = {
  appName: 'Sorteo360',
  appSubtitle: 'Plataforma de Rifas y Check-in QR',
  organizationName: '',
  logoUrl: '/Sorteo360-logos/SVG/sorteo360-logo-horizontal-color-claro.svg',
  logoDarkUrl: '/Sorteo360-logos/SVG/sorteo360-logo-horizontal-color-oscuro.svg',
  // Los colores del logo de Sorteo360 (verde menta).
  primaryColor: '#087f75',
  accentColor: '#5eead4',
}

// Los logos por omisión de antes ya no existen. Un servidor sin actualizar, o una marca guardada
// en la base con ellos, los sigue devolviendo: se traducen a los de Sorteo360-logos.
const LOGOS_ANTERIORES: Record<string, string> = {
  '/logo-brand.svg': DEFAULT_GLOBAL_BRANDING.logoUrl,
  '/logo-brand-dark.svg': DEFAULT_GLOBAL_BRANDING.logoDarkUrl,
}
const logoVigente = (url: string | undefined, fallback: string) => {
  const trimmed = url?.trim()
  if (!trimmed) return fallback
  return LOGOS_ANTERIORES[trimmed] ?? trimmed
}
const organizacionVigente = (name: string | undefined) => {
  const trimmed = name?.trim() ?? ''
  return trimmed === 'Empresa Anfitriona' ? '' : trimmed
}

const HEX_COLOR = /^#[0-9a-f]{6}$/i

/** El color si es un hex #rrggbb válido; si no, el de respaldo (lo guardado puede venir alterado). */
export function safeHexColor(value: unknown, fallback: string): string {
  return typeof value === 'string' && HEX_COLOR.test(value.trim())
    ? value.trim().toLowerCase()
    : fallback
}

/** Los dos colores de marca ya validados, para lo que pinta fuera de CSS (canvas, confeti). */
export function getBrandColors(): { primary: string; accent: string } {
  const g = readStore().global
  return {
    primary: safeHexColor(g.primaryColor, DEFAULT_GLOBAL_BRANDING.primaryColor),
    accent: safeHexColor(g.accentColor, DEFAULT_GLOBAL_BRANDING.accentColor),
  }
}

/** Escribe los dos colores de marca en <html>; src/index.css deriva de ellos toda la paleta. */
function applyBrandColors(global: GlobalBranding) {
  if (typeof document === 'undefined') return
  const root = document.documentElement.style
  root.setProperty(
    '--brand-primary',
    safeHexColor(global.primaryColor, DEFAULT_GLOBAL_BRANDING.primaryColor),
  )
  root.setProperty(
    '--brand-accent',
    safeHexColor(global.accentColor, DEFAULT_GLOBAL_BRANDING.accentColor),
  )
}

let cachedRaw: string | null = null
let cachedState: BrandingStoreState = { global: { ...DEFAULT_GLOBAL_BRANDING }, byEvent: {} }
const listeners = new Set<() => void>()

function readStore(): BrandingStoreState {
  if (typeof window === 'undefined') return cachedState
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      if (cachedRaw !== null) {
        cachedRaw = null
        cachedState = { global: { ...DEFAULT_GLOBAL_BRANDING }, byEvent: {} }
      }
      return cachedState
    }
    if (raw === cachedRaw) return cachedState
    const parsed = JSON.parse(raw) as Partial<BrandingStoreState>
    cachedRaw = raw
    const global = { ...DEFAULT_GLOBAL_BRANDING, ...(parsed.global ?? {}) }
    cachedState = {
      global: {
        ...global,
        organizationName: organizacionVigente(global.organizationName),
        logoUrl: logoVigente(global.logoUrl, DEFAULT_GLOBAL_BRANDING.logoUrl),
        logoDarkUrl: logoVigente(global.logoDarkUrl, DEFAULT_GLOBAL_BRANDING.logoDarkUrl),
      },
      byEvent: { ...(parsed.byEvent ?? {}) },
    }
    return cachedState
  } catch {
    return cachedState
  }
}

function writeStore(next: BrandingStoreState) {
  cachedState = next
  if (typeof window !== 'undefined') {
    try {
      const raw = JSON.stringify(next)
      cachedRaw = raw
      window.localStorage.setItem(STORAGE_KEY, raw)
    } catch {
      // Ignora cuota excedida en entornos restringidos.
    }
  }
  applyBrandColors(next.global)
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  const onStorage = (ev: StorageEvent) => {
    if (ev.key === STORAGE_KEY) listener()
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', onStorage)
  }
  return () => {
    listeners.delete(listener)
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', onStorage)
    }
  }
}

function getSnapshot(): BrandingStoreState {
  return readStore()
}

/**
 * La marca vive en el servidor (events-service, por cuenta) y este navegador guarda una copia para
 * pintar rápido y sin red. Antes solo existía la copia, así que la laptop del proyector no veía lo
 * que se configuraba en otra (auditoría 2026-11 run-2). En modo demo no hay servidor.
 */
const servidor = () => config.apiMode === 'http'

function avisarFalloDeGuardado(error: unknown) {
  // Sin rol `raffles:write` o sin la función `branding` del plan el servidor responde 403: lo
  // cambiado queda solo en este navegador.
  console.warn('No se pudo guardar la marca en el servidor; queda solo en este navegador.', error)
}

/** Trae la marca del servidor y reemplaza la copia local. Sin red, queda la copia. */
export async function syncBrandingFromServer(eventId?: string): Promise<void> {
  if (!servidor()) return
  try {
    const res = await api.getBranding(eventId)
    const cur = readStore()
    const byEvent: Record<string, RaffleBranding> = eventId ? { ...cur.byEvent } : {}
    for (const [id, ev] of Object.entries(res.byEvent ?? {})) {
      byEvent[id] = { companyName: ev.companyName ?? undefined, logoUrl: ev.logoUrl ?? undefined }
    }
    const global = { ...DEFAULT_GLOBAL_BRANDING, ...res.global }
    global.organizationName = organizacionVigente(global.organizationName)
    global.logoUrl = logoVigente(global.logoUrl, DEFAULT_GLOBAL_BRANDING.logoUrl)
    global.logoDarkUrl = logoVigente(global.logoDarkUrl, DEFAULT_GLOBAL_BRANDING.logoDarkUrl)
    writeStore({ global, byEvent })
  } catch {
    // Sin red o sin permiso: se sigue con la copia local.
  }
}

/** Sincroniza la marca con el servidor al montar (y al cambiar de evento). */
export function useServerBranding(eventId?: string): void {
  useEffect(() => {
    void syncBrandingFromServer(eventId)
  }, [eventId])
}

export function updateGlobalBranding(patch: Partial<GlobalBranding>) {
  const cur = readStore()
  const global = { ...cur.global, ...patch }
  writeStore({ ...cur, global })
  if (servidor()) api.updateBranding(global).catch(avisarFalloDeGuardado)
}

export function resetGlobalBranding() {
  const cur = readStore()
  writeStore({
    ...cur,
    global: { ...DEFAULT_GLOBAL_BRANDING },
  })
  if (servidor()) api.updateBranding(DEFAULT_GLOBAL_BRANDING).catch(avisarFalloDeGuardado)
}

export function setRaffleBranding(eventId: string, branding: RaffleBranding) {
  const cur = readStore()
  const cleanCompany = branding.companyName?.trim() || undefined
  const cleanLogo = branding.logoUrl?.trim() || undefined
  const nextByEvent = { ...cur.byEvent }
  if (!cleanCompany && !cleanLogo) {
    delete nextByEvent[eventId]
  } else {
    nextByEvent[eventId] = {
      companyName: cleanCompany,
      logoUrl: cleanLogo,
    }
  }
  writeStore({
    ...cur,
    byEvent: nextByEvent,
  })
  if (servidor()) {
    api
      .updateEventBranding(eventId, { companyName: cleanCompany, logoUrl: cleanLogo })
      .catch(avisarFalloDeGuardado)
  }
}

export interface ResolvedBranding extends GlobalBranding {
  companyName: string
  eventLogoUrl?: string
  hasCustomEventBranding: boolean
}

export function getBranding(eventId?: string): ResolvedBranding {
  const state = readStore()
  const ev = eventId ? state.byEvent[eventId] : undefined
  const hasCustomEventBranding = Boolean(ev?.companyName || ev?.logoUrl)
  return {
    ...state.global,
    logoUrl: ev?.logoUrl || state.global.logoUrl,
    logoDarkUrl: ev?.logoUrl || state.global.logoDarkUrl,
    companyName: ev?.companyName || state.global.organizationName || state.global.appName,
    eventLogoUrl: ev?.logoUrl,
    hasCustomEventBranding,
  }
}

export function useBranding(eventId?: string): ResolvedBranding {
  const state = useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
  const ev = eventId ? state.byEvent[eventId] : undefined
  const hasCustomEventBranding = Boolean(ev?.companyName || ev?.logoUrl)
  return {
    ...state.global,
    logoUrl: ev?.logoUrl || state.global.logoUrl,
    logoDarkUrl: ev?.logoUrl || state.global.logoDarkUrl,
    companyName: ev?.companyName || state.global.organizationName || state.global.appName,
    eventLogoUrl: ev?.logoUrl,
    hasCustomEventBranding,
  }
}

// Los colores se aplican al cargar la app y cuando otra pestaña los cambia, haya o no un
// componente suscrito: la paleta es de toda la página.
applyBrandColors(readStore().global)
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (ev) => {
    if (ev.key === STORAGE_KEY) applyBrandColors(readStore().global)
  })
}

/** Mezcla dos colores hex (#rrggbb): `t` es la proporción del segundo, de 0 a 1. */
export function mixHex(a: string, b: string, t: number): string {
  const parse = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
  const [x, y] = [parse(a), parse(b)]
  return `#${x
    .map((v, i) =>
      Math.round(v + (y[i] - v) * t)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`
}

/**
 * La paleta de lo que se pinta fuera de CSS (canvas, confeti, gráficos): los dos colores de
 * marca y tonos derivados de ellos, así todo cambia cuando cambia la marca.
 */
export function getBrandPalette(): string[] {
  const { primary, accent } = getBrandColors()
  return [
    primary,
    accent,
    mixHex(primary, '#000000', 0.3),
    mixHex(accent, '#000000', 0.3),
    mixHex(primary, '#ffffff', 0.25),
    mixHex(accent, '#ffffff', 0.25),
    mixHex(primary, accent, 0.5),
    mixHex(primary, '#000000', 0.5),
  ]
}

/** Un hex #rrggbb como [r, g, b], para jsPDF. */
export function hexToRgb(hex: string): [number, number, number] {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number]
}
