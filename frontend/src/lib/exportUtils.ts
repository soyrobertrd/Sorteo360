import { toast } from 'sonner'
import { descargarBlob } from './download'

export interface ReportColumn<T> {
  header: string
  accessor: (row: T) => string | number
}

/** Exporta filas a un .xlsx con una sola hoja, usando las columnas ya formateadas para lectura. */
export function exportToExcel<T>(
  filename: string,
  sheetName: string,
  columns: ReportColumn<T>[],
  rows: T[],
): void {
  exportSheetsToExcel(filename, [
    {
      name: sheetName,
      headers: columns.map((c) => c.header),
      rows: rows.map((row) => columns.map((c) => c.accessor(row))),
    },
  ])
}

export interface HojaExcel {
  name: string
  headers: string[]
  rows: (string | number)[][]
}

/** El nombre de hoja que Excel acepta: sin `[]:*?/\`, hasta 31 caracteres y sin repetirse. */
export function nombresDeHoja(nombres: string[]): string[] {
  const usados = new Set<string>()
  return nombres.map((n) => {
    const base =
      n
        .replace(/[[\]:*?/\\]/g, ' ')
        .trim()
        .slice(0, 31) || 'Hoja'
    let nombre = base
    for (let i = 2; usados.has(nombre.toLowerCase()); i++) nombre = `${base.slice(0, 27)} (${i})`
    usados.add(nombre.toLowerCase())
    return nombre
  })
}

/**
 * Exporta varias hojas a un solo .xlsx, cada una como tabla de Excel (encabezado con filtros y
 * filas en franjas). ExcelJS se carga solo al exportar: SheetJS gratis no escribe tablas.
 */
export function exportSheetsToExcel(filename: string, sheets: HojaExcel[]): void {
  void (async () => {
    const { default: ExcelJS } = await import('exceljs')
    const libro = new ExcelJS.Workbook()
    const nombres = nombresDeHoja(sheets.map((h) => h.name))
    sheets.forEach((hoja, i) => {
      const ws = libro.addWorksheet(nombres[i])
      // Una tabla sin filas no abre en Excel: se deja una vacía.
      const filas = hoja.rows.length > 0 ? hoja.rows : [hoja.headers.map(() => '')]
      ws.addTable({
        name: `Tabla${i + 1}`,
        ref: 'A1',
        headerRow: true,
        style: { theme: 'TableStyleMedium2', showRowStripes: true },
        columns: hoja.headers.map((h) => ({ name: h, filterButton: true })),
        rows: filas,
      })
      ws.views = [{ state: 'frozen', ySplit: 1 }]
      hoja.headers.forEach((h, c) => {
        const largo = Math.max(h.length, ...filas.map((f) => String(f[c] ?? '').length))
        ws.getColumn(c + 1).width = Math.min(60, largo + 3)
      })
    })
    const datos = await libro.xlsx.writeBuffer()
    descargarBlob(
      new Blob([datos], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
      `${filename}.xlsx`,
    )
  })().catch(() => toast.error('No se pudo generar el Excel.'))
}

/** Exporta filas a un .pdf en horizontal, con título y fecha de generación sobre la tabla. */
export function exportToPdf<T>(
  filename: string,
  title: string,
  columns: ReportColumn<T>[],
  rows: T[],
): void {
  void (async () => {
    const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
      import('jspdf'),
      import('jspdf-autotable'),
    ])
    const doc = new jsPDF({ orientation: 'landscape' })
    doc.setFontSize(14)
    doc.text(title, 14, 15)
    doc.setFontSize(9)
    doc.setTextColor(100)
    doc.text(`Generado el ${new Date().toLocaleDateString('es-DO', { dateStyle: 'long' })}`, 14, 21)

    autoTable(doc, {
      startY: 26,
      head: [columns.map((c) => c.header)],
      body: rows.map((row) => columns.map((c) => String(c.accessor(row)))),
      styles: { fontSize: 8, cellPadding: 3 },
      headStyles: { fillColor: [4, 17, 77] },
      alternateRowStyles: { fillColor: [248, 250, 252] },
    })

    doc.save(`${filename}.pdf`)
  })().catch(() => toast.error('No se pudo generar el PDF.'))
}
