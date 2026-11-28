/**
 * Una celda de CSV entre comillas. Si empieza con `= + - @`, tabulador o retorno se le antepone
 * un apóstrofo para que Excel no la lea como fórmula: los nombres llegan sin filtro por el webhook
 * (auditoría 2026-11 run-2; mismo criterio que `ParticipantCsv` en convocatorias).
 */
export function csvCell(texto: string | null | undefined): string {
  const valor = texto ?? ''
  const seguro = /^[=+\-@\t\r]/.test(valor) ? `'${valor}` : valor
  return `"${seguro.replace(/"/g, '""')}"`
}
