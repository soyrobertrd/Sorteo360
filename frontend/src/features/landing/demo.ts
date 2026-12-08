/** El cuerpo del correo de la solicitud, con los datos del formulario. */
export function correoDeDemo(d: Record<string, string>): string {
  return [
    `Nombre: ${d.nombre}`,
    `Empresa: ${d.empresa}`,
    `Correo: ${d.correo}`,
    `Teléfono: ${d.telefono || '—'}`,
    `Tipo de evento: ${d.tipo}`,
    `Fecha aproximada: ${d.fecha || '—'}`,
    `Personas: ${d.personas || '—'}`,
    '',
    d.mensaje,
  ]
    .join('\n')
    .trim()
}
