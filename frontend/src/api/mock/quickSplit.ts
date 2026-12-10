/** Como `QuickSplitService`: mismos topes, un sorteo por tipo cada 24 horas y resultados que vencen. */
import type { QuickSplitInput, QuickSplitMode, QuickSplitView } from '../types'
import { QUICK_SPLIT_MAX_LINES as MAXIMO } from '../types'

const CLAVE = 'sorteo360.mock.splits'
const DIA = 24 * 3_600_000

type Estado = { usos: Partial<Record<QuickSplitMode, number>>; guardados: QuickSplitView[] }

function leer(): Estado {
  const e = JSON.parse(localStorage.getItem(CLAVE) ?? 'null') as Estado | null
  const vivos = e?.guardados.filter((g) => Date.parse(g.expiresAt) > Date.now()) ?? []
  return { usos: e?.usos ?? {}, guardados: vivos }
}

function barajar<T>(lista: T[]): T[] {
  const a = [...lista]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const limpio = (l: string[]) => l.map((s) => s.trim()).filter(Boolean)
const nuevoId = () => crypto.randomUUID().replaceAll('-', '').toUpperCase()

function grupos(
  mode: QuickSplitMode,
  personas: string[],
  temas: string[],
  equipos: number,
): QuickSplitView['groups'] {
  if (mode === 'secret_friend') {
    let a: string[]
    do a = barajar(personas)
    while (a.some((d, i) => d === personas[i]))
    return personas.map((name, i) => ({ name, items: [a[i]] }))
  }
  if (mode === 'turns') return barajar(personas).map((p) => ({ name: null, items: [p] }))
  const gente = barajar(personas)
  if (mode === 'teams')
    return Array.from({ length: equipos }, (_, e) => ({
      name: null,
      items: gente.filter((_, i) => i % equipos === e),
    }))
  const mezcla = barajar(temas)
  const tocan = new Map(personas.map((p) => [p, [] as string[]]))
  for (let i = 0; i < Math.max(gente.length, mezcla.length); i++)
    tocan.get(gente[i % gente.length])!.push(mezcla[i % mezcla.length])
  return personas.map((name) => ({ name, items: tocan.get(name)! }))
}

export function sortearReparto(
  body: QuickSplitInput,
): QuickSplitView | { error: 'QUICK_SPLIT_INVALID' | 'QUICK_RAFFLE_LOCKED' } {
  const { mode } = body
  const personas = limpio(body.participants)
  const temas = mode === 'topics' ? limpio(body.topics) : []
  const equipos = body.teams ?? 0
  const minimo = mode === 'secret_friend' ? 3 : mode === 'topics' ? 1 : 2
  if (
    personas.length < minimo ||
    personas.length > MAXIMO ||
    temas.length > MAXIMO ||
    (mode === 'topics' && temas.length < 1) ||
    [...personas, ...temas].some((t) => t.length > 80) ||
    new Set(personas.map((p) => p.toLowerCase())).size !== personas.length ||
    (mode === 'teams' && (equipos < 2 || equipos > personas.length))
  )
    return { error: 'QUICK_SPLIT_INVALID' }

  const estado = leer()
  const trampa = body.website.trim() !== ''
  if (!trampa && (estado.usos[mode] ?? 0) + DIA > Date.now())
    return { error: 'QUICK_RAFFLE_LOCKED' }

  const expiresAt = new Date(Date.now() + DIA).toISOString()
  const sorteados = grupos(mode, personas, temas, equipos)
  let vista: QuickSplitView
  let nuevos: QuickSplitView[]
  if (mode === 'secret_friend') {
    nuevos = sorteados.map((g) => ({ mode, shareId: nuevoId(), groups: [g], expiresAt }))
    vista = {
      mode,
      shareId: null,
      groups: nuevos.map((n) => ({ name: n.groups[0].name, items: [n.shareId!] })),
      expiresAt,
    }
  } else {
    vista = { mode, shareId: nuevoId(), groups: sorteados, expiresAt }
    nuevos = [vista]
  }
  if (!trampa) {
    estado.usos[mode] = Date.now()
    estado.guardados.push(...nuevos)
    localStorage.setItem(CLAVE, JSON.stringify(estado))
  }
  return vista
}

export const leerReparto = (id: string) => leer().guardados.find((g) => g.shareId === id) ?? null
