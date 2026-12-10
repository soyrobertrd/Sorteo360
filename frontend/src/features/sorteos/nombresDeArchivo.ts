/** Nombres de un TXT (una línea cada uno) o CSV (primera columna), uno por línea. */
export function nombresDeArchivo(bytes: ArrayBuffer, nombre: string): string {
  let texto: string
  try {
    texto = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    // Excel en Windows guarda el CSV en ANSI: sin esto las tildes llegan rotas.
    texto = new TextDecoder('windows-1252').decode(bytes)
  }
  const csv = nombre.toLowerCase().endsWith('.csv')
  return texto
    .split(/\r?\n/)
    .map((l) => {
      if (!csv) return l.trim()
      const [, citado, simple] = /^\s*(?:"((?:[^"]|"")*)"|([^;,\t]*))/.exec(l)!
      return (citado?.replaceAll('""', '"') ?? simple ?? '').trim()
    })
    .filter(Boolean)
    .join('\n')
}
